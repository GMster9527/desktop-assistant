'use strict';

const { createHash, randomInt } = require('node:crypto');
const { performance } = require('node:perf_hooks');

const ENDPOINT = 'https://fanyi-api.baidu.com/api/trans/vip/translate';
const INTERVAL = 1050;
const messages = new Map([
  [52001, '百度翻译请求超时，请重试'],
  [52002, '百度翻译暂不可用，请稍后重试'],
  [52003, '请检查 APP ID 并开通通用文本翻译'],
  [54000, '百度翻译参数不完整'],
  [54001, '签名未通过，请检查 APP ID 和密钥'],
  [54003, '请求过于频繁，请稍后再试'],
  [54004, '百度翻译账户余额不足'],
  [54005, '长文本请求频繁，请稍后再试'],
  [58000, '请检查百度翻译的 IP 白名单'],
  [58001, '百度翻译不支持该语言方向'],
  [58002, '请在百度翻译开放平台开启服务'],
  [58003, '当前网络访问受限，请检查百度翻译控制台'],
  [90107, '百度翻译账号认证尚未生效'],
  [20003, '百度翻译无法处理该内容']
]);

const cancelled = () => new DOMException('已取消翻译', 'AbortError');
const invalidResult = () => new Error('百度翻译返回异常，请稍后重试');

function makeBody({ text, from, to, appid, secret }) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('请输入需要翻译的内容');
  if (text.length > 1000) throw new Error('每次最多翻译 1000 个字符');
  if (!(from === 'en' && to === 'zh') && !(from === 'zh' && to === 'en')) {
    throw new Error('仅支持中英互译');
  }
  if (typeof appid !== 'string' || !appid.trim() || typeof secret !== 'string' || !secret.trim()) {
    throw new Error('请先设置百度翻译 APP ID 和密钥');
  }
  const salt = String(randomInt(100000000, 1000000000));
  // 按百度接口约定，签名使用 UTF-8 原文。签名完成后再编码表单，密钥不发送。
  const sign = createHash('md5').update(appid + text + salt + secret, 'utf8').digest('hex');
  return new URLSearchParams({ q: text, from, to, appid, salt, sign }).toString();
}

function readResult(data, text) {
  const code = data?.error_code;
  if (code != null && code !== '52000' && code !== 52000) {
    if (typeof code !== 'string' && typeof code !== 'number') throw invalidResult();
    throw new Error(messages.get(Number(code)) || '百度翻译失败，请检查服务设置');
  }
  const rows = data?.trans_result;
  if (!Array.isArray(rows) || !rows.length || rows.some(row => typeof row?.dst !== 'string')) {
    throw invalidResult();
  }
  // 有些响应会省略空白行。只替换有内容的行，保留原始缩进、空行和换行符。
  const lines = text.split(/(\r\n|\r|\n)/);
  const values = rows.flatMap(row => row.dst.split(/\r\n?|\n/)).filter(s => s.trim());
  if (values.length !== lines.filter(s => s.trim()).length) throw invalidResult();
  let i = 0;
  return lines.map(line => line.trim()
    ? line.replace(/\S.*\S|\S/su, () => values[i++].trim())
    : line).join('');
}

function createBaiduTranslator({ fetchImpl = globalThis.fetch, timeoutMs = 11000 } = {}) {
  const queue = [];
  let nextStart = 0;
  let timer;

  async function send({ body, text, signal }) {
    if (signal?.aborted) throw cancelled();
    const controller = new AbortController();
    const abort = () => controller.abort(cancelled());
    const timeout = setTimeout(() => {
      controller.abort(new DOMException('百度翻译超时，请检查网络后重试', 'TimeoutError'));
    }, timeoutMs);
    const stopped = new Promise((_, reject) => {
      controller.signal.addEventListener('abort', () => reject(controller.signal.reason), { once: true });
    });
    signal?.addEventListener('abort', abort, { once: true });
    try {
      let response;
      try {
        nextStart = performance.now() + INTERVAL;
        response = await Promise.race([fetchImpl(ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          redirect: 'error',
          credentials: 'omit',
          body, signal: controller.signal
        }), stopped]);
      } catch {
        if (controller.signal.aborted) throw controller.signal.reason;
        throw new Error('无法连接百度翻译，请检查网络');
      }
      if (response?.status === 429) throw new Error(messages.get(54003));
      if (!response?.ok) throw new Error('百度翻译服务暂不可用，请稍后重试');
      let data;
      try {
        data = await Promise.race([response.json(), stopped]);
      } catch {
        if (controller.signal.aborted) throw controller.signal.reason;
        throw invalidResult();
      }
      if (controller.signal.aborted) throw controller.signal.reason;
      return readResult(data, text);
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
    }
  }

  // 按实际发起时间限速。已发出的请求即使被取消，也仍占用本次发送间隔。
  function dispatch() {
    if (timer || !queue.length) return;
    const remaining = nextStart - performance.now();
    if (remaining > 0) {
      timer = setTimeout(() => { timer = null; dispatch(); }, Math.ceil(remaining));
      return;
    }
    const job = queue.shift();
    job.signal?.removeEventListener('abort', job.cancel);
    send(job).then(job.resolve, job.reject);
    dispatch();
  }

  async function translate(request = {}) {
    const { text, signal } = request;
    if (signal?.aborted) throw cancelled();
    const body = makeBody(request);
    return new Promise((resolve, reject) => {
      const job = { text, body, signal, resolve, reject };
      job.cancel = () => {
        const index = queue.indexOf(job);
        if (index < 0) return;
        queue.splice(index, 1);
        if (!queue.length) { clearTimeout(timer); timer = null; }
        reject(cancelled());
      };
      signal?.addEventListener('abort', job.cancel, { once: true });
      queue.push(job);
      dispatch();
    });
  }

  return { translate };
}

module.exports = { createBaiduTranslator };
