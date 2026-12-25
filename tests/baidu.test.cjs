'use strict';

// 只使用本地模拟响应。无需真实账号，不访问网络。
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const { createBaiduTranslator } = require('../baidu.js');

const options = {
  appid: '1234560000000012', secret: 'dummy-key-never-sent',
  from: 'en', to: 'zh', text: 'Hello & goodbye + = 100%?'
};
const response = data => ({ ok: true, status: 200, json: async () => data });
const result = (...texts) => response({ trans_result: texts.map(dst => ({ dst })) });
const noReply = () => new Promise(() => {});

test('通用文本翻译按原文签名，表单仅发送需要的字段', async () => {
  for (const args of [options, { ...options, from: 'zh', to: 'en', text: '你好 🍊 / A+B' }]) {
    let request;
    const translator = createBaiduTranslator({ fetchImpl: async (url, init) => {
      request = { url, ...init };
      return result('翻译结果');
    } });
    assert.equal(await translator.translate(args), '翻译结果');
    assert.equal(request.url, 'https://fanyi-api.baidu.com/api/trans/vip/translate');
    assert.equal(request.method, 'POST');
    assert.equal(request.headers['Content-Type'], 'application/x-www-form-urlencoded');
    assert.equal(request.redirect, 'error');
    assert.equal(request.credentials, 'omit');
    const params = new URLSearchParams(request.body);
    assert.deepEqual([...params.keys()].sort(), ['appid', 'from', 'q', 'salt', 'sign', 'to']);
    assert.equal(params.get('q'), args.text);
    for (const key of ['appid', 'from', 'to']) assert.equal(params.get(key), args[key]);
    const salt = params.get('salt');
    assert.ok(salt);
    const expected = createHash('md5').update(args.appid).update(args.text)
      .update(salt).update(args.secret).digest('hex');
    assert.equal(params.get('sign'), expected);
    assert.equal(request.body.includes(options.secret), false);
  }
});

test('还原开头、行间与行末空白，支持省略空行和单项多行响应', async () => {
  const text = '\n  Good morning!  \r\n \n\tHello\n';
  for (const data of [result('早上好！', '你好'), result('', '早上好！', '', '你好', ''),
    result('早上好！\n你好')]) {
    const translator = createBaiduTranslator({ fetchImpl: async () => data });
    assert.equal(await translator.translate({ ...options, text }), '\n  早上好！  \r\n \n\t你好\n');
  }
});

test('1000 字边界、语言方向和凭据在联网前校验', async () => {
  let count = 0;
  const translator = createBaiduTranslator({ fetchImpl: async () => { count++; return result('完成'); } });
  for (const patch of [
    { text: null }, { text: ' \t\r\n' }, { text: 'a'.repeat(1001) },
    { from: 'auto' }, { from: 'zh', to: 'zh' }, { to: 'fr' },
    { appid: 123 }, { appid: '' }, { secret: ' ' }
  ]) await assert.rejects(translator.translate({ ...options, ...patch }));
  assert.equal(count, 0);
  assert.equal(await translator.translate({ ...options, text: 'a'.repeat(1000) }), '完成');
  assert.equal(count, 1);
});

test('网络错误、业务错误和不完整结果不回显输入、密钥或服务端原始响应', async () => {
  const privateData = options.appid + options.secret + options.text;
  for (const [fetchImpl, pattern] of [
    [async () => { throw new Error(privateData); }, /网络/],
    [async () => ({ status: 429, ok: false }), /频繁/],
    [async () => ({ status: 503, ok: false }), /服务/],
    [async () => ({ ok: true, json() { throw new Error(privateData); } }), /返回异常/],
    [async () => response({ error_code: '54001', error_msg: privateData }), /签名/],
    [async () => response({ error_code: 54004, error_msg: privateData }), /余额/],
    [async () => response({ error_code: '999999', error_msg: privateData }), /失败/],
    [async () => response(null), /返回异常/],
    [async () => response({ trans_result: [null] }), /返回异常/],
    [async () => result('   '), /返回异常/],
    [async () => result(), /返回异常/]
  ]) {
    await assert.rejects(createBaiduTranslator({ fetchImpl }).translate(options), error => {
      assert.match(error.message, pattern);
      for (const field of [options.secret, options.appid, options.text]) {
        assert.equal(error.message.includes(field), false);
      }
      return true;
    });
  }
});

test('取消网络请求仍计入 1 QPS，撤销排队请求不发送', async () => {
  const calls = [];
  const translator = createBaiduTranslator({ fetchImpl: (url, { signal, body }) => {
    calls.push({ time: performance.now(), text: new URLSearchParams(body).get('q'), signal });
    return calls.length === 1 ? noReply() : Promise.resolve(result('成功'));
  } });
  const before = new AbortController();
  before.abort(options.secret);
  await assert.rejects(translator.translate({ ...options, signal: before.signal }), { name: 'AbortError' });
  assert.equal(calls.length, 0);

  const first = new AbortController(), queued = new AbortController();
  const sent = translator.translate({ ...options, signal: first.signal });
  const pending = translator.translate({ ...options, signal: queued.signal, text: 'Queued' });
  first.abort(options.secret);
  queued.abort(options.secret);
  for (const promise of [sent, pending]) {
    await assert.rejects(promise, { name: 'AbortError', message: '已取消翻译' });
  }
  assert.equal(calls[0].signal.aborted, true);
  assert.equal(calls.length, 1);
  assert.equal(await translator.translate({ ...options, text: 'Last' }), '成功');
  assert.deepEqual(calls.map(c => c.text), [options.text, 'Last']);
  assert.ok(calls[1].time - calls[0].time >= 1050);
});

test('网络及响应解析都受超时控制', async () => {
  for (const answer of [noReply, async () => ({ ok: true, json: noReply })]) {
    let active;
    const translator = createBaiduTranslator({ timeoutMs: 15, fetchImpl(url, init) {
      active = init.signal;
      return answer();
    } });
    await assert.rejects(translator.translate(options), { name: 'TimeoutError' });
    assert.equal(active.aborted, true);
  }
});
