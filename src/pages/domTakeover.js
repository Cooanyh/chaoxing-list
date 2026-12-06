export const wrapElements = () => {
  if (!document.body || document.getElementById('chaoxing-assignment-wrapper')) return;
  const wrapper = document.createElement('div');
  wrapper.id = 'chaoxing-assignment-wrapper';
  while (document.body.firstChild) {
    wrapper.appendChild(document.body.firstChild);
  }
  document.body.appendChild(wrapper);
  wrapper.style.display = 'none';
};

export const ensureResponsiveViewport = () => {
  if (!document.head) return;
  let viewport = Array.from(document.head.querySelectorAll('meta[name]')).find(
    (meta) => meta.getAttribute('name')?.trim().toLowerCase() === 'viewport'
  );
  if (!viewport) {
    viewport = document.createElement('meta');
    viewport.setAttribute('name', 'viewport');
    document.head.appendChild(viewport);
  }
  const directives = (viewport.getAttribute('content') || '')
    .split(',')
    .map((d) => d.trim())
    .filter(Boolean);
  const widthIndex = directives.findIndex((d) => /^width\s*=/i.test(d));
  if (widthIndex >= 0) directives[widthIndex] = 'width=device-width';
  else directives.unshift('width=device-width');
  if (!directives.some((d) => /^initial-scale\s*=/i.test(d))) {
    directives.push('initial-scale=1');
  }
  viewport.setAttribute('content', directives.join(', '));
};

export const removeHtmlStyle = () => {
  document.querySelector('html')?.removeAttribute('style');
};

export const removeStyles = () => {
  removeHtmlStyle();
  document.querySelectorAll('link[rel=stylesheet]').forEach((style) => {
    if (style.getAttribute('href')?.includes('chaoxing')) {
      style.remove();
    }
  });
};

export const keepRemoveHtmlStyle = () => {
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.type === 'attributes' && mutation.attributeName === 'style') {
        removeHtmlStyle();
      }
    });
  });
  const html = document.querySelector('html');
  if (html) observer.observe(html, { attributes: true });
};

export const removeScripts = () => {
  document.querySelectorAll('script').forEach((script) => {
    if (script.getAttribute('src')?.includes('chaoxing')) {
      script.remove();
    }
  });
};

export const takeoverChaoxingPage = ({ keepWatchHtmlStyle = false } = {}) => {
  wrapElements();
  ensureResponsiveViewport();
  removeStyles();
  if (keepWatchHtmlStyle) keepRemoveHtmlStyle();
  removeScripts();
};
