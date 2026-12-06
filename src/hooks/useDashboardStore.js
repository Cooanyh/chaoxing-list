import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { toast } from 'sonner';
import {
  DEADLINE_REMINDER_CHECK_INTERVAL,
  HOST_THEME_STORAGE_KEY,
  LIGHT_REFRESH_MIN_INTERVAL
} from '../core/constants.js';
import {
  formatCourseActivityIssues,
  getRoutedSection,
  loadActivitiesData,
  matchCourseKeysForRestore,
  refreshActivitiesForSpecificCourses,
  scheduleRestoredCourseActivities
} from '../core/activities.js';
import { getAllCourses, loadAllCourseProgress } from '../core/courses.js';
import { openTaskLink } from '../core/directJump.js';
import { isChaoxingHost } from '../core/gm.js';
import { gmFetch } from '../core/network.js';
import {
  compareTodoItemsByDeadline,
  extractExams,
  extractExamsFromTable,
  extractTasks,
  getTaskDeadlineTimestamp,
  isTodoItemUrgent,
  mergeExams,
  parseTaskRemainingMinutes
} from '../core/parsers.js';
import {
  acknowledgeReminderBatch,
  acknowledgeReminderTask,
  dismissReminderBannerBatch,
  evaluateDeadlineReminders,
  muteReminderTask,
  requestBrowserNotificationPermission,
  sendBrowserDeadlineNotification
} from '../core/reminders.js';
import {
  cleanupDashboardCache,
  clearDashboardCache,
  getIgnoredItems,
  getItemKey,
  getProgressDelay,
  getSettings,
  ignoreCourse,
  ignoreItem,
  isCourseIgnored,
  isDynamicallyIgnored,
  isItemIgnored,
  isOtherTaskVisible,
  isProgressEnabled,
  isScheduledSyncDueNow,
  markScheduledSyncTriggered,
  restoreIgnoredByKeys,
  saveDashboardCache,
  saveSettings,
  setProgressDelay as persistProgressDelay,
  setProgressEnabled as persistProgressEnabled
} from '../core/storage.js';
import { usePortalContainer } from '../PortalContext.jsx';
import { DEV_MOCK_DATA, TOUR_DEMO_DATA } from '../data/mockData.js';

const LOCAL_DONE_KEY = 'chaoxing_list_local_done_v1';

const loadLocalDoneMap = () => {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_DONE_KEY) || '{}');
  } catch {
    return {};
  }
};

const saveLocalDoneMap = (map) => {
  try {
    localStorage.setItem(LOCAL_DONE_KEY, JSON.stringify(map));
  } catch {}
};

const resolveSystemTheme = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

