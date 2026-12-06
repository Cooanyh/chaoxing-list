import { COURSE_IGNORE_PREFIX } from './constants.js';
import { courseListDiagnostics, fetchCourseList } from './courses.js';
import { gmFetchWithRetry, isRateLimitOrCaptchaResponse } from './network.js';
import {
  extractTaskEngineDetailTimes,
  getArrayByPaths,
  normalizeTaskEnginePlanType,
  normalizeTaskType,
  parseTaskEngineDate
} from './parsers.js';
import { delay, getCourseIgnoreKey, isCourseIgnored } from './storage.js';

const courseActivityIssues = new Map();
const taskEngineDetailCache = new Map();
const queriedActivityCourseKeys = new Set();

const TASK_ENGINE_DEADLINE_TYPES = new Set([
  '作业',
  '考试',
  '测验',
  '随堂练习',
  '分组任务',
  '分组讨论',
  '签到',
  '问卷',
  '抢答',
  '投票',
  '直播',
  'AI实践'
]);

const TASK_ENGINE_DETAIL_HOSTS = new Set([
  'mooc1.chaoxing.com',
  'mooc2-ans.chaoxing.com',
  'mobilelearn.chaoxing.com',
  'i.chaoxing.com',
  'task.chaoxing.com'
]);

export const getCourseActivityKey = (course) =>
  `${course?.courseId || ''}__${course?.clazzId || course?.classId || ''}`;

export const clearCourseActivityIssues = () => courseActivityIssues.clear();

export const recordCourseActivityIssue = (course, source) => {
  const key = getCourseActivityKey(course);
  const sources = courseActivityIssues.get(key) || new Set();
  sources.add(source);
  courseActivityIssues.set(key, sources);
};

export const getCourseActivityIssues = (courses, diagnosticsSource = courses) => {
  const courseListResult = Array.isArray(diagnosticsSource)
    ? courseListDiagnostics.get(diagnosticsSource) ||
      (Array.isArray(courses) ? courseListDiagnostics.get(courses) : null)
    : Array.isArray(courses)
      ? courseListDiagnostics.get(courses)
      : null;

  const issues = (courses || []).flatMap((course) => {
    const sources = [...(courseActivityIssues.get(getCourseActivityKey(course)) || [])];
    return sources.length ? [{ courseName: course.courseName, sources }] : [];
  });
  for (let i = 0; i < (courseListResult?.skippedCourseCount || 0); i += 1) {
    issues.push({ courseName: '未识别课程', sources: ['课程列表'] });
  }
  if (courseListResult?.wasEmpty) {
    issues.push({ courseName: '课程列表', sources: ['课程列表'] });
  }
  return issues;
};

export const formatCourseActivityIssues = (issues) => {
  if (!issues?.length) return '';
  if (issues.some((issue) => issue.sources?.includes('课程列表'))) {
    const affectedCourses = issues.filter((issue) => !issue.sources?.includes('课程列表')).length;
    const detail = affectedCourses ? `另有 ${affectedCourses} 门课程读取失败。` : '';
    return `课程列表为空或部分课程未能识别，待办任务可能遗漏。${detail}请刷新重试。`;
  }
  const sources = [...new Set(issues.flatMap((issue) => issue.sources || []))].join('、');
  return `读取不完整：${issues.length} 门课程的${sources || '课程任务'}接口或数据格式异常，列表可能遗漏。请刷新重试。`;
};

const getTaskEngineLink = (taskId, course) =>
  taskId
    ? `https://task.chaoxing.com/api/v1/middlePageApi/jumpStudyPlanList?taskId=${encodeURIComponent(
        taskId
      )}&moocClassId=${encodeURIComponent(course.clazzId)}`
    : '';

const normalizeTaskEngineStudyUrl = (url, domainName = '') => {
  if (!url) return '';
  try {
    const base = /^https?:\/\//i.test(domainName) ? domainName : 'https://task.chaoxing.com/';
    const resolved = new URL(url, base);
    return /^https?:$/.test(resolved.protocol) ? resolved.href : '';
  } catch {
    return '';
  }
};

