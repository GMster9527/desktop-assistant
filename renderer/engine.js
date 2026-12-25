// 两条路径完全独立。只有用户点击「联网翻译」时才调用 online。
// 返回纯字符串；调用方用 textContent 或 textarea.value 显示。
(() => {
  'use strict';
  const isPair = (a, b) => (a === 'zh' && b === 'en') || (a === 'en' && b === 'zh');
  const pair = (from, to) => ({ sourceLanguage: from, targetLanguage: to });
  const cancelled = () => new DOMException('已取消翻译', 'AbortError');

  function check(text, from, to) {
    if (!isPair(from, to)) throw new Error('请选择简体中文与英语互译');
    if (typeof text !== 'string' || !text.trim()) throw new Error('请输入需要翻译的内容');
    if (text.length > 1000) throw new Error('每次最多翻译 1000 个字符，请分次翻译');
  }

  // 即使浏览器没有及时响应取消，也不会继续等待或返回旧结果。
  async function timed(signal, milliseconds, message, run) {
    if (signal?.aborted) throw cancelled();
    const task = new AbortController();
    const abort = () => task.abort(cancelled());
    const stopped = new Promise((_, reject) => {
      task.signal.addEventListener('abort', () => reject(task.signal.reason), { once: true });
    });
    signal?.addEventListener('abort', abort, { once: true });
    const timer = setTimeout(() => {
      task.abort(new DOMException(message, 'TimeoutError'));
    }, milliseconds);
    try {
      // 此处必须直接执行 run，以保留下载语言包所需的用户手势。
      return await Promise.race([run(task.signal), stopped]);
    } catch (error) {
      if (task.signal.aborted) throw task.signal.reason;
      throw error;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    }
  }

  async function availability(from, to) {
    try {
      if (!isPair(from, to) || !window.Translator?.create || !window.Translator.availability) return 'unavailable';
      const state = await timed(null, 4000, '检测超时', () => window.Translator.availability(pair(from, to)));
      return ['available', 'downloadable', 'downloading'].includes(state) ? state : 'unavailable';
    } catch {
      return 'unavailable';
    }
  }

  async function local(text, from, to, { signal, progress } = {}) {
    check(text, from, to);
    if (signal?.aborted) throw cancelled();
    if (!window.Translator?.create) throw new Error('此浏览器暂不支持本地翻译');
    let translator;
    try {
      translator = await timed(signal, 180000, '语言包准备超时，请检查网络后重试', async active => {
        const model = await window.Translator.create({
          ...pair(from, to), signal: active,
          monitor(monitor) {
            monitor.addEventListener('downloadprogress', ({ loaded, total }) => {
              if (active.aborted || !Number.isFinite(loaded)) return;
              progress?.(Math.max(0, Math.min(1, loaded / (total || 1))));
            }, { signal: active });
          }
        });
        if (active.aborted) {
          model.destroy?.();
          throw active.reason;
        }
        return model;
      });
      const result = await timed(signal, 30000, '本地翻译超时，请缩短内容后重试',
        active => translator.translate(text, { signal: active }));
      if (typeof result !== 'string' || !result.trim()) throw new Error();
      return result;
    } catch (error) {
      if (error?.name === 'AbortError' || error?.name === 'TimeoutError') throw error;
      if (error?.name === 'NotAllowedError') throw new Error('请点击本地翻译按钮，允许浏览器准备语言包');
      if (error?.name === 'NotSupportedError') throw new Error('此设备暂不支持该语言对的本地翻译');
      if (error?.name === 'QuotaExceededError') throw new Error('内容超过本地模型的处理上限，请分次翻译');
      throw new Error(translator ? '本地翻译失败，请稍后重试' : '语言包未能加载，请检查网络和可用空间');
    } finally {
      translator?.destroy?.();
    }
  }

  // MyMemory 按 UTF-8 字节计数。保留换行和缩进，优先在句末或词间切开。
  function segments(text, from) {
    const encoder = new TextEncoder();
    const splitter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(from) : null;
    const parts = [];
    let requests = 0;
    for (const line of text.split(/(\r\n|[\r\n])/)) {
      if (!line) continue;
      if (!line.trim()) { parts.push({ raw: line }); continue; }
      const chars = splitter ? Array.from(splitter.segment(line), i => i.segment) : Array.from(line);
      const bytes = chars.map(c => encoder.encode(c).length);
      let start = 0;
      while (start < chars.length) {
        let end = start, n = 0, sentence = 0, word = 0;
        while (end < chars.length && n + bytes[end] <= 500) {
          n += bytes[end];
          const c = chars[end++];
          if (n < 250) continue;
          if (/[。！？!?；;]/u.test(c) || (c === '.' && /\s/.test(chars[end]))) sentence = end;
          if (/\s|[,，、]/u.test(c)) word = end;
        }
        if (end === start) throw new Error('有单个字符超过联网翻译的字节限制，请简化内容');
        if (end < chars.length) end = sentence || word || end;
        const chunk = chars.slice(start, end).join('');
        const input = chunk.trim();
        if (input) {
          if (++requests > 10) throw new Error('联网翻译最多处理 10 段，请减少换行或分次翻译');
          const lead = chunk.slice(0, chunk.indexOf(input));
          const tail = chunk.slice(lead.length + input.length);
          const space = from === 'zh' && end < chars.length && !tail && !/\s/.test(chars[end]);
          parts.push({ input, lead, tail: space ? ' ' : tail });
        } else {
          parts.push({ raw: chunk });
        }
        start = end;
      }
    }
    return parts;
  }

  function decode(value) {
    // 仅将单个合法字符引用交给浏览器解码，绝不把返回的任意标记插入 DOM。
    if (!value.includes('&')) return value;
    const decoder = document.createElement('textarea');
    return value.replace(/&(?:#\d{1,8}|#x[a-f\d]{1,8}|[a-z][a-z\d]{1,31});/gi, entity => {
      decoder.innerHTML = entity;
      return decoder.value;
    });
  }

  const limitError = () => new Error('联网翻译次数或额度已用完，请稍后重试');
  async function request(input, langpair, signal) {
    const url = new URL('https://api.mymemory.translated.net/get');
    url.search = new URLSearchParams({ q: input, langpair });
    let response;
    try {
      response = await fetch(url, {
        signal, cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer'
      });
    } catch {
      throw new Error('无法连接 MyMemory，请检查网络或浏览器访问设置');
    }
    if (response.status === 429) throw limitError();
    if (!response.ok) throw new Error('联网翻译服务暂不可用，请稍后重试');
    const data = await response.json().catch(() => null);
    const result = data?.responseData?.translatedText;
    const status = Number(data?.responseStatus);
    if (status === 429 || data?.quotaFinished === true || /^MYMEMORY WARNING/i.test(result)) throw limitError();
    if (status !== 200 || typeof result !== 'string' || !result.trim()) {
      throw new Error('联网翻译未返回有效结果，请稍后重试');
    }
    return decode(result).trim();
  }

  async function online(text, from, to, { signal } = {}) {
    check(text, from, to);
    if (signal?.aborted) throw cancelled();
    if (window.navigator?.userActivation?.isActive === false) {
      throw new Error('请点击「联网翻译」以发送本次原文');
    }
    const parts = segments(text, from);
    const codes = { zh: 'zh-CN', en: 'en' };
    return timed(signal, 30000, '联网翻译超时，请缩短内容后重试', async active => {
      let result = '';
      for (const part of parts) {
        if (active.aborted) throw active.reason;
        if (!part.input) { result += part.raw; continue; }
        const translated = await request(part.input, codes[from] + '|' + codes[to], active);
        result += part.lead + translated + part.tail;
      }
      return result;
    });
  }

  window.lingo = Object.freeze({ availability, local, online });
})();
