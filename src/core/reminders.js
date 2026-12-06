import { DEADLINE_REMINDER_THRESHOLDS } from './constants.js';
import { getTaskDeadlineTimestamp, parseTaskRemainingMinutes } from './parsers.js';
import {
  getDeadlineReminderState,
  getTaskEnginePlanSection,
  isDynamicallyIgnored,
  isItemIgnored,
  saveDeadlineReminderState
} from './storage.js';

const DEADLINE_REMINDER_DIAGNOSTIC_LIMIT = 30;
const REMINDER_SOURCE_LABELS = { todo: '待办', homework: '作业', exam: '考试' };

export const getTaskReminderKey = (item) => {
  const identity = [item?.workId, item?.examId, item?.planId, item?.taskId, item?.activeId]
    .filter((value) => value !== null && value !== undefined && value !== '')
    .join(':');
  const classId = item?.clazzId || item?.classId || '';
  const fallback = `${item?.course || item?.courseName || ''}|${item?.title || ''}`;
  return [item?.type || '任务', item?.courseId || '', classId, identity || fallback].join('|');
};

export const getReminderStatusTexts = (item) =>
  [item?.status, item?.answerStatus, item?.examStatus, item?.completionStatus, item?.taskStatus]
    .filter((value) => value !== null && value !== undefined && value !== '')
    .map((value) => String(value).trim())
    .filter(Boolean);

export const isReminderSourceCompleted = (item) => {
  const statusTexts = getReminderStatusTexts(item);
  const status = statusTexts.join(' ');
  const homeworkHasExplicitStatus =
    item?.type === '作业' &&
    item?.statusKnown === true &&
    item?.uncommitted === false &&
    statusTexts.length > 0 &&
    !/未完成|未提交|待提交|进行中/.test(status);
  return (
    item?.finished === true ||
    item?.expired === true ||
    homeworkHasExplicitStatus ||
    /已完成|已提交|待批阅|已结束|已截止|已过期|已批阅/.test(status)
  );
};

export const isReminderItemIncomplete = (item) =>
  item?._reminderExplicitlyCompleted !== true &&
  !isReminderSourceCompleted(item) &&
  !(item?._reminderStatusTexts || []).some((status) => /已完成|已提交|待批阅|已结束|已截止|已过期/.test(status));

const getReminderSections = (item, sources = []) => {
  const sections = new Set(['todo']);
  if (item?.type === '作业') sections.add('homework');
  if (item?.type === '考试') sections.add('exam');
  if (item?.isActivity) sections.add(getTaskEnginePlanSection(item));
  sources.forEach((source) => {
    if (source === 'homework' || source === 'exam') sections.add(source);
  });
  return [...sections];
};

export const formatReminderRemaining = (milliseconds) => {
  const totalMinutes = Math.max(1, Math.ceil(milliseconds / 60000));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  if (days) return `${days}天${hours ? `${hours}小时` : ''}`;
  if (hours) return `${hours}小时${minutes ? `${minutes}分钟` : ''}`;
  return `${minutes}分钟`;
};

const resolveReminderDeadline = (item, entry, now) => {
  const absoluteDeadline = Number.isFinite(item?._reminderDeadlineAt)
    ? item._reminderDeadlineAt
    : getTaskDeadlineTimestamp(item);
  if (Number.isFinite(absoluteDeadline)) {
    if (
      entry.deadlineSource === 'absolute' &&
      Number.isFinite(entry.deadlineAt) &&
      Math.abs(entry.deadlineAt - absoluteDeadline) > 60 * 1000
    ) {
      entry.stages = {};
      entry.acknowledgedStages = {};
      entry.bannerDismissedStages = {};
    }
    entry.deadlineAt = absoluteDeadline;
    entry.deadlineSource = 'absolute';
    entry.relativeText = '';
    return absoluteDeadline;
  }

  const relativeText = `${item?._reminderRelativeText || item?.leftTime || item?.timeLeft || item?.info || ''}`.trim();
  const remainingMinutes = parseTaskRemainingMinutes(relativeText);
  if (!Number.isFinite(remainingMinutes) || remainingMinutes < 0) return NaN;

  if (
    entry.deadlineSource === 'relative' &&
    entry.relativeText === relativeText &&
    Number.isFinite(entry.deadlineAt)
  ) {
    return entry.deadlineAt;
  }

  const nextDeadline = now + remainingMinutes * 60000;
  if (
    Number.isFinite(entry.deadlineAt) &&
    entry.relativeText !== relativeText &&
    Math.abs(entry.deadlineAt - nextDeadline) > 2 * 60 * 1000
  ) {
    entry.stages = {};
    entry.acknowledgedStages = {};
    entry.bannerDismissedStages = {};
  }
  entry.deadlineAt = nextDeadline;
  entry.deadlineSource = 'relative';
  entry.relativeText = relativeText;
  return nextDeadline;
};