const isTaskEngineCompletedStudyUrl = (url) => {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (!/(^|\.)chaoxing\.com$/i.test(parsed.hostname)) return false;
    return /\/exam\/test\/look\/?$/i.test(parsed.pathname);
  } catch {
    return false;
  }
};

const isTaskEnginePlanFinished = (plan) =>
  plan.isFinish === true ||
  Number(plan.isFinish) === 1 ||
  Number(plan.planUser?.finish) === 1 ||
  Number(plan.score?.completed) === 1;

const extractTaskEngineUserId = (response) => {
  const html = `${response?.responseText || ''}`;
  const htmlMatch = html.match(/(?:const|let|var)\s+eTaskUserId\s*=\s*["']([^"']+)["']/);
  if (htmlMatch) return htmlMatch[1];
  try {
    return new URL(response?.finalUrl || '').searchParams.get('encryTaskUserId') || '';
  } catch {
    return '';
  }
};

const extractClassroomActivityList = (payload) => {
  const list = getArrayByPaths(payload, [
    ['data', 'activeList'],
    ['data', 'list'],
    ['data', 'data'],
    ['activeList'],
    ['data'],
    []
  ]);
  if (list) {
    const items = list.filter((item) => item && typeof item === 'object' && !Array.isArray(item));
    return { items, invalidCount: list.length - items.length };
  }
  throw new Error('课堂活动响应格式无法识别');
};

const extractTaskEngineItems = (payload) => {
  if (payload?.success === false || payload?.result === false) {
    throw new Error('任务引擎接口返回失败');
  }
  const list = getArrayByPaths(payload, [
    ['data'],
    ['data', 'data'],
    ['data', 'list'],
    ['data', 'taskList'],
    ['data', 'taskListList'],
    ['data', 'tasks'],
    ['data', 'activeList'],
    ['data', 'records'],
    ['list'],
    ['taskList'],
    ['taskListList'],
    ['tasks'],
    ['activeList'],
    ['records'],
    []
  ]);
  if (list) {
    const items = list.filter((item) => item && typeof item === 'object' && !Array.isArray(item));
    return { items, invalidCount: list.length - items.length };
  }
  throw new Error('任务引擎响应格式无法识别');
};

const normalizeTaskEngineSummaryItem = (item, course) => {
  const planCount = Number(item.planCount) || 0;
  const planFinishCount = Number(item.planFinishCount) || 0;
  const studyProgress = Number(item.taskStudyProgress) || 0;
  const qualifyStatus = `${item.userTaskQualifyStatus || ''}`;
  const isFinished =
    qualifyStatus === '已达标' ||
    qualifyStatus === '已完成' ||
    studyProgress >= 1 ||
    (planCount > 0 && planFinishCount >= planCount);
  const taskId = item.id ? String(item.id) : '';

  return {
    activeId: taskId ? `task-engine-${taskId}` : `task-engine-${course.courseId}-${item.name || ''}`,
    taskId,
    title: item.name || '未命名任务引擎任务',
    type: '任务引擎',
    status: isFinished ? '已结束' : '进行中',
    time: item.lastStudyDateStr || item.createDate || '',
    endTime: '',
    courseName: course.courseName,
    course: course.courseName,
    courseId: course.courseId,
    clazzId: course.clazzId,
    cpi: course.cpi,
    finished: isFinished,
    ongoing: !isFinished,
    activeType: 'task-engine',
    taskEngine: true,
    taskEnginePlan: false,
    source: 'task_engine',
    taskLink: getTaskEngineLink(taskId, course),
    progressText: planCount > 0 ? `${planFinishCount}/${planCount}` : '',
    isActivity: true
  };
};

