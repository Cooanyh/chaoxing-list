import {
  GM_addStyle as monkeyAddStyle,
  GM_getValue as monkeyGetValue,
  GM_setValue as monkeySetValue,
  GM_xmlhttpRequest as monkeyXmlhttpRequest,
  unsafeWindow as monkeyUnsafeWindow
} from 'vite-plugin-monkey/dist/client';

export function isChaoxingHost() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname || '';
  return host.endsWith('chaoxing.com');
}

export function getUnsafeWindow() {
  try {
    if (monkeyUnsafeWindow) return monkeyUnsafeWindow;
  } catch {}
  return typeof window !== 'undefined' ? window : globalThis;
}

export function gmAddStyle(css) {
  try {
    if (typeof monkeyAddStyle === 'function') {
      return monkeyAddStyle(css);
    }
  } catch {}
  if (typeof document !== 'undefined' && document.head) {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    return style;
  }
  return null;
}

export function gmGetValue(key, defaultValue = null) {
  try {
    if (typeof monkeyGetValue === 'function') {
      const val = monkeyGetValue(key, defaultValue);
      if (val !== undefined) return val;
    }
  } catch {}
  try {
    const raw = localStorage.getItem(`__gm_${key}`);
    if (raw !== null) return JSON.parse(raw);
  } catch {}
  return defaultValue;
}

export function gmSetValue(key, value) {
  try {
    if (typeof monkeySetValue === 'function') {
      monkeySetValue(key, value);
      return;
    }
  } catch {}
  try {
    localStorage.setItem(`__gm_${key}`, JSON.stringify(value));
  } catch {}
}

export function gmXmlhttpRequest(details) {
  try {
    if (typeof monkeyXmlhttpRequest === 'function') {
      return monkeyXmlhttpRequest(details);
    }
  } catch {}
  const err = new Error('GM_xmlhttpRequest is unavailable in local dev preview');
  if (typeof details?.onerror === 'function') {
    details.onerror(err);
  }
  return null;
}