export const evaluateDeadlineReminders = ({
  todoItems = [],
  homeworkItems = [],
  examItems = [],
  settings,
  prevAlerts = []
}) => {
  const itemsByTaskKey = new Map();
  const sourceLists = [
    ['todo', todoItems],
    ['homework', homeworkItems],
    ['exam', examItems]
  ];

  sourceLists.forEach(([source, items]) => {
    (items || []).forEach((sourceItem) => {
      if (!sourceItem || typeof sourceItem !== 'object') return;
      const item = { ...sourceItem };
      if (!item.type) item.type = source === 'homework' ? '作业' : source === 'exam' ? '考试' : '任务';
      if (!item.course && item.courseName) item.course = item.courseName;
      const taskKey = getTaskReminderKey(item);
      const existing = itemsByTaskKey.get(taskKey);
      const sourceStatusTexts = getReminderStatusTexts(item);
      const sourceDeadlineAt = getTaskDeadlineTimestamp(item);
      const relativeText = `${item.leftTime || item.timeLeft || item.info || ''}`.trim();
      const sourceRemainingMinutes = parseTaskRemainingMinutes(relativeText);
      const merged = existing ? { ...existing } : {};
      Object.entries(item).forEach(([key, value]) => {
        if (value !== null && value !== undefined && value !== '') merged[key] = value;
      });
      const sources = [...new Set([...(existing?._reminderSources || []), source])];
      const statuses = [...new Set([...(existing?._reminderStatusTexts || []), ...sourceStatusTexts])];

      merged._reminderSources = sources;
      merged._reminderSections = getReminderSections(merged, sources);
      merged._reminderStatusTexts = statuses;
      merged._reminderExplicitlyCompleted =
        existing?._reminderExplicitlyCompleted === true || isReminderSourceCompleted(item);

      if (Number.isFinite(sourceDeadlineAt)) {
        merged._reminderDeadlineAt = sourceDeadlineAt;
        merged._reminderDeadlineSource = source;
        merged._reminderRelativeText = '';
      } else if (!Number.isFinite(existing?._reminderDeadlineAt) && Number.isFinite(sourceRemainingMinutes)) {
        merged._reminderRelativeText = relativeText;
        merged._reminderDeadlineSource = source;
      }

      itemsByTaskKey.set(taskKey, merged);
    });
  });

  const diagnostics = [];
  const recordSkip = (item, taskKey, reason, deadlineAt = NaN) => {
    const deadlineText = Number.isFinite(deadlineAt)
      ? new Date(deadlineAt).toLocaleString()
      : `${
          item?._reminderRelativeText ||
          item?.timeRange ||
          item?.endTime ||
          item?.timeLeft ||
          item?.leftTime ||
          item?.info ||
          '未提供截止时间'
        }`.slice(0, 120);
    const sources = (item?._reminderSources || []).map((s) => REMINDER_SOURCE_LABELS[s] || s).join('、') || '待办';
    diagnostics.push({
      taskKey,
      title: item?.title || '未命名任务',
      type: item?.type || '任务',
      reason,
      deadlineText,
      sources,
      checkedAt: new Date().toLocaleTimeString()
    });
  };

  if (!settings?.deadlineReminderEnabled) {
    itemsByTaskKey.forEach((item, taskKey) => recordSkip(item, taskKey, '全局临近提醒已关闭'));
    return {
      alerts: [],
      bannerAlerts: [],
      diagnostics: diagnostics.slice(0, DEADLINE_REMINDER_DIAGNOSTIC_LIMIT)
    };
  }

  const now = Date.now();
  const state = getDeadlineReminderState();
  const taskStates = state.tasks;
  const eligibleItems = new Map();

  itemsByTaskKey.forEach((item, taskKey) => {
    if (!isReminderItemIncomplete(item)) {
      const status = (item._reminderStatusTexts || getReminderStatusTexts(item)).join('、');
      recordSkip(item, taskKey, status ? `任务状态已完成或关闭：${status}` : '任务已完成或关闭');
      return;
    }
    const sections = item._reminderSections || ['todo'];
    const ignored = sections.some((section) => {
      const sectionItem = { ...item, _sectionType: section };
      return isItemIgnored(sectionItem, section) || isDynamicallyIgnored(sectionItem, section, settings);
    });
    if (ignored) {
      recordSkip(item, taskKey, '任务或所属课程已忽略');
      return;
    }
    eligibleItems.set(taskKey, item);
  });

  let stateChanged = false;
  Object.entries(taskStates).forEach(([taskKey, entry]) => {
    if (Number.isFinite(entry.deadlineAt) && entry.deadlineAt < now - 7 * 24 * 60 * 60 * 1000) {
      delete taskStates[taskKey];
      stateChanged = true;
    }
  });

  const newAlerts = [];
  const newBannerAlerts = [];

  eligibleItems.forEach((item, taskKey) => {
    const previousEntry = taskStates[taskKey];
    const entry = previousEntry || { stages: {} };
    const previousEntryJson = JSON.stringify(entry);
    entry.stages = entry.stages && typeof entry.stages === 'object' ? entry.stages : {};
    entry.acknowledgedStages =
      entry.acknowledgedStages && typeof entry.acknowledgedStages === 'object' ? entry.acknowledgedStages : {};
    entry.bannerDismissedStages =
      entry.bannerDismissedStages && typeof entry.bannerDismissedStages === 'object' ? entry.bannerDismissedStages : {};

    if (entry.muted) {
      recordSkip(item, taskKey, '已关闭此任务提醒');
      taskStates[taskKey] = entry;
      return;
    }

    const deadlineAt = resolveReminderDeadline(item, entry, now);
    if (!Number.isFinite(deadlineAt)) {
      recordSkip(item, taskKey, '截止时间解析失败');
      taskStates[taskKey] = entry;
      if (!previousEntry || previousEntryJson !== JSON.stringify(entry)) stateChanged = true;
      return;
    }
    if (deadlineAt <= now) {
      recordSkip(item, taskKey, '截止时间已过');
      taskStates[taskKey] = entry;
      if (!previousEntry || previousEntryJson !== JSON.stringify(entry)) stateChanged = true;
      return;
    }

    taskStates[taskKey] = entry;
    if (!previousEntry || previousEntryJson !== JSON.stringify(entry)) stateChanged = true;

    const remainingMs = deadlineAt - now;
    const reachedThresholds = DEADLINE_REMINDER_THRESHOLDS.filter((t) => remainingMs <= t.milliseconds);
    const currentThreshold = reachedThresholds[reachedThresholds.length - 1];
    if (currentThreshold && !entry.stages[currentThreshold.key]) {
      entry.stages[currentThreshold.key] = now;
      entry.updatedAt = now;
      stateChanged = true;
    }

    const pendingThresholds = DEADLINE_REMINDER_THRESHOLDS.filter(
      (t) => entry.stages[t.key] && !entry.acknowledgedStages[t.key]
    );
    const pendingThreshold = pendingThresholds[pendingThresholds.length - 1];
    if (pendingThreshold) {
      newAlerts.push({
        id: `${taskKey}:${Math.round(deadlineAt)}:${pendingThreshold.key}`,
        taskKey,
        threshold: pendingThreshold,
        deadlineAt,
        source: item._reminderDeadlineSource || 'todo',
        item
      });
    } else if (currentThreshold && entry.acknowledgedStages[currentThreshold.key]) {
      recordSkip(item, taskKey, `已确认当前提醒阶段（${currentThreshold.label}）`, deadlineAt);
    } else {
      recordSkip(item, taskKey, '尚未进入 12 小时提醒范围', deadlineAt);
    }

    const pendingBannerThresholds = DEADLINE_REMINDER_THRESHOLDS.filter(
      (t) => entry.stages[t.key] && !entry.bannerDismissedStages[t.key]
    );
    const pendingBannerThreshold = pendingBannerThresholds[pendingBannerThresholds.length - 1];
    if (pendingBannerThreshold) {
      newBannerAlerts.push({
        id: `${taskKey}:${Math.round(deadlineAt)}:${pendingBannerThreshold.key}`,
        taskKey,
        threshold: pendingBannerThreshold,
        deadlineAt,
        source: item._reminderDeadlineSource || 'todo',
        item
      });
    }
  });

  if (stateChanged) {
    saveDeadlineReminderState(state);
  }

  const alertsByTaskKey = new Map();
  (prevAlerts || [])
    .filter((alert) => {
      const currentItem = itemsByTaskKey.get(alert.taskKey);
      const isVisible = eligibleItems.has(alert.taskKey);
      const currentDeadline = taskStates[alert.taskKey]?.deadlineAt;
      return (
        isVisible &&
        (!currentItem || isReminderItemIncomplete(currentItem)) &&
        alert.deadlineAt > now &&
        (!taskStates[alert.taskKey]?.acknowledgedStages?.[alert.threshold.key] || alert._openedFromBanner) &&
        (!Number.isFinite(currentDeadline) || Math.abs(currentDeadline - alert.deadlineAt) <= 60 * 1000)
      );
    })
    .forEach((alert) => alertsByTaskKey.set(alert.taskKey, alert));

  newAlerts.forEach((alert) => alertsByTaskKey.set(alert.taskKey, alert));

  return {
    alerts: [...alertsByTaskKey.values()].sort((a, b) => a.deadlineAt - b.deadlineAt),
    bannerAlerts: [...newBannerAlerts].sort((a, b) => a.deadlineAt - b.deadlineAt),
    diagnostics: diagnostics.slice(0, DEADLINE_REMINDER_DIAGNOSTIC_LIMIT)
  };
};

