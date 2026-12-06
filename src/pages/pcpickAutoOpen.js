import { normalizeChaoxingUrl } from '../core/directJump.js';
import { getUnsafeWindow } from '../core/gm.js';
import { showSubpageToast } from './examAutoPreview.js';

const CHECK_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>';

const tryOpenPcpickActive = (activeId) => {
  const exactActiveId = String(activeId || '').trim();
  if (!exactActiveId) return false;
  const escapedId = exactActiveId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const exactOnclickRe = new RegExp(`activeDetail\\(\\s*['"]?${escapedId}['"]?\\s*(?:,|\\))`);
  const tokenOnclickRe = new RegExp(`(?:^|[^\\d])${escapedId}(?:$|[^\\d])`);
  const docs = [document];
  try {
    document.querySelectorAll('iframe').forEach((frame) => {
      try {
        if (frame.contentDocument) docs.push(frame.contentDocument);
      } catch {}
    });
  } catch {}

  for (const doc of docs) {
    let target = doc.querySelector(`[data-activeid="${exactActiveId}"], #active_${exactActiveId}`);
    if (!target) {
      const detailCandidates = doc.querySelectorAll('[onclick*="activeDetail("]');
      for (const el of detailCandidates) {
        if (exactOnclickRe.test(el.getAttribute('onclick') || '')) {
          target = el;
          break;
        }
      }
    }
    if (!target) {
      const onclickCandidates = doc.querySelectorAll('[onclick]');
      for (const el of onclickCandidates) {
        if (tokenOnclickRe.test(el.getAttribute('onclick') || '')) {
          target = el;
          break;
        }
      }
    }
    if (target) {
      const pageWin = getUnsafeWindow();
      const origOpen = pageWin?.open;
      const origWinOpen = window.open;
      const sameTabOpen = (url) => {
        if (url && String(url) !== 'about:blank') {
          window.location.href = normalizeChaoxingUrl(url, window.location.origin);
        }
        return window;
      };
      try {
        if (pageWin) pageWin.open = sameTabOpen;
        window.open = sameTabOpen;
      } catch {}
      try {
        if (target.getAttribute?.('target') === '_blank') target.removeAttribute('target');
        const innerClick = target.querySelector('a, dd, p, .Mct') || target;
        if (innerClick.getAttribute?.('target') === '_blank') innerClick.removeAttribute('target');
        innerClick.click();
      } finally {
        setTimeout(() => {
          try {
            if (pageWin && origOpen) pageWin.open = origOpen;
            if (origWinOpen) window.open = origWinOpen;
          } catch {}
        }, 1500);
      }
      return true;
    }
  }
  return false;
};

export const startPcpickAutoOpen = () => {
  const hash = window.location?.hash || '';
  const match = hash.match(/#active_(\d+)/);
  const activeId = match?.[1] || '';
  if (!activeId) return;
  const delays = [150, 500, 1000, 1800, 3000];
  let opened = false;
  delays.forEach((ms) => {
    setTimeout(() => {
      if (opened) return;
      if (tryOpenPcpickActive(activeId)) {
        opened = true;
        showSubpageToast(`${CHECK_ICON_SVG} 已自动进入目标活动`, true);
      }
    }, ms);
  });
};
