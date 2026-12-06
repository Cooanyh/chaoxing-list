import {
  COURSE_ENC_STORAGE_KEY,
  COURSE_IGNORE_PREFIX,
  COURSE_PENC_STORAGE_KEY,
  CORE_TASK_TYPES,
  DASHBOARD_CACHE_STORAGE_KEY,
  DASHBOARD_CACHE_TTL,
  DEADLINE_REMINDER_STORAGE_KEY,
  DEFAULT_PROGRESS_DELAY,
  DEFAULT_SETTINGS,
  EXAM_AUTO_PREVIEW_GM_KEY,
  IGNORE_STORAGE_KEY,
  MAX_PROGRESS_DELAY,
  MIN_PROGRESS_DELAY,
  PROGRESS_DELAY_KEY,
  PROGRESS_ENABLED_KEY,
  SCHEDULED_SYNC_LOG_KEY,
  SETTINGS_STORAGE_KEY
} from './constants.js';
import { gmGetValue, gmSetValue } from './gm.js';

export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// --- 课程进度开关与请求间隔 ---
export const isProgressEnabled = () => {
  try {
    const stored = localStorage.getItem(PROGRESS_ENABLED_KEY);
    return stored === null ? true : stored === 'true';
  } catch {
    return true;
  }
};

export const setProgressEnabled = (enabled) => {
  try {
    localStorage.setItem(PROGRESS_ENABLED_KEY, String(enabled));
  } catch (e) {
    console.error('[课程进度] 保存开关状态失败:', e);
  }
};

export const normalizeProgressDelay = (value) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return DEFAULT_PROGRESS_DELAY;
  return Math.min(MAX_PROGRESS_DELAY, Math.max(MIN_PROGRESS_DELAY, parsed));
};

export const getProgressDelay = () => {
  try {
    const stored = localStorage.getItem(PROGRESS_DELAY_KEY);
    return stored === null ? DEFAULT_PROGRESS_DELAY : normalizeProgressDelay(stored);
  } catch {
    return DEFAULT_PROGRESS_DELAY;
  }
};

export const setProgressDelay = (delayMs) => {
  const normalizedDelay = normalizeProgressDelay(delayMs);
  try {
    localStorage.setItem(PROGRESS_DELAY_KEY, String(normalizedDelay));
  } catch (e) {
    console.error('[课程进度] 保存延迟设置失败:', e);
  }
  return normalizedDelay;
};

// --- 主设置读写 ---
export const getSettings = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) || '{}');
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      dynamicIgnoreRules: {
        ...DEFAULT_SETTINGS.dynamicIgnoreRules,
        ...(parsed?.dynamicIgnoreRules || {})
      },
      scheduledSyncTimes:
        Array.isArray(parsed?.scheduledSyncTimes) && parsed.scheduledSyncTimes.length
          ? parsed.scheduledSyncTimes
          : [...DEFAULT_SETTINGS.scheduledSyncTimes]
    };
  } catch {
    return {
      ...DEFAULT_SETTINGS,
      dynamicIgnoreRules: { ...DEFAULT_SETTINGS.dynamicIgnoreRules },
      scheduledSyncTimes: [...DEFAULT_SETTINGS.scheduledSyncTimes]
    };
  }
};

export const syncExamAutoPreviewPreference = (enabled) => {
  try {
    gmSetValue(EXAM_AUTO_PREVIEW_GM_KEY, Boolean(enabled));
  } catch {}
};

export const isExamAutoFullPreviewEnabled = () => {
  try {
    const stored = gmGetValue(EXAM_AUTO_PREVIEW_GM_KEY, null);
    if (typeof stored === 'boolean') return stored;
  } catch {}
  return Boolean(getSettings().examAutoFullPreviewEnabled);
};

export const saveSettings = (settings) => {
  const merged = {
    ...DEFAULT_SETTINGS,
    ...settings,
    dynamicIgnoreRules: {
      ...DEFAULT_SETTINGS.dynamicIgnoreRules,
      ...(settings?.dynamicIgnoreRules || {})
    }
  };
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
  syncExamAutoPreviewPreference(merged.examAutoFullPreviewEnabled);
  return merged;
};