export const acknowledgeReminderBatch = (alerts) => {
  const state = getDeadlineReminderState();
  (alerts || []).forEach((alert) => {
    const entry = state.tasks[alert.taskKey];
    if (!entry) return;
    entry.acknowledgedStages =
      entry.acknowledgedStages && typeof entry.acknowledgedStages === 'object' ? entry.acknowledgedStages : {};
    Object.keys(entry.stages || {}).forEach((stage) => {
      entry.acknowledgedStages[stage] = true;
    });
    entry.updatedAt = Date.now();
  });
  saveDeadlineReminderState(state);
};

export const dismissReminderBannerBatch = (bannerAlerts) => {
  const state = getDeadlineReminderState();
  (bannerAlerts || []).forEach((alert) => {
    const entry = state.tasks[alert.taskKey];
    if (!entry) return;
    entry.bannerDismissedStages =
      entry.bannerDismissedStages && typeof entry.bannerDismissedStages === 'object' ? entry.bannerDismissedStages : {};
    Object.keys(entry.stages || {}).forEach((stage) => {
      entry.bannerDismissedStages[stage] = true;
    });
    entry.updatedAt = Date.now();
  });
  saveDeadlineReminderState(state);
};

export const muteReminderTask = (taskKey) => {
  const state = getDeadlineReminderState();
  const entry = state.tasks[taskKey] || { stages: {} };
  entry.muted = true;
  entry.updatedAt = Date.now();
  state.tasks[taskKey] = entry;
  saveDeadlineReminderState(state);
};

