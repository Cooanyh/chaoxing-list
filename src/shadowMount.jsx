import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { PortalProvider } from './PortalContext.jsx';
import { isChaoxingHost } from './core/gm.js';
import appCss from './styles/app.css?inline';

// Tailwind v4 @property declarations must live in the host document head to work inside Shadow DOM
const extractAtPropertyRules = (cssText) => {
  const properties = [];
  const remaining = cssText.replace(/@property\s+[^{]+\{[^}]*\}/g, (match) => {
    properties.push(match);
    return '';
  });
  return { propertiesCss: properties.join('\n'), shadowCss: remaining };
};

const ensureHostFallbackStyles = (propertiesCss) => {
  if (typeof document === 'undefined' || !document.head) return;
  if (propertiesCss && !document.getElementById('cx-tw-properties')) {
    const propStyle = document.createElement('style');
    propStyle.id = 'cx-tw-properties';
    propStyle.textContent = propertiesCss;
    document.head.appendChild(propStyle);
  }
  if (!document.getElementById('cx-host-page-reset')) {
    const resetStyle = document.createElement('style');
    resetStyle.id = 'cx-host-page-reset';
    resetStyle.textContent = `
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        width: 100% !important;
        min-height: 100vh !important;
        background-color: #F5F6FA !important;
      }
      html[data-cx-theme="dark"],
      html[data-cx-theme="dark"] body {
        background-color: #0F0F12 !important;
      }
      ::view-transition-old(root),
      ::view-transition-new(root) {
        animation: none !important;
        mix-blend-mode: normal !important;
      }
      ::view-transition-new(root) {
        z-index: 99999 !important;
      }
    `;
    document.head.appendChild(resetStyle);
  }
};

export const mountDashboardApp = ({ initialView = 'dashboard', route = 'dev_preview' } = {}) => {
  const useShadow =
    isChaoxingHost() || (typeof window !== 'undefined' && window.location.search.includes('shadow=1'));

  if (!useShadow) {
    const rootEl = document.getElementById('root') || document.body.appendChild(document.createElement('div'));
    if (!document.getElementById('cx-dev-style')) {
      const style = document.createElement('style');
      style.id = 'cx-dev-style';
      style.textContent = appCss;
      document.head.appendChild(style);
    }
    const root = createRoot(rootEl);
    root.render(
      <PortalProvider value={{ portalContainer: document.body, shadowRootEl: rootEl, isShadowDom: false }}>
        <App initialView={initialView} route={route} />
      </PortalProvider>
    );
    return;
  }

  const { propertiesCss, shadowCss } = extractAtPropertyRules(appCss);
  ensureHostFallbackStyles(propertiesCss);

  let host = document.getElementById('cx-app-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'cx-app-host';
    host.style.cssText = 'position:relative;z-index:1;width:100%;min-height:100vh;';
    document.body.appendChild(host);
  }

  const shadowRoot = host.shadowRoot || host.attachShadow({ mode: 'open' });
  shadowRoot.innerHTML = '';

  const styleEl = document.createElement('style');
  styleEl.textContent = shadowCss;
  shadowRoot.appendChild(styleEl);

  const shadowAppRoot = document.createElement('div');
  shadowAppRoot.id = 'cx-shadow-root';
  shadowAppRoot.className = 'cx-shadow-root min-h-screen text-neutral-900 dark:text-neutral-100';
  shadowRoot.appendChild(shadowAppRoot);

  const portalRoot = document.createElement('div');
  portalRoot.id = 'cx-portal-root';
  portalRoot.className = 'text-neutral-900 dark:text-neutral-100';
  shadowAppRoot.appendChild(portalRoot);

  const mountPoint = document.createElement('div');
  mountPoint.id = 'cx-react-mount';
  shadowAppRoot.insertBefore(mountPoint, portalRoot);

  const root = createRoot(mountPoint);
  root.render(
    <PortalProvider value={{ portalContainer: portalRoot, shadowRootEl: shadowAppRoot, isShadowDom: true }}>
      <App initialView={initialView} route={route} />
    </PortalProvider>
  );
};