// --- 定时同步槽位日志 ---
export const getScheduledSyncLog = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(SCHEDULED_SYNC_LOG_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const saveScheduledSyncLog = (log) => {
  try {
    localStorage.setItem(SCHEDULED_SYNC_LOG_KEY, JSON.stringify(log));
  } catch {}
};

export const isScheduledSyncDueNow = (settings) => {
  if (!settings?.scheduledSyncEnabled) return null;
  const times =
    Array.isArray(settings.scheduledSyncTimes) && settings.scheduledSyncTimes.length
      ? [...settings.scheduledSyncTimes].sort()
      : [...DEFAULT_SETTINGS.scheduledSyncTimes];
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const nowHHmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const log = getScheduledSyncLog();
  const triggeredToday = Array.isArray(log[todayKey]) ? log[todayKey] : [];
  const dueSlots = times.filter((t) => /^\d{2}:\d{2}$/.test(t) && t <= nowHHmm && !triggeredToday.includes(t));
  if (!dueSlots.length) return null;
  return { todayKey, dueSlots, triggeredToday };
};

export const markScheduledSyncTriggered = (todayKey, dueSlots, triggeredToday) => {
  const next = Array.from(new Set([...(triggeredToday || []), ...(dueSlots || [])])).sort();
  saveScheduledSyncLog({ [todayKey]: next });
};

// --- 配置导入导出 ---
export const exportScriptConfigJson = () => {
  let ignoredItems = {};
  try {
    ignoredItems = JSON.parse(localStorage.getItem(IGNORE_STORAGE_KEY) || '{}');
  } catch {}
  return JSON.stringify(
    {
      schema: 'chaoxing-list-config-v1',
      exportedAt: new Date().toISOString(),
      settings: getSettings(),
      ignoredItems,
      progressEnabled: isProgressEnabled(),
      progressDelay: getProgressDelay()
    },
    null,
    2
  );
};

export const importScriptConfigJson = (rawText) => {
  const parsed = JSON.parse(String(rawText || '').trim());
  if (!parsed || typeof parsed !== 'object' || (!parsed.settings && !parsed.ignoredItems)) {
    throw new Error('无效的配置 JSON 格式');
  }
  if (parsed.settings && typeof parsed.settings === 'object') {
    saveSettings({ ...getSettings(), ...parsed.settings });
  }
  if (parsed.ignoredItems && typeof parsed.ignoredItems === 'object' && !Array.isArray(parsed.ignoredItems)) {
    localStorage.setItem(IGNORE_STORAGE_KEY, JSON.stringify(parsed.ignoredItems));
  }
  if (typeof parsed.progressEnabled === 'boolean') setProgressEnabled(parsed.progressEnabled);
  if (parsed.progressDelay !== undefined) setProgressDelay(parsed.progressDelay);
  return getSettings();
};

// --- 临近截止提醒状态 ---
export const getDeadlineReminderState = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(DEADLINE_REMINDER_STORAGE_KEY) || '{}');
    if (!stored || typeof stored !== 'object' || !stored.tasks || typeof stored.tasks !== 'object') {
      return { tasks: {} };
    }
    return {
      ...stored,
      tasks: Object.fromEntries(
        Object.entries(stored.tasks).filter(
          ([, entry]) => entry && typeof entry === 'object' && !Array.isArray(entry)
        )
      )
    };
  } catch {
    return { tasks: {} };
  }
};