export const acknowledgeReminderTask = (taskKey) => {
  const state = getDeadlineReminderState();
  const entry = state.tasks[taskKey];
  if (entry) {
    entry.acknowledgedStages =
      entry.acknowledgedStages && typeof entry.acknowledgedStages === 'object' ? entry.acknowledgedStages : {};
    Object.keys(entry.stages || {}).forEach((stage) => {
      entry.acknowledgedStages[stage] = true;
    });
    entry.updatedAt = Date.now();
    saveDeadlineReminderState(state);
  }
};

export const requestBrowserNotificationPermission = async () => {
  const notificationApi = typeof window !== 'undefined' ? window.Notification : null;
  if (!notificationApi) {
    return { supported: false, granted: false, message: '当前浏览器不支持系统通知，页面内提醒仍可使用' };
  }
  if (notificationApi.permission === 'denied') {
    return { supported: true, granted: false, message: '浏览器已禁止通知，请在站点权限中允许后重试' };
  }
  try {
    const permission =
      notificationApi.permission === 'granted' ? 'granted' : await notificationApi.requestPermission();
    const granted = permission === 'granted';
    return {
      supported: true,
      granted,
      message: granted ? '系统通知已开启' : '未获得系统通知权限，页面内提醒仍可使用'
    };
  } catch {
    return { supported: true, granted: false, message: '无法开启系统通知，页面内提醒仍可使用' };
  }
};

export const sendBrowserDeadlineNotification = (alerts, onOpenAlert) => {
  const notificationApi = typeof window !== 'undefined' ? window.Notification : null;
  if (!notificationApi || notificationApi.permission !== 'granted' || !alerts?.length) return [];
  const first = alerts[0];
  const body = `${first.item.course || first.item.courseName || '课程'} · ${
    first.item.title || '待办任务'
  }（${formatReminderRemaining(first.deadlineAt - Date.now())}后截止）${
    alerts.length > 1 ? `，另有 ${alerts.length - 1} 项` : ''
  }`;
  try {
    const notification = new notificationApi('临近任务提醒', {
      body,
      tag: 'chaoxing-deadline-reminder'
    });
    notification.onclick = () => {
      window.focus();
      onOpenAlert?.(first);
      notification.close();
    };
    return alerts.map((a) => a.id);
  } catch {
    return [];
  }
};
