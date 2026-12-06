import { HOST_THEME_STORAGE_KEY, URL_DASHBOARD } from '../core/constants.js';

const resolveHostThemeMode = (mode) => {
  if (mode === 'dark' || mode === 'light') return mode;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export const fixCssConflict = () => {
  const style = document.createElement('style');
  style.textContent = `
    .menu-list .label-item h3 {
      font-size: 14px !important;
      margin: 0 !important;
      line-height: 24px !important;
      font-weight: normal !important;
    }
    div.menubar a h5 {
      font-size: 14px !important;
      margin: 0 !important;
      line-height: normal !important;
      font-weight: bold !important;
      white-space: nowrap !important;
    }
    .leftnav h3, .left_nav h3, .funclistul h3, .user-info h3,
    div[class*="menu"] h3, div[class*="nav"] h3, #space_left h3, .space-left h3 {
      font-size: 14px !important;
    }
    .space_opt .manageBtn {
      font-size: 12px !important;
      line-height: 24px !important;
      height: auto !important;
      width: auto !important;
      padding: 0 10px !important;
      margin: 0 5px !important;
      display: inline-block !important;
      box-sizing: content-box !important;
      text-align: center !important;
      white-space: nowrap !important;
      border-radius: 4px !important;
    }
    .space_opt a.manageBtn {
      text-decoration: none !important;
      color: #333 !important;
    }
  `;
  (document.head || document.documentElement).appendChild(style);
};

export const startHostDarkModeSync = () => {
  if (!document.getElementById('cx-host-dark-style')) {
    const hostStyle = document.createElement('style');
    hostStyle.id = 'cx-host-dark-style';
    hostStyle.textContent = `
      html[data-cx-theme="dark"],
      html[data-cx-theme="dark"] body {
        color-scheme: dark !important;
        background: #0b0d12 !important;
        background-image: none !important;
        color: #f3f4f6 !important;
      }
      html[data-cx-theme="dark"] .box,
      html[data-cx-theme="dark"] .main,
      html[data-cx-theme="dark"] .main-box,
      html[data-cx-theme="dark"] .content,
      html[data-cx-theme="dark"] .wrap,
      html[data-cx-theme="dark"] .container,
      html[data-cx-theme="dark"] .layout,
      html[data-cx-theme="dark"] .page-wrap,
      html[data-cx-theme="dark"] .space_main,
      html[data-cx-theme="dark"] #space_main,
      html[data-cx-theme="dark"] .right,
      html[data-cx-theme="dark"] .right-box,
      html[data-cx-theme="dark"] .frame_box,
      html[data-cx-theme="dark"] .iframe-box,
      html[data-cx-theme="dark"] .main-right,
      html[data-cx-theme="dark"] .rightContent,
      html[data-cx-theme="dark"] .right_content,
      html[data-cx-theme="dark"] .wid100 {
        background: #0b0d12 !important;
        background-image: none !important;
        color: #f3f4f6 !important;
        border-color: rgba(255, 255, 255, 0.08) !important;
      }
      html[data-cx-theme="dark"] .header,
      html[data-cx-theme="dark"] .head,
      html[data-cx-theme="dark"] .top,
      html[data-cx-theme="dark"] .header-wrap,
      html[data-cx-theme="dark"] .top-header,
      html[data-cx-theme="dark"] #header,
      html[data-cx-theme="dark"] .space_top,
      html[data-cx-theme="dark"] .headerBox,
      html[data-cx-theme="dark"] .topbar,
      html[data-cx-theme="dark"] header,
      html[data-cx-theme="dark"] [data-cx-host-header="1"],
      html[data-cx-theme="dark"] [data-cx-host-header="1"] > div {
        background: #12151c !important;
        background-color: #12151c !important;
        background-image: none !important;
        color: #f3f4f6 !important;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08) !important;
        box-shadow: none !important;
      }
      html[data-cx-theme="dark"] .left,
      html[data-cx-theme="dark"] .left-box,
      html[data-cx-theme="dark"] .leftnav,
      html[data-cx-theme="dark"] .left_nav,
      html[data-cx-theme="dark"] .leftSide,
      html[data-cx-theme="dark"] .left-side,
      html[data-cx-theme="dark"] #space_left,
      html[data-cx-theme="dark"] .space-left,
      html[data-cx-theme="dark"] .menubar,
      html[data-cx-theme="dark"] div.menubar[role="menubar"],
      html[data-cx-theme="dark"] .menu-list,
      html[data-cx-theme="dark"] .menu-list-box,
      html[data-cx-theme="dark"] ul.menu-list-ul,
      html[data-cx-theme="dark"] ul.funclistul,
      html[data-cx-theme="dark"] .side-bar,
      html[data-cx-theme="dark"] .sidebar,
      html[data-cx-theme="dark"] .nav-left,
      html[data-cx-theme="dark"] .leftMenu,
      html[data-cx-theme="dark"] .left-menu,
      html[data-cx-theme="dark"] .user-info,
      html[data-cx-theme="dark"] .userInfo,
      html[data-cx-theme="dark"] .personal-info,
      html[data-cx-theme="dark"] [data-cx-host-sidebar="1"] {
        background: #12151c !important;
        background-color: #12151c !important;
        background-image: none !important;
        color: #d1d5db !important;
        border-color: rgba(255, 255, 255, 0.08) !important;
        box-shadow: none !important;
      }
      html[data-cx-theme="dark"] [data-cx-host-sidebar="1"] :is(div, section, nav, header, footer, ul, li, a, button, p, span) {
        background-color: transparent !important;
        background-image: none !important;
        border-color: rgba(255, 255, 255, 0.08) !important;
        box-shadow: none !important;
      }
      html[data-cx-theme="dark"] [data-cx-host-sidebar="1"] :is(a, h1, h2, h3, h4, h5, p, span),
      html[data-cx-theme="dark"] .leftnav a,
      html[data-cx-theme="dark"] .left_nav a,
      html[data-cx-theme="dark"] .menubar a,
      html[data-cx-theme="dark"] .menu-list a,
      html[data-cx-theme="dark"] ul.menu-list-ul li a,
      html[data-cx-theme="dark"] ul.funclistul li a,
      html[data-cx-theme="dark"] .leftnav h3,
      html[data-cx-theme="dark"] .left_nav h3,
      html[data-cx-theme="dark"] .menubar h5,
      html[data-cx-theme="dark"] .menu-list h3,
      html[data-cx-theme="dark"] .user-info *,
      html[data-cx-theme="dark"] .personalName,
      html[data-cx-theme="dark"] .schoolName,
      html[data-cx-theme="dark"] .header a,
      html[data-cx-theme="dark"] .header span {
        color: #e5e7eb !important;
      }
      html[data-cx-theme="dark"] [data-cx-host-sidebar="1"] :is(a, li):hover,
      html[data-cx-theme="dark"] .menubar a:hover,
      html[data-cx-theme="dark"] .menu-list li:hover,
      html[data-cx-theme="dark"] ul.menu-list-ul li a:hover,
      html[data-cx-theme="dark"] ul.funclistul li a:hover {
        background-color: rgba(255, 255, 255, 0.06) !important;
        color: #ffffff !important;
      }
      html[data-cx-theme="dark"] [data-cx-host-sidebar="1"] :is(a.cur, a.active, a.on, a.selected, li.cur, li.active, li.on, li.selected, [class*="active"], [class*="selected"], [class*="cur"]),
      html[data-cx-theme="dark"] .menubar a.cur,
      html[data-cx-theme="dark"] .menubar a.active,
      html[data-cx-theme="dark"] .menu-list li.active,
      html[data-cx-theme="dark"] .menu-list li.cur,
      html[data-cx-theme="dark"] ul.menu-list-ul li.cur a,
      html[data-cx-theme="dark"] ul.funclistul li.cur a {
        background-color: rgba(96, 165, 250, 0.16) !important;
        color: #93c5fd !important;
      }
      html[data-cx-theme="dark"] [data-cx-host-sidebar="1"] :is(a.cur, a.active, li.cur, li.active, [class*="active"], [class*="cur"]) :is(span, h3, h5) {
        color: #93c5fd !important;
      }
      html[data-cx-theme="dark"] .space_opt a.manageBtn {
        background: #181c26 !important;
        color: #e5e7eb !important;
        border: 1px solid rgba(255, 255, 255, 0.12) !important;
      }
      html[data-cx-theme="dark"] .dropdown-menu,
      html[data-cx-theme="dark"] .user-dropdown,
      html[data-cx-theme="dark"] .pop {
        background: #171b24 !important;
        color: #f3f4f6 !important;
        border-color: rgba(255, 255, 255, 0.12) !important;
      }
      html[data-cx-theme="dark"] iframe {
        background: #0b0d12 !important;
        border-color: rgba(255, 255, 255, 0.08) !important;
      }
      html[data-cx-theme-switching="1"],
      html[data-cx-theme-switching="1"] body,
      html[data-cx-theme-switching="1"] .box,
      html[data-cx-theme-switching="1"] .main,
      html[data-cx-theme-switching="1"] .header,
      html[data-cx-theme-switching="1"] [data-cx-host-sidebar="1"],
      html[data-cx-theme-switching="1"] [data-cx-host-sidebar="1"] *,
      html[data-cx-theme-switching="1"] [data-cx-host-header="1"],
      html[data-cx-theme-switching="1"] [data-cx-host-header="1"] * {
        transition: background-color 360ms cubic-bezier(0.22, 1, 0.36, 1), color 360ms ease, border-color 360ms ease !important;
      }
      html[data-cx-theme="dark"] ::-webkit-scrollbar { width: 6px; height: 6px; }
      html[data-cx-theme="dark"] ::-webkit-scrollbar-track { background: transparent; }
      html[data-cx-theme="dark"] ::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.16); border-radius: 3px; }
      html[data-cx-theme="dark"] ::-webkit-scrollbar-thumb:hover { background: rgba(255, 255, 255, 0.28); }
    `;
    (document.head || document.documentElement).appendChild(hostStyle);
  }

  const tagHostLayoutNodes = () => {
    try {
      const anchor = document.querySelector(
        'div.menubar[role="menubar"], ul.menu-list-ul, ul.funclistul, #first1000000, #first_chaoxing_assignment_dashboard'
      );
      if (anchor) {
        let cur = anchor;
        let sidebarRoot = anchor;
        while (
          cur &&
          cur.parentElement &&
          cur.parentElement !== document.body &&
          cur.parentElement !== document.documentElement
        ) {
          const p = cur.parentElement;
          const rect = p.getBoundingClientRect?.();
          if (rect && rect.width > 0 && rect.width < 360 && !p.querySelector?.('iframe')) {
            sidebarRoot = p;
            cur = p;
          } else {
            break;
          }
        }
        sidebarRoot?.setAttribute?.('data-cx-host-sidebar', '1');
      }
      const winW = window.innerWidth || 1000;
      const candidates = document.querySelectorAll('body > div, body > header, .box > div, .main > div');
      for (const el of candidates) {
        if (el.getAttribute('data-cx-host-header') === '1') continue;
        const r = el.getBoundingClientRect?.();
        if (r && r.top <= 8 && r.height >= 36 && r.height <= 96 && r.width >= winW * 0.6 && !el.querySelector?.('iframe')) {
          el.setAttribute('data-cx-host-header', '1');
        }
      }
    } catch {}
  };

  tagHostLayoutNodes();
  setTimeout(tagHostLayoutNodes, 400);
  setTimeout(tagHostLayoutNodes, 1500);
  if (typeof MutationObserver === 'function' && !window.__cxHostLayoutObserver) {
    let tagTimer = null;
    const obs = new MutationObserver(() => {
      if (tagTimer) return;
      tagTimer = setTimeout(() => {
        tagTimer = null;
        tagHostLayoutNodes();
      }, 120);
    });
    window.__cxHostLayoutObserver = obs;
    obs.observe(document.documentElement || document, { childList: true, subtree: true });
    setTimeout(() => {
      try {
        obs.disconnect();
      } catch {}
    }, 15000);
  }

  const readHostMode = () => {
    try {
      return localStorage.getItem(HOST_THEME_STORAGE_KEY) || 'system';
    } catch {
      return 'system';
    }
  };

  const applyHostTheme = (resolved, animate = false) => {
    const prev = document.documentElement.getAttribute('data-cx-theme');
    if (animate && prev && prev !== resolved) {
      document.documentElement.setAttribute('data-cx-theme-switching', '1');
      clearTimeout(window.__cxHostThemeSwitchTimer);
      window.__cxHostThemeSwitchTimer = setTimeout(() => {
        document.documentElement.removeAttribute('data-cx-theme-switching');
      }, 460);
    }
    document.documentElement.setAttribute('data-cx-theme', resolved);
  };

  applyHostTheme(resolveHostThemeMode(readHostMode()));

  window.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener?.('change', () => {
    if (readHostMode() === 'system') applyHostTheme(resolveHostThemeMode('system'));
  });

  if (!window.__cxHostThemeSyncAttached) {
    window.__cxHostThemeSyncAttached = true;
    window.addEventListener('message', (event) => {
      const payload = event?.data;
      if (!payload || payload.type !== 'chaoxing-list-theme-sync') return;
      if (event.origin && !event.origin.includes('chaoxing.com')) return;
      if (payload.themeMode) {
        try {
          localStorage.setItem(HOST_THEME_STORAGE_KEY, payload.themeMode);
        } catch {}
      }
      const resolved =
        payload.resolved === 'dark' || payload.resolved === 'light'
          ? payload.resolved
          : resolveHostThemeMode(payload.themeMode || readHostMode());
      applyHostTheme(resolved, Boolean(payload.animate));
    });
  }
};

const createMenuItem = (id, text, iconClass, targetUrl) => {
  const menubarElement = document.querySelector('div.menubar[role="menubar"]');
  if (!menubarElement) return;
  const a = document.createElement('a');
  a.setAttribute('role', 'menuitem');
  a.setAttribute('tabindex', '-1');
  a.id = `first${id}`;
  a.setAttribute('onclick', `setUrl('${id}','${targetUrl}',this,'0','${text}')`);
  a.setAttribute('dataurl', targetUrl);

  const icon = document.createElement('span');
  icon.className = `icon-space ${iconClass}`;
  a.appendChild(icon);

  const h5 = document.createElement('h5');
  h5.title = text;
  h5.innerHTML = `<b>${text}</b>`;
  a.appendChild(h5);

  const arrow = document.createElement('span');
  arrow.className = 'arrow icon-uniE900';
  a.appendChild(arrow);

  menubarElement.prepend(a);
};

const createMenuItemNew = (id, text, iconClass, targetUrl) => {
  const menuListElement = document.querySelector('ul.menu-list-ul');
  if (!menuListElement) return;
  const li = document.createElement('li');
  li.setAttribute('level', '1');
  li.setAttribute('table-type', '1');
  li.setAttribute('data-id', `chaoxing-assignment-${id}`);

  const div = document.createElement('div');
  div.className = 'label-item';
  div.setAttribute('role', 'menuitem');
  div.setAttribute('level', '1');
  div.setAttribute('tabindex', '-1');
  div.setAttribute('name', text);
  div.setAttribute('id', `first_chaoxing_assignment_${id}`);
  div.setAttribute('onclick', `setUrl('chaoxing-assignment-${id}','${targetUrl}',this,'0','${text}')`);
  div.setAttribute('dataurl', targetUrl);

  const icon = document.createElement('span');
  icon.className = `icon-space ${iconClass}`;
  div.appendChild(icon);

  const h3 = document.createElement('h3');
  h3.title = text;
  h3.textContent = text;
  div.appendChild(h3);

  const arrow = document.createElement('span');
  arrow.className = 'slide-arrow icon-h-arrow-l hide';
  div.appendChild(arrow);

  li.appendChild(div);
  const schoolLevel = document.createElement('div');
  schoolLevel.className = 'school-level';
  schoolLevel.appendChild(document.createElement('ul'));
  li.appendChild(schoolLevel);

  menuListElement.prepend(li);
};

const createMenuItemLegacy = (id, text, iconClass, targetUrl) => {
  const list = document.querySelector('ul.funclistul');
  if (list && !document.querySelector(`#li_chaoxing-assignment-${id}`)) {
    const li = document.createElement('li');
    li.id = `li_chaoxing-assignment-${id}`;
    li.innerHTML = `<span></span><a id="chaoxing-assignment-${id}" href="javascript:switchM('chaoxing-assignment-${id}','${targetUrl}')" target="_top" title="${text}"><b class="liticons znewyun ${iconClass}"></b><em>${text}</em></a>`;
    list.prepend(li);
  }
};

const initMenus = () => {
  if (document.querySelector('div.menubar[role="menubar"]')) {
    if (!document.querySelector('#first1000000')) {
      createMenuItem('1000000', '学习仪表盘', 'icon-bj', URL_DASHBOARD);
    }
  } else if (document.querySelector('ul.menu-list-ul')) {
    if (!document.querySelector('#first_chaoxing_assignment_dashboard')) {
      createMenuItemNew('dashboard', '学习仪表盘', 'icon-bj', URL_DASHBOARD);
    }
  } else if (document.querySelector('ul.funclistul')) {
    createMenuItemLegacy('dashboard', '学习仪表盘', 'zne_bj_icon', URL_DASHBOARD);
  }
};

const getDashboardMenuItem = () =>
  document.querySelector(
    '#first1000000, #first_chaoxing_assignment_dashboard, #li_chaoxing-assignment-dashboard a, a[href*="chaoxing-dashboard"]'
  );

export const startDashboardMenuBootstrap = () => {
  let stopped = false;
  let autoOpenScheduled = false;
  let observerTimer = null;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    observer.disconnect();
    clearInterval(pollTimer);
    clearTimeout(stopTimer);
    if (observerTimer !== null) clearTimeout(observerTimer);
    window.removeEventListener('pagehide', stop);
  };

  const ensureMenu = () => {
    if (stopped) return;
    initMenus();
    if (autoOpenScheduled) return;
    const menuItem = getDashboardMenuItem();
    if (!menuItem) return;

    autoOpenScheduled = true;
    setTimeout(() => {
      const currentMenuItem = getDashboardMenuItem();
      if (currentMenuItem?.isConnected) {
        currentMenuItem.click();
      }
    }, 500);
  };

  const scheduleEnsureMenu = () => {
    if (stopped || observerTimer !== null) return;
    observerTimer = setTimeout(() => {
      observerTimer = null;
      ensureMenu();
    }, 100);
  };

  const observer = new MutationObserver(scheduleEnsureMenu);
  observer.observe(document.documentElement || document, { childList: true, subtree: true });
  const pollTimer = setInterval(ensureMenu, 1000);
  const stopTimer = setTimeout(stop, 60000);
  window.addEventListener('pagehide', stop, { once: true });
  ensureMenu();
};

export const initHostFrame = ({ includeDarkSync = true } = {}) => {
  fixCssConflict();
  if (includeDarkSync) startHostDarkModeSync();
  startDashboardMenuBootstrap();
};
