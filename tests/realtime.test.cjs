'use strict';

// 用可控的定时器和 IPC 替身测试渲染层，确保不会向真实翻译服务发出请求。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const tick = () => new Promise(resolve => setImmediate(resolve));
const script = fs.readFileSync(path.join(__dirname, '../renderer/translate.js'), 'utf8');

async function setup(configured = true) {
  const nodes = new Map(), jobs = new Map(), calls = [], cancelled = [];
  let clock = 0, sequence = 0, observe;
  const $ = id => {
    if (!nodes.has(id)) nodes.set(id, {
      value: '', hidden: false, checked: false, textContent: '',
      setAttribute() {}, focus() {}, classList: { toggle() {} },
      parentElement: { dataset:{} },
      addEventListener(event, fn) { this[event] = fn; }
    });
    return nodes.get(id);
  };
  const context = {
    $, AbortController, document: { hidden: false, addEventListener() {} },
    MutationObserver: class { constructor(fn) { observe = fn; } observe() {} },
    setTimeout(fn, ms) { jobs.set(++sequence, { fn, time:clock+ms }); return sequence; },
    clearTimeout(id) { jobs.delete(id); },
    readData: () => true, writeData: () => true,
    window: { phraseLookup: t => t === '你好' ? 'Hello' : '', lingo: { availability: () => 'unavailable' } },
    bridge: {
      getBaiduStatus: async () => ({ configured, persistent:configured }),
      translateBaidu: request => new Promise(resolve => calls.push({ ...request, resolve })),
      cancelBaidu: id => cancelled.push(id),
    },
  };
  vm.runInNewContext(script, context);
  await tick();
  function advance(ms) {
    clock += ms;
    for (const [id, job] of jobs) {
      if (job.time <= clock) { jobs.delete(id); job.fn(); }
    }
  }
  const input = $('#source-text');
  function type(text, isComposing = false) {
    input.value = text;
    input.oninput({ isComposing });
  }
  return { $, type, input, calls, cancelled, advance, observe, output:$('#target-text') };
}

test('快速输入只发送最终文本，延迟返回的旧译文不能覆盖当前输入', async () => {
  const { type, advance, calls, cancelled, output } = await setup();
  type('h'); advance(180); type('hello'); advance(399);
  assert.equal(calls.length, 0);
  advance(1);
  assert.equal(calls[0].text, 'hello');
  assert.equal(calls[0].from, 'en');
  type('hello world'); advance(410);
  assert.deepEqual(cancelled, [calls[0].id]);
  calls[1].resolve({ text: '你好，世界' });
  await tick();
  calls[0].resolve({ text: '过时了' });
  await tick();
  assert.equal(output.value, '你好，世界');
  type('hello world'); advance(600);
  assert.equal(calls.length, 2);
});

test('中文输入法只翻译确认后的文本，连续相同事件不会重复请求', async () => {
  const { input, type, advance, calls } = await setup();
  input.compositionstart();
  type('nihao', true); advance(1200);
  type('你好', true); advance(900);
  assert.equal(calls.length, 0);
  input.compositionend();
  type('你好'); advance(500);
  type('你好'); advance(500);
  assert.equal(calls.length, 1);
  assert.deepEqual([calls[0].text, calls[0].from, calls[0].to], ['你好','zh','en']);
});

test('暂停和清空会撤销等待及在途请求，离开翻译页不会发送', async () => {
  const { $, type, advance, calls, cancelled, output, observe } = await setup();
  type('pending'); advance(100); $('#view-translate').hidden = true; observe();
  advance(500); assert.equal(calls.length, 0);
  $('#view-translate').hidden = false; observe(); advance(410);
  assert.equal(calls.length, 1);
  $('#clear-text').onclick();
  calls[0].resolve({ text: '过时了' });
  await tick();
  assert.deepEqual(cancelled, [calls[0].id]);
  assert.equal(output.value, '');
  assert.equal($('#copy-text').disabled, true);
  type('cancel'); $('#cancel-text').onclick(); advance(600);
  assert.equal(calls.length, 1);
});

test('未配置百度或主动关闭时仅走本地翻译', async () => {
  for (const configured of [false, true]) {
    const { $, type, advance, calls, output } = await setup(configured);
    if (configured) {
      $('#translate-online').checked = false;
      $('#translate-online').onchange();
    }
    type('你好'); advance(410);
    assert.equal(output.value, 'Hello');
    type('unlisted'); advance(410); await tick();
    assert.equal(output.value, '');
    assert.equal(calls.length, 0);
  }
});

test('交换时用译文自动反向翻译，切回自动后恢复语种判断', async () => {
  const { $, type, advance, calls, output } = await setup();
  type('Hello'); advance(420);
  calls[0].resolve({ text:'你好' }); await tick();
  $('#swap-lang').onclick(); advance(420);
  assert.deepEqual([calls[1].text, calls[1].from, calls[1].to], ['你好','zh','en']);
  calls[1].resolve({ error:'请求超时' }); await tick();
  assert.equal(output.value,'');
  assert.equal($('#translate-state').textContent,'请求超时');
  $('#auto-language').onclick();
  type('New'); advance(420);
  assert.equal(calls[2].from,'en');
});
