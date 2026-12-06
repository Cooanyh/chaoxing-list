import { isExamAutoFullPreviewEnabled } from '../core/storage.js';

const CHECK_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>';

export const showSubpageToast = (msg, isHtml = false) => {
  if (!document.body) return;
  const old = document.getElementById('cx-exam-preview-toast');
  if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'cx-exam-preview-toast';
  if (isHtml) el.innerHTML = msg;
  else el.textContent = msg;
  el.style.cssText =
    'position:fixed;right:20px;bottom:20px;z-index:999999;display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:10px;background:rgba(15,23,42,.88);color:#fff;font-size:13px;box-shadow:0 8px 24px rgba(0,0,0,.22);pointer-events:none;transition:opacity .25s ease;';
  document.body.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 260);
  }, 2800);
};

const tryOpenExamFullPreview = () => {
  const href = window.location?.href || '';
  if (href.includes('ispreview=1') || href.includes('examPreview') || href.includes('topreview')) {
    return 'already_full';
  }
  const docs = [document];
  try {
    document.querySelectorAll('iframe').forEach((frame) => {
      try {
        if (frame.contentDocument) docs.push(frame.contentDocument);
      } catch {}
    });
  } catch {}

  let visibleLeafCount = 0;
  for (const doc of docs) {
    const raw = doc.querySelectorAll('.questionLi, .TiMu');
    for (const el of raw) {
      if (el.querySelector('.questionLi, .TiMu')) continue;
      if ((el.innerText || '').trim().length > 0 && el.offsetHeight > 0) visibleLeafCount += 1;
    }
  }
  if (visibleLeafCount > 1) return 'already_full';

  const triggerClick = (el) => {
    if (!el) return false;
    if (el.getAttribute?.('target') === '_blank') el.removeAttribute('target');
    el.click();
    return true;
  };
  const cleanTxt = (el) => (el?.innerText || el?.textContent || '').replace(/\s+/g, '').trim();
  const isPreviewText = (txt) =>
    txt === '整卷预览' ||
    txt === '预览整卷' ||
    txt === '显示全部题目' ||
    txt === '全部题目' ||
    (txt.includes('整卷预览') && txt.length <= 10);

  for (const doc of docs) {
    const actionEls = doc.querySelectorAll('a, button, input[type="button"]');
    for (const c of actionEls) {
      if (c.offsetParent === null) continue;
      const onclickStr = `${c.getAttribute('onclick') || ''} ${c.getAttribute('href') || ''}`;
      const txt = cleanTxt(c) || String(c.value || '').replace(/\s+/g, '').trim();
      if (/topreview|examPreview|previewPaper|preview/i.test(onclickStr) && (txt.includes('整卷') || txt.includes('预览'))) {
        if (triggerClick(c)) return 'clicked';
      }
    }
    for (const c of actionEls) {
      if (c.offsetParent === null) continue;
      const txt = cleanTxt(c) || String(c.value || '').replace(/\s+/g, '').trim();
      if (isPreviewText(txt) && triggerClick(c)) return 'clicked';
    }
  }

  for (const doc of docs) {
    const containers = doc.querySelectorAll('span, li, div');
    for (const c of containers) {
      if (c.offsetParent === null) continue;
      const txt = cleanTxt(c);
      if (!isPreviewText(txt)) continue;
      const hasChildMatch = Array.from(c.children || []).some((ch) => {
        const cTxt = cleanTxt(ch);
        return cTxt.includes('整卷预览') || cTxt.includes('全部题目') || cTxt.includes('预览整卷');
      });
      if (hasChildMatch) continue;
      const target = c.querySelector('a, button') || c.closest?.('[onclick], a, button') || c;
      if (triggerClick(target)) return 'clicked';
    }
  }

  try {
    if (typeof window.topreview === 'function') {
      window.topreview();
      return 'clicked';
    }
  } catch {}
  return 'not_found';
};

export const startExamAutoFullPreview = () => {
  if (!isExamAutoFullPreviewEnabled()) return;
  const delays = [400, 1500, 3000];
  let done = false;
  delays.forEach((ms) => {
    setTimeout(() => {
      if (done) return;
      const result = tryOpenExamFullPreview();
      if (result === 'clicked') {
        done = true;
        showSubpageToast(`${CHECK_ICON_SVG} 已自动切换至整卷预览`, true);
      } else if (result === 'already_full') {
        done = true;
      }
    }, ms);
  });
};
