const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync(require('node:path').join(__dirname, '../chaoxing-list.user.js'), 'utf8');
function fixture(account = '101') {
  let currentAccount = account, now = Date.now(), isTaskEngineInvalid = false;
  const storage = new Map(), calls = [];
  const vue = new Proxy({}, { get: (_, name) => name === 'defineComponent' ? value => value : name === 'withScopeId' ? () => value => value : () => ({}) });
  const context = {
    Date: class extends Date { static now() { return now; } },
    Promise, Map, Set, WeakMap, URL, URLSearchParams, setTimeout, clearTimeout,
    console: { log() {}, warn() {}, error() {} }, Vue: vue, Vuetify: {},
    document: { get cookie() { return currentAccount ? '_uid=' + currentAccount : ''; } },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    fetch: async url => { calls.push(url); return { ok: true, status: 200, url, text: async () => '<html>合成任务</html>' }; },
    GM_xmlhttpRequest(options) { calls.push(options.url); setTimeout(() => options.onload({ status: 200, responseText: JSON.stringify(options.url.includes('active/getData') && isTaskEngineInvalid ? { success: false } : options.url.includes('backclazzdata') ? { channelList: [{ content: { course: { data: [{ id: '1', name: '合成课程' }] }, clazz: { data: [{ id: '2' }] } } }] } : { data: [] }) }), 0); }
  };
  context.window = context;
  const exposed = source.replace('  const urlDetect = urlDetection();', '  window.testApi = { createReadCoordinator, getDashboardCache, cleanupDashboardCache, saveDashboardCache, getIgnoredItems, saveIgnoredItems, getDeadlineReminderState, saveDeadlineReminderState, fetchCourseList, fetchCourseActivities, courseListReads, courseActivityReads, fetchTaskPage, mergeCourseActivitySnapshot, getCourseActivityIssues, recordCourseActivityIssue }; return;\n  const urlDetect = urlDetection();');
  vm.runInNewContext(exposed, context);
  return { api: context.testApi, storage, calls, account: value => currentAccount = value, advance: milliseconds => now += milliseconds, invalidTaskEngine: value => isTaskEngineInvalid = value };
}
(async () => {
  const a = fixture();
  a.storage.set('chaoxing_list_dashboard_cache_v1', JSON.stringify({ old: { savedAt: Date.now(), data: ['legacy'] } }));
  assert.deepEqual(Object.keys(a.api.getDashboardCache()), [], 'unowned legacy cache must not be assigned to the current account');
  a.api.saveDashboardCache('activities-v2', ['synthetic-A']);
  assert.equal(a.api.getDashboardCache()['activities-v2'].data[0], 'synthetic-A');
  a.api.saveIgnoredItems({ one: true }); a.api.saveDeadlineReminderState({ tasks: { one: {} } });
  assert.ok(a.storage.has('chaoxing_ignored_items:account:101'));
  a.account('202'); assert.deepEqual(Object.keys(a.api.getDashboardCache()), []);
  a.api.saveDashboardCache('activities-v2', ['must-not-save']);
  assert.equal(a.storage.has('chaoxing_list_dashboard_cache_v1:account:202'), false);
  a.account('101'); assert.equal(a.api.getDashboardCache()['activities-v2'].data[0], 'synthetic-A');
  a.advance(301000); assert.deepEqual(Object.keys(a.api.cleanupDashboardCache()), []);
  for (const invalid of ['null', '[]', '{broken']) { a.storage.set('chaoxing_list_dashboard_cache_v1:account:101', invalid); assert.deepEqual(Object.keys(a.api.cleanupDashboardCache()), []); }
  const unknown = fixture(''); unknown.api.saveDashboardCache('x', [1]); assert.equal(unknown.storage.size, 0);
  console.log('PASS: account-isolated cache/ignore/reminders, legacy preservation, unknown account, corruption, TTL and switched-account write rejection');

  const f = fixture(), reads = f.api.createReadCoordinator({ maxConcurrent: 2, minInterval: 0 });
  let executions = 0, finish;
  const reader = () => { executions++; return new Promise(resolve => finish = resolve); };
  const first = reads.read('same', reader), second = reads.read('same', reader);
  assert.equal(first, second); await new Promise(resolve => setTimeout(resolve, 5)); finish([1]); await first;
  await reads.read('same', reader); assert.equal(executions, 1);
  f.advance(15001); const third = reads.read('same', reader); await new Promise(resolve => setTimeout(resolve, 5)); finish([2]); await third; assert.equal(executions, 2);
  reads.clear(); await reads.read('same', async () => ++executions); assert.equal(executions, 3);
  let failures = 0; for (let i = 0; i < 2; i++) await assert.rejects(reads.read('failure', async () => { failures++; throw Error('synthetic'); })); assert.equal(failures, 2);
  let partial = 0; for (let i = 0; i < 2; i++) await reads.read('partial', async () => ++partial, { isCacheable: () => false }); assert.equal(partial, 2);
  let active = 0, maximum = 0;
  await Promise.all(Array.from({ length: 12 }, (_, i) => reads.read('bounded-' + i, async () => { active++; maximum = Math.max(maximum, active); await new Promise(resolve => setTimeout(resolve, 3)); active--; return i; })));
  assert.equal(maximum, 2);
  const starts = [], spaced = f.api.createReadCoordinator({ maxConcurrent: 2, minInterval: 25 });
  const started = Date.now(); await Promise.all([0,1,2].map(i => spaced.read(i, async () => { starts.push(Date.now()); return i; })));
  assert.ok(starts[1] - started >= 15 && starts[2] - started >= 40);
  console.log('PASS: shared in-flight promise, 15s cooldown/expiry/clear, bounded concurrency, start spacing, failures and incomplete reads remain retryable');

  const late = fixture(); let resolveLate;
  const request = late.api.createReadCoordinator({ maxConcurrent: 1, minInterval: 0 }).read('late', () => new Promise(resolve => resolveLate = resolve));
  const rejected = assert.rejects(request, /账号已变化/); await new Promise(resolve => setTimeout(resolve, 5)); late.account('202'); resolveLate('old account'); await rejected;
  await assert.rejects(late.api.fetchTaskPage('https://example.test/old'), /账号已变化/); assert.equal(late.calls.length, 0);
  console.log('PASS: late and queued account changes reject results before cache/UI consumers');

  const io = fixture();
  const lists = await Promise.all([io.api.fetchCourseList(), io.api.fetchCourseList(), io.api.fetchCourseList()]);
  assert.equal(io.calls.length, 1); assert.equal(lists[0][0].courseId, '1');
  io.api.courseListReads.clear(); await io.api.fetchCourseList(); assert.equal(io.calls.length, 2);
  await Promise.all([io.api.fetchTaskPage('https://example.test/exam'), io.api.fetchTaskPage('https://example.test/exam')]); assert.equal(io.calls.filter(url => url.includes('/exam')).length, 1);
  io.calls.length = 0; await Promise.all([io.api.fetchCourseActivities(lists[0][0]), io.api.fetchCourseActivities(lists[0][0])]);
  assert.equal(io.calls.length, 2, 'one activity endpoint and one task engine endpoint per shared course read');
  io.api.courseActivityReads.clear(); io.invalidTaskEngine(true); io.calls.length = 0;
  await io.api.fetchCourseActivities(lists[0][0]); assert.ok(io.api.getCourseActivityIssues(lists[0]).length > 0);
  await io.api.fetchCourseActivities(lists[0][0]); assert.equal(io.calls.length, 4, 'incomplete task-engine results must not enter cooldown cache');
  console.log('PASS: actual course-list/exam/course reads coalesce; task-engine failures stay visible and retryable');

  const courses = [{ courseId: '1', clazzId: 'a' }, { courseId: '2', clazzId: 'b' }, { courseId: '3', clazzId: 'c' }];
  const previous = courses.map((course, i) => ({ ...course, title: 'old-' + i }));
  const incoming = [{ ...courses[0], title: 'updated' }, { ...courses[1], title: 'partial' }];
  const merged = io.api.mergeCourseActivitySnapshot(previous, incoming, courses, [{ courseKey: '2__b', sources: ['任务引擎'] }]);
  assert.deepEqual(Array.from(merged, item => item.title), ['old-1', 'updated']);
  const missing = io.api.mergeCourseActivitySnapshot(previous, incoming, courses.slice(0,2), [{ sources: ['课程列表'] }]); assert.ok(missing.some(item => item.title === 'old-2'));
  const firstPartial = io.api.mergeCourseActivitySnapshot([], incoming, courses, [{ courseKey: '2__b', sources: ['课堂活动'] }]); assert.equal(firstPartial.length, 2);
  console.log('PASS: complete courses update, failed courses retain prior data, successful empty courses clear, missing-course warnings preserve unknown data, first partial data remains visible');
})().catch(error => { console.error(error); process.exitCode = 1; });
