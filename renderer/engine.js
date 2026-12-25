// 仅用于本地翻译。百度请求由主进程处理。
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
      if (error?.name === 'NotAllowedError') throw new Error('请先下载本地语言包');
      if (error?.name === 'NotSupportedError') throw new Error('此设备暂不支持该语言对的本地翻译');
      if (error?.name === 'QuotaExceededError') throw new Error('内容超过本地模型的处理上限，请分次翻译');
      throw new Error(translator ? '本地翻译失败，请稍后重试' : '语言包未能加载，请检查网络和可用空间');
    } finally {
      translator?.destroy?.();
    }
  }

  window.lingo = Object.freeze({ availability, local });
})();