const resolveTaskEnginePlanDetails = async (plan, taskUserId, apiHeaders, fallbackLink, reportIssue = () => {}) => {
  const planFallbackLink = normalizeTaskEngineStudyUrl(plan.hyperLink || plan.url) || fallbackLink;
  if (!plan.encryptPlanId) {
    return {
      taskLink: planFallbackLink,
      startTime: '',
      endTime: '',
      finished: isTaskEngineCompletedStudyUrl(planFallbackLink)
    };
  }
  const cacheKey = `${taskUserId}:${plan.encryptPlanId}`;
  if (taskEngineDetailCache.has(cacheKey)) return taskEngineDetailCache.get(cacheKey);

  const pending = (async () => {
    const result = {
      taskLink: planFallbackLink,
      startTime: '',
      endTime: '',
      finished: isTaskEngineCompletedStudyUrl(planFallbackLink)
    };
    try {
      const studyUrl = `https://task.chaoxing.com/userStudyPlan/getToStudyUrl?encryptPlanId=${encodeURIComponent(
        plan.encryptPlanId
      )}&encryTaskUserId=${encodeURIComponent(taskUserId)}&studyJumpType=0&isInterface=false`;
      const studyResponse = await gmFetchWithRetry(studyUrl, { method: 'POST', headers: apiHeaders });
      const studyPayload = JSON.parse(studyResponse.responseText);
      if (!studyPayload?.result) throw new Error(studyPayload?.message || '直达链接接口返回失败');
      const directUrl = normalizeTaskEngineStudyUrl(studyPayload.data?.url, studyPayload.data?.domainName);
      if (!directUrl) return result;
      result.taskLink = directUrl;
      result.finished = result.finished || isTaskEngineCompletedStudyUrl(directUrl);

      const type = normalizeTaskEnginePlanType(plan);
      if (
        plan.endDateStr ||
        isTaskEnginePlanFinished(plan) ||
        result.finished ||
        !TASK_ENGINE_DEADLINE_TYPES.has(type)
      ) {
        return result;
      }
      const host = new URL(directUrl).hostname;
      if (!TASK_ENGINE_DETAIL_HOSTS.has(host)) return result;

      try {
        const detailResponse = await gmFetchWithRetry(directUrl, {
          headers: { Referer: 'https://task.chaoxing.com/' },
          timeout: 12000
        });
        result.taskLink = normalizeTaskEngineStudyUrl(detailResponse.finalUrl) || directUrl;
        result.finished = result.finished || isTaskEngineCompletedStudyUrl(result.taskLink);
        Object.assign(result, extractTaskEngineDetailTimes(detailResponse.responseText));
      } catch {
        reportIssue('任务引擎计划详情');
      }
    } catch {
      reportIssue('任务引擎计划详情');
    }
    return result;
  })();
  taskEngineDetailCache.set(cacheKey, pending);
  return pending;
};

const normalizeTaskEnginePlan = (plan, task, course, details = {}) => {
  const taskId = task.id ? String(task.id) : '';
  const planId = plan.planId ? String(plan.planId) : '';
  const type = normalizeTaskEnginePlanType(plan);
  const isFinished =
    isTaskEnginePlanFinished(plan) ||
    details.finished === true ||
    isTaskEngineCompletedStudyUrl(details.taskLink);
  const startTime = plan.startDateStr || details.startTime || '';
  const endTime = plan.endDateStr || details.endTime || '';
  const isExpired =
    !isFinished && Number.isFinite(parseTaskEngineDate(endTime)) && parseTaskEngineDate(endTime) < Date.now();
  const isLocked = !isFinished && !isExpired && plan.planAllowStudy === false;
  const status = isFinished ? '已完成' : isExpired ? '已过期' : isLocked ? '未开始' : '进行中';
  const taskLink = details.taskLink || getTaskEngineLink(taskId, course);

  return {
    activeId: `task-engine-${taskId}-plan-${planId || plan.name || ''}`,
    taskId,
    planId,
    title: plan.name || task.name || '未命名任务',
    type,
    planType: plan.planType,
    planTypeName: plan.planTypeName || '',
    parentTaskTitle: task.name || '',
    status,
    time: endTime || startTime,
    startTime,
    endTime,
    leftTime: endTime,
    timeLeft: endTime,
    courseName: course.courseName,
    course: course.courseName,
    courseId: course.courseId,
    clazzId: course.clazzId,
    classId: course.clazzId,
    cpi: course.cpi,
    finished: isFinished,
    expired: isExpired,
    ongoing: !isFinished && !isExpired && !isLocked,
    uncommitted: type === '作业' ? !isFinished && !isExpired : undefined,
    activeType: 'task-engine-plan',
    taskEngine: true,
    taskEnginePlan: true,
    source: 'task_engine',
    taskLink,
    isActivity: true
  };
};