export function useDashboardStore({ initialView = 'dashboard' } = {}) {
  const { shadowRootEl } = usePortalContainer();
  const isRealHost = isChaoxingHost();

  const [settings, setSettings] = useState(() => getSettings());
  const [userName, setUserName] = useState(isRealHost ? '同学' : DEV_MOCK_DATA.userName);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [currentView, setCurrentView] = useState(initialView);

  // 原始业务数据状态
  const [rawHomework, setRawHomework] = useState(() => (isRealHost ? [] : DEV_MOCK_DATA.homeworkItems));
  const [rawExams, setRawExams] = useState(() => (isRealHost ? [] : DEV_MOCK_DATA.examItems));
  const [rawActivities, setRawActivities] = useState(() => (isRealHost ? [] : DEV_MOCK_DATA.activitiesItems));
  const [rawProgress, setRawProgress] = useState(() => (isRealHost ? [] : DEV_MOCK_DATA.courseProgressItems));

  const [loadingState, setLoadingState] = useState({
    homework: false,
    exam: false,
    activities: false,
    progress: false
  });
  const [activitiesFromCache, setActivitiesFromCache] = useState(false);
  const [progressFromCache, setProgressFromCache] = useState(false);
  const [progressLastUpdate, setProgressLastUpdate] = useState(
    isRealHost ? '' : new Date().toLocaleTimeString()
  );
  const [activitiesIssues, setActivitiesIssues] = useState([]);
  const [activitiesLoadFailed, setActivitiesLoadFailed] = useState(false);

  const [progressEnabled, setProgressEnabledState] = useState(() => isProgressEnabled());
  const [progressDelay, setProgressDelayState] = useState(() => getProgressDelay());
  const [ignoredVersion, setIgnoredVersion] = useState(0);
  const [localDoneMap, setLocalDoneMap] = useState(() => loadLocalDoneMap());
  const [resolvingTaskKey, setResolvingTaskKey] = useState('');

  // 界面筛选与弹窗状态
  const [activeTab, setActiveTab] = useState('all');
  const [statusFilter, setStatusFilter] = useState(() => settings.defaultTaskFilter || 'pending');
  const [activitySubType, setActivitySubType] = useState('全部');
  const [courseFilter, setCourseFilter] = useState(null);
  const [compactMode, setCompactMode] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState('general');

  // 临近提醒状态
  const [reminderAlerts, setReminderAlerts] = useState([]);
  const [reminderBannerAlerts, setReminderBannerAlerts] = useState([]);
  const [reminderDiagnostics, setReminderDiagnostics] = useState([]);
  const [showReminderDialog, setShowReminderDialog] = useState(false);

  // 确认弹窗 / 0任务点弹窗 / 新手引导
  const [confirmIgnorePayload, setConfirmIgnorePayload] = useState(null);
  const [showZeroTaskModal, setShowZeroTaskModal] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  // 课程列表（供按课程忽略弹窗使用）
  const [allCoursesList, setAllCoursesList] = useState([]);
  const [loadingAllCourses, setLoadingAllCourses] = useState(false);

  const lastLightRefreshRef = useRef(0);
  const systemNotifiedIdsRef = useRef(new Set());
  const themeTriggerOriginRef = useRef(null);

  // 每分钟驱动一次列表时间文本更新（HH:MM:SS 秒级倒计时由独立叶子组件承担，避免根部全树每秒重渲染）
  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  // 主题解析与 Shadow DOM / 外层框架同步
  const resolvedTheme = useMemo(() => {
    if (settings.themeMode === 'dark' || settings.themeMode === 'light') return settings.themeMode;
    return resolveSystemTheme();
  }, [settings.themeMode]);

  const applyThemeDom = useCallback(
    (mode, resolved, animate = false, origin = null) => {
      document.documentElement.classList.toggle('dark', resolved === 'dark');
      document.documentElement.setAttribute('data-cx-theme', resolved);
      if (shadowRootEl) {
        shadowRootEl.classList.toggle('dark', resolved === 'dark');
        shadowRootEl.setAttribute('data-cx-theme', resolved);
      }
      try {
        localStorage.setItem(HOST_THEME_STORAGE_KEY, mode);
        if (window.parent && window.parent !== window) {
          window.parent.postMessage(
            {
              type: 'chaoxing-list-theme-sync',
              themeMode: mode,
              resolved,
              animate,
              origin
            },
            '*'
          );
        }
      } catch {}
    },
    [shadowRootEl]
  );

  useEffect(() => {
    applyThemeDom(settings.themeMode, resolvedTheme, false, null);
  }, [applyThemeDom, resolvedTheme, settings.themeMode]);

  const updateSetting = useCallback((key, value) => {
    setSettings((prev) => {
      const next = saveSettings({ ...prev, [key]: value });
      return next;
    });
  }, []);

  const commitThemeWithTransition = useCallback(
    (nextMode, originEvent) => {
      const nextResolved =
        nextMode === 'dark' || nextMode === 'light' ? nextMode : resolveSystemTheme();
      const prevResolved = resolvedTheme;

      let origin = null;
      if (originEvent?.currentTarget) {
        const rect = originEvent.currentTarget.getBoundingClientRect();
        origin = { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.5 };
      }

      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      const shouldAnimate =
        Boolean(origin) &&
        !reduced &&
        prevResolved !== nextResolved &&
        typeof document.startViewTransition === 'function';

      if (!shouldAnimate) {
        updateSetting('themeMode', nextMode);
        applyThemeDom(nextMode, nextResolved, Boolean(origin), origin);
        return;
      }

      const endR = Math.hypot(
        Math.max(origin.x, window.innerWidth - origin.x),
        Math.max(origin.y, window.innerHeight - origin.y)
      );
      const transition = document.startViewTransition(() => {
        flushSync(() => {
          updateSetting('themeMode', nextMode);
        });
        applyThemeDom(nextMode, nextResolved, true, origin);
      });
      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${origin.x}px ${origin.y}px)`,
                `circle(${endR}px at ${origin.x}px ${origin.y}px)`
              ]
            },
            {
              duration: 420,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)'
            }
          );
        })
        .catch(() => {});
    },
    [applyThemeDom, resolvedTheme, updateSetting]
  );

  const cycleThemeMode = useCallback(
    (originEvent) => {
      const order = ['light', 'dark', 'system'];
      const next = order[(order.indexOf(settings.themeMode) + 1) % order.length];
      commitThemeWithTransition(next, originEvent);
    },
    [commitThemeWithTransition, settings.themeMode]
  );

  const setThemeModeExplicit = useCallback(
    (mode, originEvent) => {
      commitThemeWithTransition(mode, originEvent);
    },
    [commitThemeWithTransition]
  );

  // --- 数据加载（真实环境 vs 本地预览） ---
  const refreshHomework = useCallback(async () => {
    if (!isRealHost) return;
    setLoadingState((s) => ({ ...s, homework: true }));
    try {
      const res = await fetch('https://mooc1-api.chaoxing.com/work/stu-work', { credentials: 'include' });
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      setRawHomework(extractTasks(doc));
    } catch (err) {
      console.error('[作业] 刷新失败:', err);
    } finally {
      setLoadingState((s) => ({ ...s, homework: false }));
    }
  }, [isRealHost]);

  const refreshExams = useCallback(async () => {
    if (!isRealHost) return;
    setLoadingState((s) => ({ ...s, exam: true }));
    try {
      const [res1, res2] = await Promise.allSettled([
        gmFetch('https://mooc1-api.chaoxing.com/exam-ans/exam/phone/examcode'),
        gmFetch('https://mooc1.chaoxing.com/exam-ans/exam/test/examcode/examlist?edition=1&nohead=0&fid=')
      ]);
      const doc1 =
        res1.status === 'fulfilled' ? new DOMParser().parseFromString(res1.value.responseText, 'text/html') : null;
      const doc2 =
        res2.status === 'fulfilled' ? new DOMParser().parseFromString(res2.value.responseText, 'text/html') : null;
      const list1 = doc1 ? extractExams(doc1) : [];
      const list2 = doc2 ? extractExamsFromTable(doc2) : [];
      setRawExams(mergeExams(list1, list2));
    } catch (err) {
      console.error('[考试] 刷新失败:', err);
    } finally {
      setLoadingState((s) => ({ ...s, exam: false }));
    }
  }, [isRealHost]);

  const refreshActivities = useCallback(async () => {
    if (!isRealHost) return;
    setLoadingState((s) => ({ ...s, activities: true }));
    setActivitiesLoadFailed(false);
    try {
      const prev = [...rawActivities];
      const result = await loadActivitiesData({
        previousActivities: prev,
        hadExistingActivities: prev.length > 0,
        onPhase1Ready: (phase1Items) => {
          setRawActivities(phase1Items);
        }
      });
      setRawActivities(result.items);
      setActivitiesIssues(result.issues);
      if (!result.hasReadIssues) {
        setActivitiesFromCache(false);
        if (settings.shortTermCacheEnabled) {
          saveDashboardCache('activities-v2', result.items);
        }
      }
    } catch (err) {
      console.error('[课程任务] 刷新失败:', err);
      setActivitiesLoadFailed(true);
    } finally {
      setLoadingState((s) => ({ ...s, activities: false }));
    }
  }, [isRealHost, rawActivities, settings.shortTermCacheEnabled]);

  const refreshProgress = useCallback(async () => {
    if (!isRealHost) return;
    setLoadingState((s) => ({ ...s, progress: true }));
    try {
      const res = await loadAllCourseProgress();
      setRawProgress(res.items);
      setProgressFromCache(false);
      setProgressLastUpdate(new Date().toLocaleTimeString());
      if (settings.shortTermCacheEnabled && !res.skippedDisabled) {
        saveDashboardCache('progress', res.items);
      }
      if (!settings.zeroTaskSuggestSeen && !tourActive) {
        const hasZero = res.items.some(
          (c) => c.progressTaskCountConfirmed && Number(c.totalTasks) === 0 && !isCourseIgnored(c)
        );
        if (hasZero) setShowZeroTaskModal(true);
      }
    } catch (err) {
      console.error('[课程进度] 刷新失败:', err);
    } finally {
      setLoadingState((s) => ({ ...s, progress: false }));
    }
  }, [isRealHost, settings.shortTermCacheEnabled, settings.zeroTaskSuggestSeen, tourActive]);

  const refreshLightTasks = useCallback(
    async ({ silent = false } = {}) => {
      const now = Date.now();
      if (silent && now - lastLightRefreshRef.current < LIGHT_REFRESH_MIN_INTERVAL) return;
      lastLightRefreshRef.current = now;
      if (isRealHost) {
        await Promise.all([refreshHomework(), refreshExams()]);
      }
      toast.info('已完成轻量同步', {
        description: '已同步最新作业与考试状态'
      });
    },
    [isRealHost, refreshExams, refreshHomework]
  );

  const refreshActiveTab = useCallback(
    async (tabKey) => {
      if (!isRealHost) {
        toast.info(`已刷新${tabKey === 'all' ? '全部待办' : tabKey}`);
        return;
      }
      if (tabKey === 'homework') {
        await refreshHomework();
        const teCourses = rawActivities
          .filter((a) => getRoutedSection(a) === 'homework')
          .map((a) => ({ courseId: a.courseId, clazzId: a.clazzId, courseName: a.courseName }));
        if (teCourses.length) {
          const res = await refreshActivitiesForSpecificCourses({
            coursesList: teCourses,
            previousActivities: rawActivities,
            previousIssues: activitiesIssues,
            taskEngineOnly: true
          });
          setRawActivities(res.items);
          setActivitiesIssues(res.issues);
        }
      } else if (tabKey === 'exam') {
        await refreshExams();
      } else if (tabKey === 'activities') {
        await refreshActivities();
      } else {
        await Promise.all([refreshHomework(), refreshExams()]);
      }
      toast.success('刷新完成');
    },
    [activitiesIssues, isRealHost, rawActivities, refreshActivities, refreshExams, refreshHomework]
  );

  // 初始化数据 & 用户名 & 短时缓存预水合
  useEffect(() => {
    if (!isRealHost) {
      if (!settings.onboardingTourSeen) {
        const t = setTimeout(() => setTourActive(true), 550);
        return () => clearTimeout(t);
      }
      return undefined;
    }

    // 从当前 DOM 先提取一次作业/考试
    const initHw = extractTasks(document);
    if (initHw.length) setRawHomework(initHw);
    const initEx = extractExams(document);
    if (initEx.length) setRawExams(initEx);

    if (settings.shortTermCacheEnabled) {
      const cache = cleanupDashboardCache();
      if (Array.isArray(cache['activities-v2']?.data)) {
        setRawActivities(cache['activities-v2'].data);
        setActivitiesFromCache(true);
      }
      if (Array.isArray(cache.progress?.data)) {
        setRawProgress(cache.progress.data);
        setProgressFromCache(true);
        setProgressLastUpdate(new Date(cache.progress.savedAt).toLocaleTimeString());
      }
    }

    gmFetch('https://i.chaoxing.com/base')
      .then((res) => {
        const match = (res.responseText || '').match(/class="user-name"[^>]*>([^<]+)</);
        if (match?.[1]?.trim()) setUserName(match[1].trim());
      })
      .catch(() => {});

    refreshHomework();
    refreshExams();
    if (!settings.shortTermCacheEnabled || !cleanupDashboardCache()['activities-v2']) {
      refreshActivities();
    }
    if (!settings.shortTermCacheEnabled || !cleanupDashboardCache().progress) {
      refreshProgress();
    }

    if (!settings.onboardingTourSeen) {
      const t = setTimeout(() => setTourActive(true), 550);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [isRealHost]);

  // 定时同步与切回标签页轻量刷新
  useEffect(() => {
    const checkSync = () => {
      const due = isScheduledSyncDueNow(settings);
      if (due) {
        markScheduledSyncTriggered(due.todayKey, due.dueSlots, due.triggeredToday);
        refreshLightTasks({ silent: false });
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        checkSync();
        if (settings.lightRefreshEnabled) {
          refreshLightTasks({ silent: true });
        }
      }
    };
    const timer = setInterval(checkSync, 30000);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [refreshLightTasks, settings]);

  // --- 引导模式数据隔离 ---
  const effectiveHomework = tourActive ? TOUR_DEMO_DATA.homeworkItems : rawHomework;
  const effectiveExams = tourActive ? TOUR_DEMO_DATA.examItems : rawExams;
  const effectiveActivities = tourActive ? TOUR_DEMO_DATA.activitiesItems : rawActivities;
  const effectiveProgress = tourActive ? TOUR_DEMO_DATA.courseProgressItems : rawProgress;

  // --- 过滤与跨栏路由 ---
  const isLocallyDone = useCallback(
    (item, section) => Boolean(localDoneMap[getItemKey(item, section)]),
    [localDoneMap]
  );

  const toggleLocalDone = useCallback(
    (item, section) => {
      const key = getItemKey(item, section);
      const prev = Boolean(localDoneMap[key]);
      const nextMap = { ...localDoneMap };
      if (prev) delete nextMap[key];
      else nextMap[key] = true;
      setLocalDoneMap(nextMap);
      saveLocalDoneMap(nextMap);

      toast(prev ? `已恢复「${item.title}」` : '已本地标为已处理（不影响学习通实际提交）', {
        action: {
          label: '撤销',
          onClick: () => {
            setLocalDoneMap((curr) => {
              const reverted = { ...curr };
              if (prev) reverted[key] = true;
              else delete reverted[key];
              saveLocalDoneMap(reverted);
              return reverted;
            });
          }
        }
      });
    },
    [localDoneMap]
  );

  const homeworkList = useMemo(() => {
    const routedFromAct = effectiveActivities
      .filter((a) => getRoutedSection(a) === 'homework')
      .map((a) => ({ ...a, _sectionType: 'homework' }));
    const base = effectiveHomework.map((h) => ({ ...h, _sectionType: 'homework' }));
    return [...base, ...routedFromAct]
      .filter((item) => {
        void ignoredVersion;
        if (isItemIgnored(item, 'homework')) return false;
        if (isDynamicallyIgnored(item, 'homework', settings)) return false;
        return true;
      })
      .sort((a, b) => {
        const doneA = a.isActivity ? Boolean(a.finished) : !a.uncommitted;
        const doneB = b.isActivity ? Boolean(b.finished) : !b.uncommitted;
        if (doneA !== doneB) return doneA ? 1 : -1;
        return compareTodoItemsByDeadline(a, b);
      });
  }, [effectiveActivities, effectiveHomework, ignoredVersion, settings]);

  const examList = useMemo(() => {
    const routedFromAct = effectiveActivities
      .filter((a) => getRoutedSection(a) === 'exam')
      .map((a) => ({ ...a, _sectionType: 'exam' }));
    const base = effectiveExams.map((e) => ({ ...e, _sectionType: 'exam' }));
    return [...base, ...routedFromAct]
      .filter((item) => {
        void ignoredVersion;
        if (isItemIgnored(item, 'exam')) return false;
        if (isDynamicallyIgnored(item, 'exam', settings)) return false;
        return true;
      })
      .sort((a, b) => {
        const doneA = Boolean(a.finished || a.expired);
        const doneB = Boolean(b.finished || b.expired);
        if (doneA !== doneB) return doneA ? 1 : -1;
        return compareTodoItemsByDeadline(a, b);
      });
  }, [effectiveActivities, effectiveExams, ignoredVersion, settings]);

  const activitiesList = useMemo(() => {
    return effectiveActivities
      .filter((a) => getRoutedSection(a) === 'activities')
      .map((a) => ({ ...a, _sectionType: 'activities' }))
      .filter((item) => {
        void ignoredVersion;
        if (!isOtherTaskVisible(item, settings)) return false;
        if (isItemIgnored(item, 'activities')) return false;
        if (isDynamicallyIgnored(item, 'activities', settings)) return false;
        return true;
      })
      .sort((a, b) => {
        const doneA = Boolean(a.finished || !a.ongoing);
        const doneB = Boolean(b.finished || !b.ongoing);
        if (doneA !== doneB) return doneA ? 1 : -1;
        return compareTodoItemsByDeadline(a, b);
      });
  }, [effectiveActivities, ignoredVersion, settings]);

  const todoList = useMemo(() => {
    const hwTodo = homeworkList.filter((h) => (h.isActivity ? h.ongoing : h.uncommitted));
    const exTodo = examList.filter((e) => !e.finished && !e.expired);
    const actTodo = activitiesList.filter((a) => a.ongoing && !a.finished);
    return [...hwTodo, ...exTodo, ...actTodo]
      .filter((item) => {
        void ignoredVersion;
        if (isItemIgnored(item, 'todo')) return false;
        if (isDynamicallyIgnored(item, 'todo', settings)) return false;
        return true;
      })
      .sort(compareTodoItemsByDeadline);
  }, [activitiesList, examList, homeworkList, ignoredVersion, settings]);

  const progressList = useMemo(() => {
    return effectiveProgress.filter((c) => {
      void ignoredVersion;
      if (isCourseIgnored(c)) return false;
      if (isDynamicallyIgnored(c, 'progress', settings)) return false;
      return true;
    });
  }, [effectiveProgress, ignoredVersion, settings]);

  // 24h 紧急焦点：严格只收录有明确截止时间且剩余 0~24h 的未完成硬性 DDL
  const urgentTasks = useMemo(() => {
    return todoList.filter((item) => {
      if (isLocallyDone(item, 'todo')) return false;
      const deadlineMs = getTaskDeadlineTimestamp(item);
      if (Number.isFinite(deadlineMs)) {
        const remMs = deadlineMs - nowTick;
        return remMs > 0 && remMs <= 24 * 3600 * 1000;
      }
      const remMin = parseTaskRemainingMinutes(item?.leftTime || item?.timeLeft || item?.info || '');
      return Number.isFinite(remMin) && remMin > 0 && remMin <= 24 * 60;
    });
  }, [isLocallyDone, nowTick, todoList]);

  // 临近截止提醒评估
  useEffect(() => {
    const run = () => {
      const res = evaluateDeadlineReminders({
        todoItems: todoList,
        homeworkItems: homeworkList,
        examItems: examList,
        settings,
        prevAlerts: reminderAlerts
      });
      setReminderAlerts(res.alerts);
      setReminderBannerAlerts(res.bannerAlerts);
      setReminderDiagnostics(res.diagnostics);

      const unnotified = res.alerts.filter((a) => !systemNotifiedIdsRef.current.has(a.id));
      if (unnotified.length && settings.deadlineBrowserNotificationEnabled) {
        const sentIds = sendBrowserDeadlineNotification(unnotified, (alert) => {
          openTaskLink(alert.item, alert.source || 'todo', {
            directHomeworkJumpEnabled: settings.directHomeworkJumpEnabled,
            onResolvingChange: setResolvingTaskKey,
            onBlocked: (msg) => toast.error(msg)
          });
          acknowledgeReminderTask(alert.taskKey);
        });
        sentIds.forEach((id) => systemNotifiedIdsRef.current.add(id));
      }
    };
    run();
    const timer = setInterval(run, DEADLINE_REMINDER_CHECK_INTERVAL);
    return () => clearInterval(timer);
  }, [examList, homeworkList, settings, todoList]);

  // 忽略 / 恢复操作
  const requestIgnoreItems = useCallback((items, sectionType, skipConfirm = false) => {
    if (!items?.length) return;
    if (skipConfirm) {
      items.forEach((item) => ignoreItem(item, sectionType));
      setIgnoredVersion((v) => v + 1);
      toast.success(`已忽略 ${items.length} 项`);
      return;
    }
    setConfirmIgnorePayload({ items, sectionType });
  }, []);

  const confirmIgnoreNow = useCallback(() => {
    if (!confirmIgnorePayload) return;
    const { items, sectionType } = confirmIgnorePayload;
    items.forEach((item) => {
      if (sectionType === 'course') ignoreCourse(item);
      else ignoreItem(item, sectionType);
    });
    setConfirmIgnorePayload(null);
    setIgnoredVersion((v) => v + 1);
    toast.success(`已忽略 ${items.length} 项`);
  }, [confirmIgnorePayload]);

  const toggleCourseIgnoreState = useCallback((course) => {
    if (isCourseIgnored(course)) {
      restoreIgnoredByKeys([`course__${course.courseId || ''}__${course.clazzId || course.classId || ''}`]);
      if (isChaoxingHost()) {
        scheduleRestoredCourseActivities([course], (batch) => {
          refreshActivitiesForSpecificCourses({
            coursesList: batch,
            previousActivities: rawActivities,
            previousIssues: activitiesIssues
          }).then((res) => {
            setRawActivities(res.items);
            setActivitiesIssues(res.issues);
          });
        });
      }
    } else {
      ignoreCourse(course);
    }
    setIgnoredVersion((v) => v + 1);
  }, [activitiesIssues, rawActivities]);

  const restoreIgnoredItems = useCallback(
    async (keys) => {
      restoreIgnoredByKeys(keys);
      setIgnoredVersion((v) => v + 1);
      toast.success(`已恢复 ${keys.length} 项`);
      if (isRealHost) {
        const { matched, needFullReload } = await matchCourseKeysForRestore(keys, rawProgress);
        if (matched.length) {
          scheduleRestoredCourseActivities(matched, (batch) => {
            refreshActivitiesForSpecificCourses({
              coursesList: batch,
              previousActivities: rawActivities,
              previousIssues: activitiesIssues
            }).then((res) => {
              setRawActivities(res.items);
              setActivitiesIssues(res.issues);
            });
          });
        } else if (needFullReload) {
          refreshActivities();
        }
      }
    },
    [activitiesIssues, isRealHost, rawActivities, rawProgress, refreshActivities]
  );

  const loadCoursesForIgnoreModal = useCallback(async () => {
    setLoadingAllCourses(true);
    try {
      if (!isRealHost) {
        setAllCoursesList(DEV_MOCK_DATA.courseProgressItems);
      } else {
        const list = await getAllCourses();
        setAllCoursesList(list);
      }
    } finally {
      setLoadingAllCourses(false);
    }
  }, [isRealHost]);

  const handleOpenTask = useCallback(
    (item, sectionType = 'todo') => {
      if (!isRealHost) {
        toast.success(`已直达「${item.title}」`, {
          description: `${item.course || item.courseName} · ${
            item.type === '考试' ? '已自动开启整卷预览' : item.type
          }`
        });
        return;
      }
      openTaskLink(item, sectionType, {
        directHomeworkJumpEnabled: settings.directHomeworkJumpEnabled,
        onResolvingChange: setResolvingTaskKey,
        onBlocked: (msg) => toast.error(msg)
      });
    },
    [isRealHost, settings.directHomeworkJumpEnabled]
  );

  const ignoredCount = useMemo(() => {
    void ignoredVersion;
    return Object.keys(getIgnoredItems()).length;
  }, [ignoredVersion]);

  const zeroTaskCourses = useMemo(() => {
    void ignoredVersion;
    return rawProgress.filter(
      (c) => c.progressTaskCountConfirmed && Number(c.totalTasks) === 0 && !isCourseIgnored(c)
    );
  }, [ignoredVersion, rawProgress]);

  return {
    nowTick,
    userName,
    settings,
    updateSetting,
    resolvedTheme,
    cycleThemeMode,
    setThemeModeExplicit,
    currentView,
    setCurrentView,
    activeTab,
    setActiveTab,
    statusFilter,
    setStatusFilter,
    activitySubType,
    setActivitySubType,
    courseFilter,
    setCourseFilter,
    compactMode,
    setCompactMode,
    cmdkOpen,
    setCmdkOpen,
    settingsOpen,
    setSettingsOpen,
    settingsSection,
    setSettingsSection,
    loadingState,
    activitiesFromCache,
    progressFromCache,
    progressLastUpdate,
    activitiesIssuesText: formatCourseActivityIssues(activitiesIssues),
    activitiesLoadFailed,
    progressEnabled,
    setProgressEnabled: (enabled) => {
      persistProgressEnabled(enabled);
      setProgressEnabledState(enabled);
    },
    progressDelay,
    setProgressDelay: (ms) => {
      const normalized = persistProgressDelay(ms);
      setProgressDelayState(normalized);
      return normalized;
    },
    clearCache: () => {
      clearDashboardCache();
      toast.success('已清除 5 分钟短时缓存');
    },
    homeworkList,
    examList,
    activitiesList,
    todoList,
    progressList,
    urgentTasks,
    rawHomework,
    rawExams,
    rawActivities,
    rawProgress,
    isLocallyDone,
    toggleLocalDone,
    resolvingTaskKey,
    handleOpenTask,
    refreshActiveTab,
    refreshLightTasks,
    refreshActivities,
    refreshProgress,
    reminderAlerts,
    reminderBannerAlerts,
    reminderDiagnostics,
    clearReminderDiagnostics: () => setReminderDiagnostics([]),
    showReminderDialog,
    setShowReminderDialog,
    acknowledgeReminders: () => {
      acknowledgeReminderBatch(reminderAlerts);
      setReminderAlerts([]);
      setShowReminderDialog(false);
    },
    dismissReminderBanner: () => {
      dismissReminderBannerBatch(reminderBannerAlerts);
      setReminderBannerAlerts([]);
    },
    muteReminder: (taskKey) => {
      muteReminderTask(taskKey);
      setReminderAlerts((prev) => prev.filter((a) => a.taskKey !== taskKey));
      setReminderBannerAlerts((prev) => prev.filter((a) => a.taskKey !== taskKey));
    },
    openReminderTask: (alert) => {
      handleOpenTask(alert.item, alert.source || 'todo');
      acknowledgeReminderTask(alert.taskKey);
      setReminderAlerts((prev) => prev.filter((a) => a.taskKey !== alert.taskKey));
    },
    requestBrowserNotification: async () => {
      const res = await requestBrowserNotificationPermission();
      updateSetting('deadlineBrowserNotificationEnabled', res.granted);
      toast[res.granted ? 'success' : 'info'](res.message);
    },
    ignoredVersion,
    ignoredCount,
    confirmIgnorePayload,
    setConfirmIgnorePayload,
    requestIgnoreItems,
    confirmIgnoreNow,
    toggleCourseIgnoreState,
    restoreIgnoredItems,
    allCoursesList,
    loadingAllCourses,
    loadCoursesForIgnoreModal,
    zeroTaskCourses,
    showZeroTaskModal,
    setShowZeroTaskModal,
    hideZeroTaskCourses: (courses) => {
      courses.forEach((c) => ignoreCourse(c));
      updateSetting('zeroTaskSuggestSeen', true);
      setShowZeroTaskModal(false);
      setIgnoredVersion((v) => v + 1);
      toast.success(`已隐藏 ${courses.length} 门无任务点课程`);
    },
    dismissZeroTaskModal: () => {
      updateSetting('zeroTaskSuggestSeen', true);
      setShowZeroTaskModal(false);
    },
    tourActive,
    tourStep,
    setTourStep,
    startTour: () => {
      setTourStep(0);
      setTourActive(true);
    },
    finishTour: () => {
      setTourActive(false);
      updateSetting('onboardingTourSeen', true);
    }
  };
}