export const saveDeadlineReminderState = (state) => {
  try {
    localStorage.setItem(DEADLINE_REMINDER_STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn('[临近提醒] 保存提醒状态失败:', error);
  }
};

// --- 5 分钟短时缓存 ---
export const getDashboardCache = () => {
  try {
    return JSON.parse(localStorage.getItem(DASHBOARD_CACHE_STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
};

export const cleanupDashboardCache = () => {
  const cache = getDashboardCache();
  const now = Date.now();
  Object.keys(cache).forEach((key) => {
    if (!cache[key] || !cache[key].savedAt || now - cache[key].savedAt > DASHBOARD_CACHE_TTL) {
      delete cache[key];
    }
  });
  try {
    localStorage.setItem(DASHBOARD_CACHE_STORAGE_KEY, JSON.stringify(cache));
  } catch {}
  return cache;
};

export const saveDashboardCache = (key, data) => {
  const cache = cleanupDashboardCache();
  cache[key] = { savedAt: Date.now(), data };
  try {
    localStorage.setItem(DASHBOARD_CACHE_STORAGE_KEY, JSON.stringify(cache));
  } catch (error) {
    console.warn('[短时缓存] 写入失败', error);
  }
};

export const clearDashboardCache = () => {
  try {
    localStorage.removeItem(DASHBOARD_CACHE_STORAGE_KEY);
  } catch {}
};

// --- 动态忽略与任务类型可见性 ---
export const isOtherTask = (item) => item && item.isActivity && !CORE_TASK_TYPES.has(item.type);

export const isOtherTaskVisible = (item, settings) =>
  !isOtherTask(item) || settings.showOtherTasks || (settings.otherTaskTypes || []).includes(item.type);

export const isExplicitlyCompletedAiPractice = (item) =>
  item?.type === 'AI实践' && (item.finished === true || item.status === '已完成');

export const isExplicitlyCompletedHomework = (item) => {
  if (!item) return false;
  if (item.type === 'AI实践') return isExplicitlyCompletedAiPractice(item);
  return item.uncommitted === false || item.finished === true || item.status === '已完成';
};

export const isExplicitlyClosedExam = (item) => item?.finished === true || item?.expired === true;

export const isExplicitlyEndedActivity = (item) => item?.finished === true || item?.status === '已结束';

export const isExplicitlyCompletedProgress = (item) =>
  item?.isComplete === true || Number.parseInt(item?.completionRate, 10) >= 100;

export const getTaskEnginePlanSection = (item) => {
  if (!item?.taskEnginePlan) return 'activities';
  if (item.type === '作业') return 'homework';
  if (item.type === '考试') return 'exam';
  return 'activities';
};

export const isDynamicallyIgnored = (item, sectionType, settings) => {
  const rules = settings.dynamicIgnoreRules || {};
  let sec = sectionType;
  if (sec === 'todo' && item.isActivity) sec = getTaskEnginePlanSection(item);
  switch (sec) {
    case 'homework':
      return !!rules.homework && isExplicitlyCompletedHomework(item);
    case 'exam':
      return !!rules.exam && isExplicitlyClosedExam(item);
    case 'activities':
      return !!rules.activities && isExplicitlyEndedActivity(item);
    case 'progress':
      return !!rules.progress && isExplicitlyCompletedProgress(item);
    default:
      return false;
  }
};

// --- 忽略记录管理 ---
export const getIgnoredItems = () => {
  try {
    return JSON.parse(localStorage.getItem(IGNORE_STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
};

export const saveIgnoredItems = (items) => {
  localStorage.setItem(IGNORE_STORAGE_KEY, JSON.stringify(items));
};

export const getCourseIgnoreKey = (item) =>
  `${COURSE_IGNORE_PREFIX}${item.courseId || ''}__${item.clazzId || item.classId || ''}`;

export const isCourseIgnored = (item) => {
  const courseId = item && item.courseId;
  if (!courseId) return false;
  return !!getIgnoredItems()[getCourseIgnoreKey(item)];
};

export const ignoreCourse = (course) => {
  const ignored = getIgnoredItems();
  ignored[getCourseIgnoreKey(course)] = {
    title: course.courseName || course.course || '未知课程',
    course: course.courseName || course.course || '',
    sectionType: 'course',
    ignoredAt: Date.now(),
    courseId: course.courseId,
    clazzId: course.clazzId || course.classId
  };
  saveIgnoredItems(ignored);
};

export const unignoreCourse = (course) => {
  const ignored = getIgnoredItems();
  delete ignored[getCourseIgnoreKey(course)];
  saveIgnoredItems(ignored);
};

export const getItemKey = (item, sectionType) => {
  const sec = sectionType || item._sectionType || 'unknown';
  const id = item.courseId || item.examId || item.workId || item.activeId || '';
  const title = item.title || item.courseName || '';
  return `${sec}__${id}__${title}`;
};

export const isItemIgnored = (item, sectionType) => {
  const ignored = getIgnoredItems();
  return isCourseIgnored(item) || !!ignored[getItemKey(item, sectionType)];
};

export const ignoreItem = (item, sectionType) => {
  const ignored = getIgnoredItems();
  const sec = sectionType || item._sectionType || 'unknown';
  ignored[getItemKey(item, sectionType)] = {
    title: item.title || item.courseName || '',
    type: item.type || '',
    course: item.course || item.courseName || '',
    sectionType: sec,
    ignoredAt: Date.now()
  };
  saveIgnoredItems(ignored);
};

export const restoreIgnoredByKeys = (keys) => {
  const ignored = getIgnoredItems();
  for (const k of keys) {
    delete ignored[k];
  }
  saveIgnoredItems(ignored);
};

// --- enc / pEnc 缓存 ---
export const getCachedEncMap = () => {
  try {
    return JSON.parse(localStorage.getItem(COURSE_ENC_STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
};

export const saveCachedEncMap = (encMap) => {
  try {
    localStorage.setItem(COURSE_ENC_STORAGE_KEY, JSON.stringify(encMap));
  } catch {}
};

export const getCachedPEncMap = () => {
  try {
    return JSON.parse(localStorage.getItem(COURSE_PENC_STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
};

export const saveCachedPEncMap = (pEncMap) => {
  try {
    localStorage.setItem(COURSE_PENC_STORAGE_KEY, JSON.stringify(pEncMap));
  } catch {}
};
