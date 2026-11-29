const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
(async () => {
  let source = fs.readFileSync(path.join(__dirname, '../chaoxing-list.user.js'), 'utf8');
  const marker = source.indexOf('      return (_ctx, _cache) => {', source.indexOf('  const _sfc_dashboard ='));
  assert.ok(marker > 0);
  source = source.slice(0, marker) + 'window.cxDashboard = { retryActivitiesData, loadActivitiesData, activitiesItems, activitiesLoadIssues, activitiesLoadFailed, loading, todoItems, currentView, fetchCourseActivitiesOnHover, settings, evaluateDeadlineReminders, showDeadlineReminderDialog };\n' + source.slice(marker);
  const browser = await chromium.launch({ headless: true, ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }), errors = [], calls = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.context().addCookies([{ name: '_uid', value: '101', domain: '.chaoxing.com', path: '/' }]);
    let round = 1, failed = '';
    const assets = process.env.CHAOXING_TEST_ASSETS || path.join(os.tmpdir(), 'chaoxing-beta-assets');
    const css = fs.existsSync(path.join(assets, 'vuetify.css')) ? fs.readFileSync(path.join(assets, 'vuetify.css'), 'utf8') : await (await fetch('https://cdn.jsdelivr.net/npm/vuetify@3.6.6/dist/vuetify.min.css', { signal: AbortSignal.timeout(30000) })).text();
    await page.exposeFunction('syntheticRequest', async ({ url }) => {
      calls.push(url); await new Promise(resolve => setTimeout(resolve, 20));
      if (url.endsWith('.css')) return { status: 200, responseText: url.includes('vuetify') ? css : '' };
      if (url.includes('backclazzdata')) return { status: 200, responseText: JSON.stringify({ channelList: [1,2,3].map(id => ({ content: { course: { data: [{ id: String(id), name: '合成课程' + id }] }, clazz: { data: [{ id: String(id + 10) }] } } })) }) };
      if (url.includes('activelist')) {
        const id = new URL(url).searchParams.get('courseId');
        return { status: 200, responseText: id === failed ? '{invalid' : JSON.stringify({ data: { activeList: [{ id: id + '01', type: 42, status: 1, nameOne: '第' + round + '轮课程' + id, startTime: Date.now() - 1000, endTime: Date.now() + 3600000 }] } }) };
      }
      return { status: 200, responseText: JSON.stringify({ data: [] }) };
    });
    const nativeCalls = [];
    await page.route('https://**.chaoxing.com/**', route => {
      nativeCalls.push(route.request().url());
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><div class="user-name">合成用户</div><ul class="nav"></ul>' });
    });
    await page.goto('https://mooc1-api.chaoxing.com/work/stu-work#chaoxing-dashboard');
    await page.evaluate(() => {
      localStorage.setItem('chaoxing_progress_enabled', 'false');
      localStorage.setItem('chaoxing_list_settings_v1', JSON.stringify({ shortTermCacheEnabled: true, settingsHintSeen: true, courseIgnoreHintSeen: true, deadlineReminderEnabled: false }));
      window.GM_addStyle = css => { const style = document.createElement('style'); style.textContent = css; document.head.append(style); };
      window.GM_xmlhttpRequest = options => { syntheticRequest({ url: options.url }).then(response => options.onload(response), error => options.onerror(error)); return { abort() {} }; };
    });
    for (const [file, url] of [['vue.js','https://cdn.jsdelivr.net/npm/vue@3.4.27/dist/vue.global.prod.js'], ['vuetify.js','https://cdn.jsdelivr.net/npm/vuetify@3.6.6/dist/vuetify.min.js']]) {
      if (fs.existsSync(path.join(assets, file))) await page.addScriptTag({ content: fs.readFileSync(path.join(assets, file), 'utf8') });
      else await page.addScriptTag({ url });
    }
    await page.addScriptTag({ content: source });
    await page.waitForFunction(() => window.cxDashboard && !cxDashboard.loading.value.activities && cxDashboard.activitiesItems.value.length === 3);
    await page.waitForFunction(() => !cxDashboard.loading.value.exam && !cxDashboard.loading.value.homework && !cxDashboard.loading.value.todo);
    assert.equal(calls.filter(url => url.includes('backclazzdata')).length, 1);
    assert.equal(nativeCalls.filter(url => url.includes('/exam/phone/examcode')).length, 1);
    const beforeCache = await page.evaluate(() => localStorage.getItem('chaoxing_list_dashboard_cache_v1:account:101'));
    assert.ok(beforeCache.includes('第1轮课程2'));
    round = 2; failed = '2';
    await page.evaluate(() => cxDashboard.retryActivitiesData());
    await page.waitForFunction(() => !cxDashboard.loading.value.activities && cxDashboard.activitiesLoadIssues.value.length === 1);
    assert.deepEqual(await page.evaluate(() => cxDashboard.activitiesItems.value.map(item => item.title).sort()), ['第1轮课程2','第2轮课程1','第2轮课程3']);
    assert.equal(await page.evaluate(() => localStorage.getItem('chaoxing_list_dashboard_cache_v1:account:101')), beforeCache);
    await page.evaluate(() => cxDashboard.currentView.value = 'dashboard');
    await page.getByText(/读取不完整/).first().waitFor({ state: 'visible' });
    console.log('PASS: real Vue dashboard startup, shared exam reads, partial refresh preserves failed course and persistent good snapshot, visible incomplete warning');
    failed = ''; round = 3;
    await page.getByRole('button', { name: '重试读取', exact: true }).first().click();
    await page.waitForFunction(() => !cxDashboard.loading.value.activities && cxDashboard.activitiesItems.value.every(item => item.title.startsWith('第3轮')));
    assert.equal(await page.evaluate(() => cxDashboard.activitiesLoadIssues.value.length), 0);
    const countBeforeHover = calls.filter(url => url.includes('activelist')).length;
    await page.evaluate(() => cxDashboard.fetchCourseActivitiesOnHover({ courseId: '1', clazzId: '11' }));
    assert.equal(calls.filter(url => url.includes('activelist')).length, countBeforeHover);
    for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport); await page.waitForTimeout(150);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
      await page.screenshot({ path: path.join(os.tmpdir(), 'chaoxing-beta-' + viewport.width + '.png'), fullPage: true });
    }
    await page.evaluate(() => { document.cookie = '_uid=202;path=/;domain=.chaoxing.com'; cxDashboard.retryActivitiesData(); });
    await page.waitForFunction(() => !cxDashboard.loading.value.activities && cxDashboard.activitiesLoadFailed.value);
    assert.equal(await page.evaluate(() => localStorage.getItem('chaoxing_list_dashboard_cache_v1:account:202')), null);
    await page.evaluate(() => { cxDashboard.settings.value.deadlineReminderEnabled = true; cxDashboard.evaluateDeadlineReminders(); });
    assert.equal(await page.evaluate(() => cxDashboard.showDeadlineReminderDialog.value), false, 'old account must not create new task reminders');
    assert.deepEqual(errors, []);
    console.log('PASS: actual retry button bypasses cooldown, successful refresh clears warning, hover shares recent results, desktop/mobile layout and changed-account cache guard');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