const dedupeTaskEnginePlans = (plans) => {
  const seen = new Set();
  return plans.filter((plan) => {
    const identity = plan.encryptPlanId || plan.planId || plan.id || plan.externalDataId;
    if (identity == null || identity === '') return true;
    const key = String(identity);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const extractTaskEngineStandardPlans = (payload) => {
  const entries = payload?.data?.userTaskQualifyDTO?.planUserBOList;
  if (!Array.isArray(entries)) throw new Error('任务引擎备用子任务列表格式无法识别');

  let invalidCount = 0;
  const plans = [];
  for (const entry of entries) {
    if (!entry?.plan || typeof entry.plan !== 'object' || Array.isArray(entry.plan)) {
      invalidCount += 1;
      continue;
    }
    plans.push({
      ...entry.plan,
      isFinish: entry.plan.isFinish ?? entry.finish,
      planUser: {
        ...(entry.plan.planUser || {}),
        finish: entry.plan.planUser?.finish ?? entry.finish
      }
    });
  }
  return { plans, invalidCount };
};

const fetchTaskEngineStandardPlans = async (taskUserId, apiHeaders) => {
  const url = `https://task.chaoxing.com/userStudyPlan/getUserStandard?encryTaskUserId=${encodeURIComponent(taskUserId)}`;
  const response = await gmFetchWithRetry(url, { headers: apiHeaders });
  return extractTaskEngineStandardPlans(JSON.parse(response.responseText));
};

const fetchTaskEnginePlans = async (task, course, reportIssue = () => {}) => {
  const fallback = normalizeTaskEngineSummaryItem(task, course);
  if (!fallback.taskLink) return [fallback];

  try {
    let landingResponse;
    try {
      landingResponse = await gmFetchWithRetry(fallback.taskLink, {
        headers: { Referer: 'https://mobilelearn.chaoxing.com/' }
      });
    } catch {
      landingResponse = null;
    }
    let taskUserId = extractTaskEngineUserId(landingResponse);
    if (!taskUserId) {
      const subPageUrl = `https://task.chaoxing.com/userStudyPlan/studyPlanSubPage?taskId=${encodeURIComponent(
        fallback.taskId
      )}&encryJumpGroupId=null`;
      landingResponse = await gmFetchWithRetry(subPageUrl, { headers: { Referer: fallback.taskLink } });
      taskUserId = extractTaskEngineUserId(landingResponse);
    }
    if (!taskUserId) throw new Error('未找到任务用户标识');

    const apiHeaders = {
      'X-Requested-With': 'XMLHttpRequest',
      Referer: landingResponse.finalUrl || fallback.taskLink
    };
    let groupedPlans = [];
    let groupedReadHadIssue = false;
    let groupedReadComplete = false;
    const expectedPlanCount = Number(task.planCount) || 0;
    try {
      const groupUrl = `https://task.chaoxing.com/userStudyPlan/getGroupData?encryTaskUserId=${encodeURIComponent(
        taskUserId
      )}`;
      const groupResponse = await gmFetchWithRetry(groupUrl, { method: 'POST', headers: apiHeaders });
      const groups = JSON.parse(groupResponse.responseText).data;
      if (!Array.isArray(groups)) throw new Error('任务分组列表格式异常');

      const readableGroups = groups.filter((group) => group?.encryptGroupId);
      if (readableGroups.length !== groups.length) groupedReadHadIssue = true;
      const planResults = await Promise.allSettled(
        readableGroups.map((group) => {
          const planUrl = `https://task.chaoxing.com/userStudyPlan/getPlanDataByGroupId?encryTaskUserId=${encodeURIComponent(
            taskUserId
          )}&encryGroupId=${encodeURIComponent(group.encryptGroupId)}`;
          return gmFetchWithRetry(planUrl, { method: 'POST', headers: apiHeaders });
        })
      );
      for (const result of planResults) {
        if (result.status !== 'fulfilled') {
          groupedReadHadIssue = true;
          continue;
        }
        try {
          const data = JSON.parse(result.value.responseText).data;
          if (!Array.isArray(data)) {
            groupedReadHadIssue = true;
            continue;
          }
          const validPlans = data.filter((plan) => plan && typeof plan === 'object' && !Array.isArray(plan));
          if (validPlans.length !== data.length) groupedReadHadIssue = true;
          groupedPlans.push(...validPlans);
        } catch {
          groupedReadHadIssue = true;
        }
      }
      groupedPlans = dedupeTaskEnginePlans(groupedPlans);
      if (expectedPlanCount > 0 && groupedPlans.length < expectedPlanCount) groupedReadHadIssue = true;
      groupedReadComplete = !groupedReadHadIssue && groupedPlans.length > 0;
    } catch {
      groupedReadHadIssue = true;
    }

    let plans = groupedPlans;
    let standardReadSucceeded = false;
    let standardReadHadIssue = false;
    if (!groupedReadComplete) {
      try {
        const standardResult = await fetchTaskEngineStandardPlans(taskUserId, apiHeaders);
        standardReadSucceeded = true;
        const standardPlans = dedupeTaskEnginePlans(standardResult.plans);
        standardReadHadIssue =
          standardResult.invalidCount > 0 || (expectedPlanCount > 0 && standardPlans.length < expectedPlanCount);
        if (standardPlans.length > 0) plans = standardPlans;
      } catch {}
    }

    if (standardReadHadIssue || (groupedReadHadIssue && (!standardReadSucceeded || plans === groupedPlans))) {
      reportIssue('任务引擎分组明细');
    }
    if (!plans.length) {
      if (!standardReadSucceeded || expectedPlanCount > 0 || groupedReadHadIssue) reportIssue('任务引擎明细');
      return [fallback];
    }

    const normalizedPlans = [];
    for (const plan of plans) {
      const details = await resolveTaskEnginePlanDetails(plan, taskUserId, apiHeaders, fallback.taskLink, reportIssue);
      normalizedPlans.push(normalizeTaskEnginePlan(plan, task, course, details));
    }
    return normalizedPlans;
  } catch {
    reportIssue('任务引擎明细');
    return [fallback];
  }
};

export const fetchCourseClassroomActivities = async (course) => {
  const issueKey = getCourseActivityKey(course);
  if (!courseActivityIssues.has(issueKey)) courseActivityIssues.set(issueKey, new Set());
  const reportIssue = (source) => recordCourseActivityIssue(course, source);
  try {
    const timestamp = Date.now();
    const activityUrl = `https://mobilelearn.chaoxing.com/v2/apis/active/student/activelist?fid=0&courseId=${course.courseId}&classId=${course.clazzId}&showNotStartedActive=0&_=${timestamp}`;
    const res = await gmFetchWithRetry(activityUrl);
    if (isRateLimitOrCaptchaResponse(res?.status, res?.responseText)) {
      reportIssue('课堂活动限流');
      return { items: [], rateLimited: true };
    }
    const data = JSON.parse(res.responseText);
    const parsedActivityList = extractClassroomActivityList(data);
    if (parsedActivityList.invalidCount > 0) reportIssue('课堂活动数据');
    const items = parsedActivityList.items.map((item) => {
      const isOngoing = item.status === 1;
      const isEnded = item.status === 2;
      return {
        activeId: item.id || item.activeId || '',
        title: item.nameOne || item.name || item.title || '未知任务',
        type: normalizeTaskType(item),
        status: isOngoing ? '进行中' : isEnded ? '已结束' : '未开始',
        time: item.startTime ? new Date(item.startTime).toLocaleString() : '',
        endTime: item.endTime ? new Date(item.endTime).toLocaleString() : '',
        endTimeTimestamp: item.endTime ?? '',
        courseName: course.courseName,
        course: course.courseName,
        courseId: course.courseId,
        clazzId: course.clazzId,
        cpi: course.cpi,
        finished: isEnded,
        ongoing: isOngoing,
        activeType: item.activeType || item.type,
        url: item.url || item.sourceUrl || '',
        isActivity: true
      };
    });
    return { items, rateLimited: false };
  } catch (error) {
    if (isRateLimitOrCaptchaResponse(error?.status, error?.responseText || error?.message)) {
      reportIssue('课堂活动限流');
      return { items: [], rateLimited: true };
    }
    reportIssue('课堂活动');
    return { items: [], rateLimited: false };
  }
};

export const fetchCourseTaskEngineActivities = async (course) => {
  const issueKey = getCourseActivityKey(course);
  if (!courseActivityIssues.has(issueKey)) courseActivityIssues.set(issueKey, new Set());
  const reportIssue = (source) => recordCourseActivityIssue(course, source);
  try {
    const taskEngineUrl = `https://mobilelearn.chaoxing.com/v2/apis/active/getData?DB_STRATEGY=DEFAULT&courseId=${course.courseId}&classId=${course.clazzId}`;
    const res = await gmFetchWithRetry(taskEngineUrl);
    if (isRateLimitOrCaptchaResponse(res?.status, res?.responseText)) {
      reportIssue('任务引擎限流');
      return { items: [], rateLimited: true };
    }
    const taskEngineData = JSON.parse(res.responseText);
    const parsedTaskEngineList = extractTaskEngineItems(taskEngineData);
    if (parsedTaskEngineList.invalidCount > 0) reportIssue('任务引擎数据');
    const items = [];
    for (const item of parsedTaskEngineList.items) {
      items.push(...(await fetchTaskEnginePlans(item, course, reportIssue)));
    }
    return { items, rateLimited: false };
  } catch (error) {
    if (isRateLimitOrCaptchaResponse(error?.status, error?.responseText || error?.message)) {
      reportIssue('任务引擎限流');
      return { items: [], rateLimited: true };
    }
    reportIssue('任务引擎');
    return { items: [], rateLimited: false };
  }
};

export const getActivityMergeKey = (item) => {
  if (!item) return '';
  if (item.activeId) return `active:${item.activeId}`;
  const courseKey = item.courseId || '';
  const classKey = item.clazzId || item.classId || '';
  if (item.planId) return `plan:${courseKey}|${classKey}|${item.taskId || ''}|${item.planId}`;
  return `fallback:${courseKey}|${classKey}|${item.type || ''}|${item.title || ''}|${item.startTime || ''}|${item.endTime || ''}`;
};

export const mergePreservingPreviousActivities = (freshList, prevList) => {
  const merged = [];
  const seenKeys = new Set();
  for (const item of Array.isArray(freshList) ? freshList : []) {
    const key = getActivityMergeKey(item);
    if (key && seenKeys.has(key)) continue;
    if (key) seenKeys.add(key);
    merged.push(item);
  }
  for (const item of Array.isArray(prevList) ? prevList : []) {
    const key = getActivityMergeKey(item);
    if (key && seenKeys.has(key)) continue;
    if (key) seenKeys.add(key);
    merged.push(item);
  }
  return merged;
};

// 两阶段并发限速抓取 + 429/验证码熔断
export const loadActivitiesData = async ({
  previousActivities = [],
  hadExistingActivities = false,
  onPhase1Ready
} = {}) => {
  clearCourseActivityIssues();
  const allCourses = await fetchCourseList();
  const targetCourses = allCourses.filter((course) => !isCourseIgnored(course));

  const classroomActivities = [];
  let consecutiveRateLimits = 0;
  let currentDelayMs = 180;
  let rateLimitAborted = false;

  // 阶段一：快速拉取课堂活动
  for (let i = 0; i < targetCourses.length; i += 2) {
    const batch = targetCourses.slice(i, i + 2).filter((course) => !isCourseIgnored(course));
    if (batch.length === 0) continue;
    if (i > 0) await delay(currentDelayMs + Math.floor(Math.random() * 60));
    const results = await Promise.all(batch.map((course) => fetchCourseClassroomActivities(course)));
    let batchHitLimit = false;
    for (const r of results) {
      classroomActivities.push(...(r.items || []));
      if (r.rateLimited) batchHitLimit = true;
    }
    batch.forEach((c) => queriedActivityCourseKeys.add(getCourseActivityKey(c)));
    if (batchHitLimit) {
      consecutiveRateLimits += 1;
      currentDelayMs = 1200;
      if (consecutiveRateLimits >= 2) {
        rateLimitAborted = true;
        break;
      }
    } else {
      consecutiveRateLimits = 0;
    }
  }

  if (!hadExistingActivities && typeof onPhase1Ready === 'function') {
    onPhase1Ready([...classroomActivities]);
  }

  // 阶段二：任务引擎明细
  const taskEngineActivities = [];
  if (!rateLimitAborted) {
    currentDelayMs = 280;
    consecutiveRateLimits = 0;
    for (let i = 0; i < targetCourses.length; i += 2) {
      const batch = targetCourses.slice(i, i + 2).filter((course) => !isCourseIgnored(course));
      if (batch.length === 0) continue;
      if (i > 0) await delay(currentDelayMs + Math.floor(Math.random() * 80));
      const results = await Promise.all(batch.map((course) => fetchCourseTaskEngineActivities(course)));
      let batchHitLimit = false;
      for (const r of results) {
        taskEngineActivities.push(...(r.items || []));
        if (r.rateLimited) batchHitLimit = true;
      }
      if (batchHitLimit) {
        consecutiveRateLimits += 1;
        currentDelayMs = 1200;
        if (consecutiveRateLimits >= 2) {
          rateLimitAborted = true;
          break;
        }
      } else {
        consecutiveRateLimits = 0;
      }
    }
  }

  const mergedActivities = [...classroomActivities, ...taskEngineActivities];
  const rawIssues = getCourseActivityIssues(targetCourses, allCourses);
  if (rateLimitAborted) {
    rawIssues.unshift({
      courseName: '平台风控保护',
      sources: ['检测到 429/验证码限流，已自动降速并保留已读取内容']
    });
  }

  const hasReadIssues = rawIssues.length > 0;
  let finalItems = mergedActivities;
  if (hasReadIssues && hadExistingActivities) {
    finalItems = mergePreservingPreviousActivities(mergedActivities, previousActivities);
  } else if (hasReadIssues && mergedActivities.length === 0 && hadExistingActivities) {
    finalItems = previousActivities;
  }

  return {
    items: finalItems,
    issues: rawIssues,
    hasReadIssues,
    rateLimitAborted
  };
};

// 定向刷新指定课程的活动
export const refreshActivitiesForSpecificCourses = async ({
  coursesList,
  previousActivities = [],
  previousIssues = [],
  taskEngineOnly = false
}) => {
  const uniqueCourses = [];
  const targetKeys = new Set();
  for (const c of Array.isArray(coursesList) ? coursesList : []) {
    if (!c?.courseId || !c?.clazzId || isCourseIgnored(c)) continue;
    const k = getCourseActivityKey(c);
    if (targetKeys.has(k)) continue;
    targetKeys.add(k);
    uniqueCourses.push(c);
  }
  if (uniqueCourses.length === 0) {
    return { items: previousActivities, issues: previousIssues, anyTargetedIssue: false };
  }

  const fetchedItems = [];
  const succeededClassroomKeys = new Set();
  const succeededTaskEngineKeys = new Set();
  let anyTargetedIssue = false;

  for (let i = 0; i < uniqueCourses.length; i += 1) {
    const course = uniqueCourses[i];
    if (isCourseIgnored(course)) continue;
    const k = getCourseActivityKey(course);
    courseActivityIssues.delete(k);
    if (i > 0) await delay(180 + Math.floor(Math.random() * 60));

    if (!taskEngineOnly) {
      const clsRes = await fetchCourseClassroomActivities(course);
      const clsFailed = clsRes.rateLimited || courseActivityIssues.get(k)?.has('课堂活动');
      if (!clsFailed) {
        succeededClassroomKeys.add(k);
        fetchedItems.push(...(clsRes.items || []));
        queriedActivityCourseKeys.add(k);
      } else {
        anyTargetedIssue = true;
      }
    }

    const teRes = await fetchCourseTaskEngineActivities(course);
    const teFailed = teRes.rateLimited || courseActivityIssues.get(k)?.has('任务引擎');
    if (!teFailed) {
      succeededTaskEngineKeys.add(k);
      fetchedItems.push(...(teRes.items || []));
    } else {
      anyTargetedIssue = true;
    }
  }

  const keptExisting = (previousActivities || []).filter((item) => {
    const itemCourseKey = getCourseActivityKey(item);
    if (!targetKeys.has(itemCourseKey)) return true;
    if (item.source === 'task_engine') {
      return !succeededTaskEngineKeys.has(itemCourseKey);
    }
    if (taskEngineOnly) return true;
    return !succeededClassroomKeys.has(itemCourseKey);
  });

  const nextActivities = mergePreservingPreviousActivities(keptExisting, fetchedItems);
  const targetCourseNames = new Set(uniqueCourses.map((c) => c.courseName).filter(Boolean));
  const untouchedIssues = (previousIssues || []).filter((issue) => !targetCourseNames.has(issue.courseName));
  const refreshedIssues = getCourseActivityIssues(uniqueCourses);

  return {
    items: nextActivities,
    issues: [...untouchedIssues, ...refreshedIssues],
    anyTargetedIssue
  };
};

// 恢复被忽略课程时防抖补抓
let restoredCourseSyncTimer = null;
const pendingRestoredCourses = new Map();

export const scheduleRestoredCourseActivities = (courses, onBatchReady) => {
  for (const c of courses || []) {
    if (!c?.courseId) continue;
    const k = getCourseActivityKey(c);
    if (!queriedActivityCourseKeys.has(k) && !isCourseIgnored(c)) {
      pendingRestoredCourses.set(k, c);
    }
  }
  if (pendingRestoredCourses.size === 0) return;
  if (restoredCourseSyncTimer) clearTimeout(restoredCourseSyncTimer);
  restoredCourseSyncTimer = setTimeout(() => {
    restoredCourseSyncTimer = null;
    const batch = Array.from(pendingRestoredCourses.values());
    pendingRestoredCourses.clear();
    if (batch.length > 0 && typeof onBatchReady === 'function') {
      onBatchReady(batch);
    }
  }, 250);
};

export const matchCourseKeysForRestore = async (keys, knownCourses = []) => {
  const courseKeys = (keys || []).filter((k) => String(k).startsWith(COURSE_IGNORE_PREFIX));
  if (courseKeys.length === 0) return { matched: [], needFullReload: false };
  const pool = knownCourses.length > 0 ? knownCourses : await fetchCourseList();
  const keySet = new Set(courseKeys);
  const matched = pool.filter((c) => keySet.has(getCourseIgnoreKey(c)));
  return { matched, needFullReload: matched.length === 0 };
};

// 跨栏路由：AI实践及任务引擎作业归入作业，任务引擎考试归入考试
export const getRoutedSection = (item) => {
  if (!item?.isActivity) {
    return item?.type === '考试' ? 'exam' : 'homework';
  }
  if (item.type === 'AI实践' || (item.taskEnginePlan && item.type === '作业')) return 'homework';
  if (item.taskEnginePlan && item.type === '考试') return 'exam';
  return 'activities';
};
