/* Goes first in a test build (tools/build_dist.js --preview), never in the live app. A test copy hosted under the
   same address as the live app would share its browser storage: it could read, overwrite or clear real plans. Here
   every name the test copy stores under is given its own beginning, so it sees and touches only its own. */
(function () {
  'use strict';
  const MARK = 'test-build:';
  const apart = (store) => {
    const names = () => Array.from({ length: store.length }, (_, i) => store.key(i)).filter((k) => k.startsWith(MARK)).map((k) => k.slice(MARK.length));
    const own = {
      getItem: (k) => store.getItem(MARK + k), setItem: (k, v) => store.setItem(MARK + k, v), removeItem: (k) => store.removeItem(MARK + k),
      clear: () => names().forEach((k) => store.removeItem(MARK + k)), key: (i) => names()[i] ?? null,
      get length() { return names().length; },
    };
    return new Proxy(own, {
      get: (t, k) => (k in t ? t[k] : typeof k === 'string' ? t.getItem(k) ?? undefined : undefined),
      set: (t, k, v) => { t.setItem(k, String(v)); return true; },
      deleteProperty: (t, k) => { t.removeItem(k); return true; },
      has: (t, k) => k in t || (typeof k === 'string' && t.getItem(k) !== null),
      ownKeys: () => names(),
      getOwnPropertyDescriptor: (t, k) => (typeof k === 'string' && t.getItem(k) !== null ? { value: t.getItem(k), writable: true, enumerable: true, configurable: true } : undefined),
    });
  };
  let safe = true;
  for (const name of ['localStorage', 'sessionStorage']) {
    try {
      const real = window[name], mine = apart(real);
      Object.defineProperty(window, name, { configurable: true, get: () => mine });
      safe = safe && window[name] === mine;
    } catch { /* storage switched off: there is nothing to keep apart */ }
  }
  if (window.IDBFactory) {
    for (const way of ['open', 'deleteDatabase']) {
      const ask = IDBFactory.prototype[way];
      IDBFactory.prototype[way] = function (name, ...rest) { return ask.call(this, MARK + name, ...rest); };
    }
  }
  if (window.BroadcastChannel) window.BroadcastChannel = class extends window.BroadcastChannel { constructor(name) { super(MARK + name); } };
  // if the browser would not let storage be kept apart, nothing else may run
  if (!safe) { window.stop(); document.documentElement.textContent = 'This test build cannot keep its data apart from the live app in this browser, so it has stopped.'; return; }
  addEventListener('DOMContentLoaded', () => {
    const tag = document.createElement('div');
    tag.textContent = 'Test build';
    tag.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;pointer-events:none;padding:3px 8px;border-radius:6px;background:#7a1f1f;color:#fff;font:600 12px system-ui,sans-serif';
    document.body.append(tag);
  });
})();
