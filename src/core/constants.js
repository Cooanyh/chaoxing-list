export const APP_VERSION = '2.6.0';

export const PROGRESS_ENABLED_KEY = 'chaoxing_progress_enabled';
export const PROGRESS_DELAY_KEY = 'chaoxing_progress_delay';
export const DEFAULT_PROGRESS_DELAY = 500;
export const MIN_PROGRESS_DELAY = 300;
export const MAX_PROGRESS_DELAY = 10000;

export const IGNORE_STORAGE_KEY = 'chaoxing_ignored_items';
export const SETTINGS_STORAGE_KEY = 'chaoxing_list_settings_v1';
export const DASHBOARD_CACHE_STORAGE_KEY = 'chaoxing_list_dashboard_cache_v1';
export const DEADLINE_REMINDER_STORAGE_KEY = 'chaoxing_list_deadline_reminders_v1';
export const SCHEDULED_SYNC_LOG_KEY = 'chaoxing_list_scheduled_sync_log_v1';
export const HOST_THEME_STORAGE_KEY = 'chaoxing_list_host_theme_v1';
export const COURSE_ENC_STORAGE_KEY = 'chaoxing_course_enc';
export const COURSE_PENC_STORAGE_KEY = 'chaoxing_course_pEnc';
export const EXAM_AUTO_PREVIEW_GM_KEY = 'chaoxing_list_exam_auto_preview_v1';

export const DASHBOARD_CACHE_TTL = 5 * 60 * 1000;
export const LIGHT_REFRESH_MIN_INTERVAL = 2 * 60 * 1000;
export const DEADLINE_REMINDER_CHECK_INTERVAL = 30 * 1000;

export const DEADLINE_REMINDER_THRESHOLDS = Object.freeze([
  { key: '12h', label: '12 小时', milliseconds: 12 * 60 * 60 * 1000 },
  { key: '6h', label: '6 小时', milliseconds: 6 * 60 * 60 * 1000 },
  { key: '3h', label: '3 小时', milliseconds: 3 * 60 * 60 * 1000 },
  { key: '30m', label: '30 分钟', milliseconds: 30 * 60 * 1000 }
]);

export const COURSE_IGNORE_PREFIX = 'course__';
export const PRESET_SYNC_TIMES = Object.freeze(['07:00', '08:00', '12:00', '18:00', '21:00', '22:00']);

export const DEFAULT_SETTINGS = Object.freeze({
  ignoreEnabled: false,
  showOtherTasks: false,
  otherTaskTypes: [],
  deadlineReminderEnabled: true,
  deadlineBrowserNotificationEnabled: false,
  shortTermCacheEnabled: true,
  dynamicIgnoreRules: { homework: false, exam: false, activities: false, progress: false },
  settingsHintSeen: false,
  courseIgnoreHintSeen: false,
  themeMode: 'system',
  tabBadgeCountMode: 'pending',
  defaultTaskFilter: 'pending',
  zeroTaskSuggestSeen: false,
  onboardingTourSeen: false,
  directHomeworkJumpEnabled: true,
  examAutoFullPreviewEnabled: true,
  lightRefreshEnabled: true,
  scheduledSyncEnabled: true,
  scheduledSyncTimes: ['08:00', '12:00', '18:00', '21:00']
});

export const CORE_TASK_TYPES = new Set([
  '作业',
  '视频/任务点',
  'AI实践',
  '任务引擎',
  '分组讨论',
  '分组任务',
  '测验',
  '随堂练习',
  '考试'
]);

export const OTHER_TASK_TYPES = [
  '签到',
  '问卷',
  '抢答',
  '通知',
  '投票',
  '直播',
  '评分',
  '拍照',
  '笔记',
  '其他任务'
];

export const URL_HOMEWORK = 'https://mooc1-api.chaoxing.com/work/stu-work#chaoxing-assignment';
export const URL_EXAM = 'https://mooc1-api.chaoxing.com/exam-ans/exam/phone/examcode#chaoxing-assignment';
export const URL_TODO = 'https://mooc1-api.chaoxing.com/work/stu-work#chaoxing-assignment-todo';
export const URL_ACTIVITIES = 'https://mooc1-api.chaoxing.com/work/stu-work#chaoxing-assignment-activities';
export const URL_DASHBOARD = 'https://mooc1-api.chaoxing.com/work/stu-work#chaoxing-dashboard';
export const API_COURSE_LIST = 'https://mooc1-api.chaoxing.com/mycourse/backclazzdata?view=json&mcode=';
