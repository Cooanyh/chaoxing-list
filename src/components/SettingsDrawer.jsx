import React, { useMemo, useRef, useState } from 'react';
import { Drawer } from 'vaul';
import { toast } from 'sonner';
import {
  Bell,
  BookOpen,
  Check,
  Copy,
  Download,
  Filter,
  HelpCircle,
  Palette,
  RefreshCw,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { APP_VERSION, OTHER_TASK_TYPES, PRESET_SYNC_TIMES } from '../core/constants.js';
import {
  exportScriptConfigJson,
  importScriptConfigJson,
  isCourseIgnored,
  isDynamicallyIgnored
} from '../core/storage.js';
import { usePortalContainer } from '../PortalContext.jsx';

const SECTIONS = [
  { key: 'general', label: '常规与外观', icon: Palette },
  { key: 'display', label: '展示与提醒', icon: Bell },
  { key: 'ignore', label: '筛选与忽略', icon: Filter },
  { key: 'sync', label: '同步与备份', icon: RefreshCw },
  { key: 'help', label: '帮助与指南', icon: HelpCircle }
];

function Toggle({ checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked ? 'bg-blue-600' : 'bg-slate-200 dark:bg-neutral-700'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-4.5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

export default function SettingsDrawer({
  open,
  onOpenChange,
  activeSection,
  setActiveSection,
  settings,
  updateSetting,
  setThemeModeExplicit,
  compactMode,
  setCompactMode,
  progressEnabled,
  setProgressEnabled,
  progressDelay,
  setProgressDelay,
  onClearCache,
  reminderDiagnostics,
  onClearReminderDiagnostics,
  onRequestBrowserNotification,
  allCoursesList,
  loadingAllCourses,
  onLoadCourses,
  onToggleCourseIgnore,
  ignoredVersion,
  rawHomework,
  rawExams,
  rawActivities,
  rawProgress,
  onStartTour,
  onConfigImported
}) {
  const { portalContainer } = usePortalContainer();
  const [customTimeInput, setCustomTimeInput] = useState('');
  const [importText, setImportText] = useState('');
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const lastCourseIndexRef = useRef(-1);

  const exportedJson = useMemo(() => {
    void settings;
    void ignoredVersion;
    void progressEnabled;
    void progressDelay;
    return open && activeSection === 'sync' ? exportScriptConfigJson() : '';
  }, [activeSection, ignoredVersion, open, progressDelay, progressEnabled, settings]);

  // 动态忽略预览
  const dynamicPreviewItems = useMemo(() => {
    if (!open || activeSection !== 'ignore') return [];
    const list = [];
    rawHomework.forEach((item) => {
      if (isDynamicallyIgnored(item, 'homework', settings)) list.push({ ...item, _sec: '作业' });
    });
    rawExams.forEach((item) => {
      if (isDynamicallyIgnored(item, 'exam', settings)) list.push({ ...item, _sec: '考试' });
    });
    rawActivities.forEach((item) => {
      if (isDynamicallyIgnored(item, 'activities', settings)) list.push({ ...item, _sec: '课程任务' });
    });
    rawProgress.forEach((item) => {
      if (isDynamicallyIgnored(item, 'progress', settings)) {
        list.push({ title: item.courseName, course: '课程进度 100%', _sec: '课程进度' });
      }
    });
    return list.slice(0, 100);
  }, [activeSection, open, rawActivities, rawExams, rawHomework, rawProgress, settings]);

  const handleAddSyncTime = () => {
    const val = customTimeInput.trim();
    if (!/^\d{2}:\d{2}$/.test(val)) {
      toast.error('请输入 HH:mm 格式时间（如 14:30）');
      return;
    }
    const [hh, mm] = val.split(':').map(Number);
    if (hh > 23 || mm > 59) {
      toast.error('时间范围无效');
      return;
    }
    const next = Array.from(new Set([...(settings.scheduledSyncTimes || []), val])).sort();
    updateSetting('scheduledSyncTimes', next);
    setCustomTimeInput('');
  };

  const togglePresetTime = (time) => {
    const current = settings.scheduledSyncTimes || [];
    const next = current.includes(time) ? current.filter((t) => t !== time) : [...current, time].sort();
    updateSetting('scheduledSyncTimes', next);
  };

  const handleCourseClick = (idx, course, e) => {
    if (e.shiftKey && lastCourseIndexRef.current >= 0) {
      const start = Math.min(lastCourseIndexRef.current, idx);
      const end = Math.max(lastCourseIndexRef.current, idx);
      const targetIgnore = !isCourseIgnored(course);
      for (let i = start; i <= end; i += 1) {
        const c = allCoursesList[i];
        if (c && isCourseIgnored(c) !== targetIgnore) {
          onToggleCourseIgnore(c);
        }
      }
    } else {
      onToggleCourseIgnore(course);
    }
    lastCourseIndexRef.current = idx;
  };

  const handleCopyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportedJson);
      toast.success('已复制配置 JSON 到剪贴板');
    } catch {
      toast.error('复制失败，请手动全选文本框复制');
    }
  };

  const handleImportJson = () => {
    try {
      importScriptConfigJson(importText);
      onConfigImported?.();
      setImportText('');
      toast.success('配置导入成功，已实时生效');
    } catch (err) {
      toast.error(err?.message || '导入失败，请检查 JSON 格式');
    }
  };

  return (
    <Drawer.Portal container={portalContainer || undefined}>
      <Drawer.Overlay className="fixed inset-0 z-40 bg-slate-950/35" />
      <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[86vh] max-w-[860px] flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white text-neutral-900 shadow-2xl outline-none dark:border-neutral-700 dark:bg-[#1A1A1E] dark:text-neutral-100">
        <div className="mx-auto mt-3 mb-2 h-1.5 w-10 shrink-0 rounded-full bg-slate-300 dark:bg-neutral-700" />

        <div className="flex items-center justify-between border-b border-slate-100 px-6 pb-3 dark:border-neutral-800">
          <div>
            <Drawer.Title className="flex items-center gap-2 text-[16px] font-semibold text-slate-900 dark:text-neutral-100">
              <Sliders className="h-4 w-4 text-blue-600" />
              <span>工作台设置中心</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-500 dark:bg-neutral-800 dark:text-neutral-400">
                v{APP_VERSION}
              </span>
            </Drawer.Title>
            <Drawer.Description className="mt-0.5 text-[12px] text-slate-500 dark:text-neutral-400">
              所有更改实时保存至本地 · 支持跨端 JSON 导入导出
            </Drawer.Description>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-neutral-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 桌面双栏 / 移动上下栏 */}
        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          <div className="flex shrink-0 flex-wrap gap-1 border-b border-slate-100 px-4 py-2.5 sm:w-44 sm:flex-col sm:border-r sm:border-b-0 sm:px-3 sm:py-4 dark:border-neutral-800">
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const active = activeSection === sec.key;
              return (
                <button
                  key={sec.key}
                  type="button"
                  onClick={() => {
                    setActiveSection(sec.key);
                    if (sec.key === 'ignore' && allCoursesList.length === 0) {
                      onLoadCourses();
                    }
                  }}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-left text-[12.5px] font-medium transition ${
                    active
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'text-neutral-600 hover:bg-slate-100 dark:text-neutral-300 dark:hover:bg-neutral-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{sec.label}</span>
                </button>
              );
            })}
          </div>

          {/* 内容区 */}
          <div
            data-vaul-no-drag=""
            className="slim-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-4 text-neutral-900 dark:text-neutral-100"
          >
          {activeSection === 'general' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                <div>
                  <div className="text-[13px] font-medium">界面外观主题</div>
                  <div className="text-[12px] text-slate-400">自动联动学习通外层主框架深浅色</div>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-neutral-700 dark:bg-neutral-800">
                  {[
                    { k: 'system', l: '跟随系统' },
                    { k: 'light', l: '浅色' },
                    { k: 'dark', l: '深色' }
                  ].map((opt) => (
                    <button
                      key={opt.k}
                      type="button"
                      onClick={(e) => setThemeModeExplicit(opt.k, e)}
                      className={`rounded-md px-2.5 py-1 text-[12px] transition ${
                        settings.themeMode === opt.k
                          ? 'bg-white font-medium text-blue-600 shadow-2xs dark:bg-neutral-700 dark:text-blue-300'
                          : 'text-slate-600 dark:text-neutral-400'
                      }`}
                    >
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                <div>
                  <div className="text-[13px] font-medium">列表紧凑密度</div>
                  <div className="text-[12px] text-slate-400">任务较多时收紧行高，一屏展示更多待办</div>
                </div>
                <Toggle checked={compactMode} onChange={setCompactMode} />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                <div>
                  <div className="text-[13px] font-medium">作业直达答题页</div>
                  <div className="text-[12px] text-slate-400">点击作业时自动解析 workEnc 直接跳转作答/查看页</div>
                </div>
                <Toggle
                  checked={settings.directHomeworkJumpEnabled}
                  onChange={(v) => updateSetting('directHomeworkJumpEnabled', v)}
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                <div>
                  <div className="text-[13px] font-medium">考试自动整卷预览</div>
                  <div className="text-[12px] text-slate-400">进入考试答题页时自动点击「整卷预览」展开全部题目</div>
                </div>
                <Toggle
                  checked={settings.examAutoFullPreviewEnabled}
                  onChange={(v) => updateSetting('examAutoFullPreviewEnabled', v)}
                />
              </div>
            </div>
          )}

          {activeSection === 'display' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                <div>
                  <div className="text-[13px] font-medium">默认任务筛选</div>
                  <div className="text-[12px] text-slate-400">作业/考试/课程任务 Tab 默认展示范围</div>
                </div>
                <div className="flex gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-neutral-700 dark:bg-neutral-800">
                  {[
                    { k: 'pending', l: '仅未完成' },
                    { k: 'all', l: '显示全部' }
                  ].map((opt) => (
                    <button
                      key={opt.k}
                      type="button"
                      onClick={() => updateSetting('defaultTaskFilter', opt.k)}
                      className={`rounded-md px-2.5 py-1 text-[12px] ${
                        settings.defaultTaskFilter === opt.k
                          ? 'bg-white font-medium text-blue-600 shadow-2xs dark:bg-neutral-700 dark:text-blue-300'
                          : 'text-slate-500'
                      }`}
                    >
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                <div>
                  <div className="text-[13px] font-medium">Tab 徽标计数口径</div>
                  <div className="text-[12px] text-slate-400">控制首页标签页旁的数字显示未完成数或总任务数</div>
                </div>
                <div className="flex gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-neutral-700 dark:bg-neutral-800">
                  {[
                    { k: 'pending', l: '未完成' },
                    { k: 'all', l: '全部' }
                  ].map((opt) => (
                    <button
                      key={opt.k}
                      type="button"
                      onClick={() => updateSetting('tabBadgeCountMode', opt.k)}
                      className={`rounded-md px-2.5 py-1 text-[12px] ${
                        settings.tabBadgeCountMode === opt.k
                          ? 'bg-white font-medium text-blue-600 shadow-2xs dark:bg-neutral-700 dark:text-blue-300'
                          : 'text-slate-500'
                      }`}
                    >
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>

              {/* 其他任务配置 */}
              <div className="rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[13px] font-medium">显示全部「其他任务」</div>
                    <div className="text-[12px] text-slate-400">关闭时仅显示核心任务，或下方单独勾选特定类型</div>
                  </div>
                  <Toggle
                    checked={settings.showOtherTasks}
                    onChange={(v) => updateSetting('showOtherTasks', v)}
                  />
                </div>
                {!settings.showOtherTasks && (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-neutral-800">
                    {OTHER_TASK_TYPES.map((type) => {
                      const active = (settings.otherTaskTypes || []).includes(type);
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => {
                            const cur = settings.otherTaskTypes || [];
                            const next = active ? cur.filter((t) => t !== type) : [...cur, type];
                            updateSetting('otherTaskTypes', next);
                          }}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11.5px] transition ${
                            active
                              ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 text-slate-600 dark:border-neutral-700 dark:text-neutral-400'
                          }`}
                        >
                          {active && <Check className="h-3 w-3" />}
                          <span>{type}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 临近提醒 */}
              <div className="rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[13px] font-medium">页面内临近截止提醒（12h / 6h / 3h / 30m）</div>
                    <div className="text-[12px] text-slate-400">分阶段提醒未完成且未忽略的待办任务</div>
                  </div>
                  <Toggle
                    checked={settings.deadlineReminderEnabled}
                    onChange={(v) => updateSetting('deadlineReminderEnabled', v)}
                  />
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-neutral-800">
                  <div>
                    <div className="text-[12.5px] font-medium">浏览器系统桌面通知</div>
                    <div className="text-[11.5px] text-slate-400">需浏览器授予本站通知权限</div>
                  </div>
                  <button
                    type="button"
                    onClick={onRequestBrowserNotification}
                    className={`rounded-lg px-3 py-1 text-[12px] font-medium ${
                      settings.deadlineBrowserNotificationEnabled
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200'
                    }`}
                  >
                    {settings.deadlineBrowserNotificationEnabled ? '已开启（点击检查）' : '申请开启通知'}
                  </button>
                </div>

                <div className="mt-3 border-t border-slate-100 pt-2.5 dark:border-neutral-800">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setShowDiagnostics((v) => !v)}
                      className="text-[11.5px] font-medium text-slate-500 hover:text-slate-800 dark:text-neutral-400 dark:hover:text-neutral-200"
                    >
                      {showDiagnostics ? '收起' : '查看'}提醒跳过原因诊断（{reminderDiagnostics.length} 条）
                    </button>
                    {showDiagnostics && reminderDiagnostics.length > 0 && (
                      <button
                        type="button"
                        onClick={onClearReminderDiagnostics}
                        className="text-[11px] text-slate-400 hover:text-red-500 dark:text-neutral-500"
                      >
                        清空记录
                      </button>
                    )}
                  </div>
                  {showDiagnostics && (
                    <div className="slim-scroll mt-2 max-h-40 space-y-1.5 overflow-y-auto rounded-lg bg-slate-50 p-2.5 text-[11px] dark:bg-neutral-900">
                      {reminderDiagnostics.length === 0 ? (
                        <div className="text-slate-400">暂无跳过诊断记录</div>
                      ) : (
                        reminderDiagnostics.map((d, idx) => (
                          <div key={`${d.taskKey}-${idx}`} className="flex justify-between gap-2 text-slate-600 dark:text-neutral-300">
                            <span className="truncate font-medium">{d.title}</span>
                            <span className="shrink-0 text-slate-400">{d.reason}</span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeSection === 'ignore' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                <div>
                  <div className="text-[13px] font-medium">显示列表行内忽略按钮</div>
                  <div className="text-[12px] text-slate-400">开启后悬停任务行可快速单条忽略</div>
                </div>
                <Toggle checked={settings.ignoreEnabled} onChange={(v) => updateSetting('ignoreEnabled', v)} />
              </div>

              {/* 按课程忽略（支持 Shift 区间连选） */}
              <div className="rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <div className="text-[13px] font-medium">按课程忽略（支持 Shift 区间连选）</div>
                    <div className="text-[11.5px] text-slate-400">已忽略课程将跳过所有抓取请求以节省资源</div>
                  </div>
                  <button
                    type="button"
                    onClick={onLoadCourses}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11.5px] text-slate-600 hover:bg-slate-50 dark:border-neutral-700 dark:text-neutral-300"
                  >
                    <RefreshCw className={`h-3 w-3 ${loadingAllCourses ? 'animate-spin' : ''}`} />
                    <span>刷新课程</span>
                  </button>
                </div>
                <div className="slim-scroll max-h-44 space-y-1 overflow-y-auto">
                  {allCoursesList.length === 0 ? (
                    <div className="py-4 text-center text-[12px] text-slate-400">
                      {loadingAllCourses ? '正在加载课程列表...' : '点击右上角刷新课程'}
                    </div>
                  ) : (
                    allCoursesList.map((c, idx) => {
                      const ignored = isCourseIgnored(c);
                      return (
                        <button
                          key={`${c.courseId}_${c.clazzId}`}
                          type="button"
                          onClick={(e) => handleCourseClick(idx, c, e)}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition ${
                            ignored
                              ? 'bg-amber-50/70 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300'
                              : 'hover:bg-slate-50 dark:hover:bg-neutral-800/60'
                          }`}
                        >
                          <span className="truncate">{c.courseName}</span>
                          <span className="shrink-0 text-[11px] font-medium">
                            {ignored ? '已忽略（点击恢复）' : '点击忽略'}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* 动态自动忽略规则 */}
              <div className="rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                <div className="text-[13px] font-medium">动态自动忽略已完成或已过期内容</div>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {[
                    { k: 'homework', l: '已完成作业' },
                    { k: 'exam', l: '已结束/已完成考试' },
                    { k: 'activities', l: '已结束课程任务' },
                    { k: 'progress', l: '100% 完成课程' }
                  ].map((rule) => (
                    <label
                      key={rule.k}
                      className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-[12px] dark:border-neutral-800"
                    >
                      <span>{rule.l}</span>
                      <Toggle
                        checked={Boolean(settings.dynamicIgnoreRules?.[rule.k])}
                        onChange={(v) =>
                          updateSetting('dynamicIgnoreRules', {
                            ...(settings.dynamicIgnoreRules || {}),
                            [rule.k]: v
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
                <div className="mt-2.5 text-[11.5px] text-slate-500 dark:text-neutral-400">
                  当前规则命中预览：共 <span className="font-mono font-semibold">{dynamicPreviewItems.length}</span> 项将被自动隐藏
                </div>
                {dynamicPreviewItems.length > 0 && (
                  <div className="slim-scroll mt-2 max-h-36 space-y-1 overflow-y-auto rounded-lg bg-slate-50 p-2 dark:bg-neutral-900">
                    {dynamicPreviewItems.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 text-[11.5px]">
                        <span className="truncate text-slate-700 dark:text-neutral-300">{item.title}</span>
                        <span className="shrink-0 rounded bg-slate-200/70 px-1.5 py-0.2 text-[10.5px] text-slate-500 dark:bg-neutral-800 dark:text-neutral-400">
                          {item._sec}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeSection === 'sync' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                <div>
                  <div className="text-[13px] font-medium">切回标签页轻量刷新（2 分钟防抖）</div>
                  <div className="text-[12px] text-slate-400">仅同步作业与考试，不触发课程任务重接口</div>
                </div>
                <Toggle
                  checked={settings.lightRefreshEnabled}
                  onChange={(v) => updateSetting('lightRefreshEnabled', v)}
                />
              </div>

              <div className="rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[13px] font-medium">每日定时自动同步</div>
                    <div className="text-[12px] text-slate-400">在指定时间点自动执行一次轻量同步</div>
                  </div>
                  <Toggle
                    checked={settings.scheduledSyncEnabled}
                    onChange={(v) => updateSetting('scheduledSyncEnabled', v)}
                  />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-neutral-800">
                  {Array.from(new Set([...PRESET_SYNC_TIMES, ...(settings.scheduledSyncTimes || [])]))
                    .sort()
                    .map((t) => {
                      const active = (settings.scheduledSyncTimes || []).includes(t);
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => togglePresetTime(t)}
                          className={`rounded-full border px-2.5 py-0.5 font-mono text-[11.5px] transition ${
                            active
                              ? 'border-blue-300 bg-blue-50 font-medium text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 text-slate-500 dark:border-neutral-700 dark:text-neutral-400'
                          }`}
                        >
                          {t}
                        </button>
                      );
                    })}
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={customTimeInput}
                      onChange={(e) => setCustomTimeInput(e.target.value)}
                      placeholder="14:30"
                      className="h-6 w-16 rounded border border-slate-200 px-1.5 font-mono text-[11.5px] dark:border-neutral-700 dark:bg-neutral-900"
                    />
                    <button
                      type="button"
                      onClick={handleAddSyncTime}
                      className="rounded bg-slate-100 px-2 py-0.5 text-[11.5px] hover:bg-slate-200 dark:bg-neutral-800"
                    >
                      添加
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                  <div>
                    <div className="text-[13px] font-medium">课程进度查询</div>
                    <div className="text-[11.5px] text-slate-400">关闭后不请求统计接口</div>
                  </div>
                  <Toggle checked={progressEnabled} onChange={setProgressEnabled} />
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                  <div>
                    <div className="text-[13px] font-medium">单课请求间隔 (ms)</div>
                    <div className="text-[11.5px] text-slate-400">300–10000ms 防风控</div>
                  </div>
                  <input
                    type="number"
                    min={300}
                    max={10000}
                    step={100}
                    value={progressDelay}
                    onChange={(e) => setProgressDelay(e.target.value)}
                    className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-right font-mono text-[12px] dark:border-neutral-700 dark:bg-neutral-900"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                <div>
                  <div className="text-[13px] font-medium">5 分钟短时缓存</div>
                  <div className="text-[12px] text-slate-400">刷新页面时优先秒开展示近期缓存</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClearCache}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11.5px] text-slate-600 hover:bg-slate-50 dark:border-neutral-700 dark:text-neutral-300"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>清缓存</span>
                  </button>
                  <Toggle
                    checked={settings.shortTermCacheEnabled}
                    onChange={(v) => updateSetting('shortTermCacheEnabled', v)}
                  />
                </div>
              </div>

              {/* JSON 备份与迁移 */}
              <div className="rounded-xl border border-slate-100 p-3.5 dark:border-neutral-800">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[13px] font-medium">配置导出 / 导入（JSON）</span>
                  <button
                    type="button"
                    onClick={handleCopyExport}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-[11.5px] font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
                  >
                    <Copy className="h-3 w-3" />
                    <span>复制当前配置</span>
                  </button>
                </div>
                <textarea
                  readOnly
                  value={exportedJson}
                  rows={3}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2 font-mono text-[11px] text-slate-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300"
                />
                <div className="mt-2.5 flex gap-2">
                  <textarea
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder="粘贴导出的 JSON 配置到这里..."
                    rows={2}
                    className="flex-1 rounded-lg border border-slate-200 bg-white p-2 font-mono text-[11px] dark:border-neutral-700 dark:bg-neutral-900"
                  />
                  <button
                    type="button"
                    onClick={handleImportJson}
                    className="inline-flex shrink-0 items-center gap-1 self-end rounded-lg bg-blue-600 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-blue-700"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>导入</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeSection === 'help' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-blue-200/70 bg-blue-50/50 p-4 dark:border-blue-900/60 dark:bg-blue-950/30">
                <div>
                  <div className="text-[13.5px] font-semibold text-slate-900 dark:text-neutral-100">6 步聚光灯新手引导</div>
                  <div className="mt-0.5 text-[12px] text-slate-500 dark:text-neutral-400">
                    使用模拟数据高亮介绍顶栏、KPI、工作台、紧急焦点与课程进度
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    setTimeout(onStartTour, 260);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-[12.5px] font-medium text-white hover:bg-blue-700"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>重看新手引导</span>
                </button>
              </div>

              <div className="rounded-xl border border-slate-100 p-4 dark:border-neutral-800">
                <div className="mb-2 text-[13px] font-semibold">快捷键速览</div>
                <div className="grid grid-cols-2 gap-2 text-[12px] text-slate-600 dark:text-neutral-300">
                  <div><kbd className="rounded border px-1.5 py-0.5 font-mono text-[11px]">Ctrl/Cmd + K</kbd> 全局检索</div>
                  <div><kbd className="rounded border px-1.5 py-0.5 font-mono text-[11px]">↑ / ↓</kbd> 移动列表选中项</div>
                  <div><kbd className="rounded border px-1.5 py-0.5 font-mono text-[11px]">Enter</kbd> / 双击 直达任务</div>
                  <div><kbd className="rounded border px-1.5 py-0.5 font-mono text-[11px]">Esc</kbd> 清除课程筛选</div>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-100 p-4 text-[12px] text-slate-600 dark:border-neutral-800 dark:text-neutral-300">
                <div className="text-[13px] font-semibold text-slate-900 dark:text-neutral-100">常见问题 Q&A</div>
                <p><strong>1. 本地打勾标记会影响学习通吗？</strong> 不会，仅用于个人本地待办整理，支持随时撤销。</p>
                <p><strong>2. 为什么部分讨论/问卷提示弹窗被拦截？</strong> 请在浏览器地址栏右侧允许当前站点的弹出式窗口。</p>
                <p><strong>3. 出现「读取不完整」怎么办？</strong> 脚本已自动降速并保留旧数据，点击「重试读取」或忽略已结课课程即可。</p>
              </div>
            </div>
          )}
          </div>
        </div>
      </Drawer.Content>
    </Drawer.Portal>
  );
}
