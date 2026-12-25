// 仅维护当前打开的浮层。日期按日历值计算，避免时区与夏令时改变日期。
(() => {
  'use strict';
  let active = null;
  const pad = n => String(n).padStart(2, '0');
  const valid = date => date.getUTCFullYear() >= 1 && date.getUTCFullYear() <= 9999;
  const iso = date => date.toISOString().slice(0, 10);
  const mondayIndex = date => (date.getUTCDay() + 6) % 7;

  function day(year, month, number) {
    const date = new Date(0);
    date.setUTCFullYear(year, month, number);
    return date;
  }
  function parse(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [y, m, d] = value.split('-').map(Number);
    const date = day(y, m - 1, d);
    return valid(date) && iso(date) === value ? date : null;
  }
  function today() {
    const now = new Date();
    return day(now.getFullYear(), now.getMonth(), now.getDate());
  }
  function shiftMonth(date, delta, preferredDay) {
    const year = date.getUTCFullYear(), month = date.getUTCMonth() + delta;
    const last = day(year, month + 1, 0).getUTCDate();
    return day(year, month, Math.min(last, preferredDay));
  }
  function moveDays(date, delta) {
    return day(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + delta);
  }

  function navButton(delta, label) {
    const arrow = Math.abs(delta) === 12 ? 'M10 7l5 5-5 5 M4 7l5 5-5 5' : 'M9 6l6 6-6 6';
    return `<button type="button" data-step="${delta}" title="${label}" aria-label="${label}">
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${arrow}"/></svg></button>`;
  }

  window.pickDate = (anchor, { value = '', month = '', label = '选择日期', onChange } = {}) => {
    const same = active?.anchor === anchor;
    active?.close(false);
    if (same || !anchor?.isConnected || !anchor.getClientRects().length) return;
    const now = today();
    let cursor = parse(value) || (iso(now).startsWith(month + '-') ? now : parse(month + '-01')) || now;
    let preferredDay = cursor.getUTCDate();
    const panel = anchor.closest('#panel');
    const pop = document.createElement('div');
    pop.className = 'date-popover';
    pop.id = 'date-popover';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', label);
    pop.innerHTML = `
      <div class="cal-nav">
        ${navButton(-12, '上一年')}${navButton(-1, '上个月')}
        <strong aria-live="polite" aria-atomic="true"></strong>
        ${navButton(1, '下个月')}${navButton(12, '下一年')}
      </div>
      <div class="cal-week" aria-hidden="true">${Array.from('一二三四五六日', s => '<span>'+s+'</span>').join('')}</div>
      <div class="cal-days" role="group" aria-label="选择日期"></div>
      <div class="cal-bottom">
        <span></span><button type="button" data-clear>清除</button>
        <button type="button" data-today>今天</button>
      </div>`;
    pop.querySelector('.cal-bottom span').textContent = label;
    const grid = pop.querySelector('.cal-days');
    const buttons = pop.querySelectorAll('[data-step]');
    const events = new AbortController();
    const { signal } = events;
    const watch = new MutationObserver(() => {
      if (!anchor.isConnected || !pop.isConnected || !anchor.getClientRects().length) close(false);
    });

    function close(restore = true) {
      if (signal.aborted) return;
      events.abort();
      watch.disconnect();
      active = null;
      pop.remove();
      anchor.removeAttribute('aria-controls');
      anchor.setAttribute('aria-expanded', 'false');
      if (restore && anchor.isConnected) anchor.focus({ preventScroll: true });
    }
    function commit(result) {
      close();
      onChange?.(result);
    }

    function draw() {
      const y = cursor.getUTCFullYear(), m = cursor.getUTCMonth();
      const first = day(y, m, 1);
      const start = moveDays(first, -mondayIndex(first));
      pop.querySelector('strong').textContent = y + ' 年 ' + pad(m + 1) + ' 月';
      for (const btn of buttons) btn.disabled = !valid(shiftMonth(cursor, Number(btn.dataset.step), 1));
      // 固定六周，翻月时工具栏和日历不跳动。
      grid.innerHTML = Array.from({ length: 42 }, (_, i) => {
        const date = moveDays(start, i);
        if (!valid(date)) return '<span></span>';
        const key = iso(date);
        return `<button type="button" data-date="${key}" aria-label="${key} 星期${'一二三四五六日'[i % 7]}"
          tabindex="${+date === +cursor ? 0 : -1}" aria-pressed="${key === value}"
          ${+date === +now ? 'aria-current="date"' : ''}
          ${date.getUTCMonth() !== m ? 'class="cal-other"' : ''}>${date.getUTCDate()}</button>`;
      }).join('');
    }

    function place() {
      const box = panel?.getBoundingClientRect();
      const left = Math.max(0, box?.left ?? 0) + 6;
      const right = Math.min(innerWidth, box?.right ?? innerWidth) - 6;
      const top = Math.max(0, box?.top ?? 0) + 6;
      const bottom = Math.min(innerHeight, box?.bottom ?? innerHeight) - 6;
      pop.style.maxWidth = (right - left) + 'px';
      pop.style.maxHeight = (bottom - top) + 'px';
      const rect = anchor.getBoundingClientRect();
      const w = pop.offsetWidth, h = pop.offsetHeight;
      let x = rect.left, y = rect.bottom + 5;
      if (y + h > bottom) {
        if (rect.top - h - 5 >= top) y = rect.top - h - 5;
        else if (rect.right + 5 + w <= right || rect.left - w - 5 >= left) {
          x = rect.right + 5 + w <= right ? rect.right + 5 : rect.left - w - 5;
          y = (rect.top + rect.bottom - h) / 2;
        } else if (rect.top - top > bottom - rect.bottom) y = rect.top - h - 5;
      }
      pop.style.left = Math.max(left, Math.min(right - w, x)) + 'px';
      pop.style.top = Math.max(top, Math.min(bottom - h, y)) + 'px';
    }

    function focusDay() {
      const target = grid.querySelector('[tabindex="0"]');
      target.focus({ preventScroll: true });
      if (pop.scrollHeight > pop.clientHeight) target.scrollIntoView({ block: 'nearest' });
    }
    function move(date, monthStep = false, focus = true) {
      if (!valid(date)) return;
      cursor = date;
      if (!monthStep) preferredDay = date.getUTCDate();
      draw();
      if (focus) focusDay();
    }
    pop.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      if (button.hasAttribute('data-clear')) return commit('');
      if (button.hasAttribute('data-today')) return commit(iso(today()));
      if (button.dataset.date) return commit(button.dataset.date);
      move(shiftMonth(cursor, Number(button.dataset.step), preferredDay), true, false);
      if (button.disabled) focusDay();
    }, { signal });
    pop.addEventListener('keydown', event => {
      if (!event.target.hasAttribute('data-date') || event.ctrlKey || event.altKey || event.metaKey) return;
      const delta = {
        ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7,
        Home: -mondayIndex(cursor), End: 6 - mondayIndex(cursor)
      }[event.key];
      if (typeof delta === 'number') {
        event.preventDefault();
        move(moveDays(cursor, delta));
      } else if (event.key === 'PageUp' || event.key === 'PageDown') {
        event.preventDefault();
        const steps = (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1);
        move(shiftMonth(cursor, steps, preferredDay), true);
      }
    }, { signal });

    active = { anchor, close };
    anchor.setAttribute('aria-haspopup', 'dialog');
    anchor.setAttribute('aria-controls', pop.id);
    anchor.setAttribute('aria-expanded', 'true');
    document.body.append(pop);
    draw();
    place();
    focusDay();
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
    const capture = { signal, capture: true };
    const outside = event => {
      if (!pop.contains(event.target) && !anchor.contains(event.target)) close(false);
    };
    document.addEventListener('pointerdown', outside, capture);
    document.addEventListener('focusin', outside, capture);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
      } else if (event.key === 'Tab') {
        const list = pop.querySelectorAll('button:not(:disabled):not([tabindex="-1"])');
        if (event.target === list[event.shiftKey ? 0 : list.length - 1]) close();
      }
    }, capture);
    window.addEventListener('scroll', event => {
      if (event.target !== pop) close(false);
    }, capture);
    window.addEventListener('resize', () => close(false), { signal });
    window.addEventListener('blur', () => close(false), { signal });
    document.addEventListener('visibilitychange', () => { if (document.hidden) close(false); }, { signal });
  };
})();
