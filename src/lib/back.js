import { useEffect, useRef } from 'react';

// LIFO stack of back-button handlers for Android hardware/gesture back.
// Modals, drawers, and active sub-sessions register a handler; the top-most
// active handler runs before router navigation or double-back-to-exit.

const stack = [];

export function pushBackHandler(fn) {
  stack.push(fn);
  return () => {
    const idx = stack.lastIndexOf(fn);
    if (idx !== -1) stack.splice(idx, 1);
  };
}

export function useBackHandler(active, handler) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return undefined;
    return pushBackHandler(() => {
      const res = ref.current?.();
      return res === false ? false : true;
    });
  }, [active]);
}

let lastExitTap = 0;

export function installAndroidBackHandler({ onExitHint }) {
  if (typeof window === 'undefined') return () => {};
  const handler = () => {
    for (let i = stack.length - 1; i >= 0; i -= 1) {
      try {
        if (stack[i]()) return 'handled';
      } catch { /* try next handler */ }
    }
    const h = window.location.hash || '#/';
    const isRoot = h === '' || h === '#' || h === '#/' || h.startsWith('#/?');
    if (!isRoot) {
      if (window.history.length > 1) {
        window.history.back();
      } else {
        window.location.hash = '#/';
      }
      return 'handled';
    }
    const now = Date.now();
    if (now - lastExitTap < 2000) {
      lastExitTap = 0;
      return 'exit';
    }
    lastExitTap = now;
    onExitHint?.();
    return 'handled';
  };
  window.__ebHandleAndroidBack = handler;
  return () => {
    if (window.__ebHandleAndroidBack === handler) delete window.__ebHandleAndroidBack;
  };
}
