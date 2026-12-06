import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import * as Popover from '@radix-ui/react-popover';
import {
  AlertTriangle,
  Ban,
  Check,
  ChevronDown,
  Filter,
  Loader2,
  Maximize2,
  RefreshCw,
  X
} from 'lucide-react';
import { getTaskDisplayTimes } from '../core/parsers.js';
import { getResolvingKey } from '../core/directJump.js';
import { getItemKey } from '../core/storage.js';
import { usePortalContainer } from '../PortalContext.jsx';

const SPRING_TAB = { type: 'spring', stiffness: 380, damping: 32, mass: 0.9 };

const BADGE_STYLE = {
  red: 'border-red-200 bg-red-50 text-red-600 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-400',
  orange: 'border-orange-200 bg-orange-50 text-orange-600 dark:border-orange-900/60 dark:bg-orange-950/50 dark:text-orange-400',
  amber: 'border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-400',
  green: 'border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-400',
  blue: 'border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-400'
};

const DOT_STYLE = {
  red: 'bg-red-500',
  blue: 'bg-blue-500',
  green: 'bg-emerald-500',
  gray: 'bg-slate-300 dark:bg-neutral-600'
};

const getToneForItem = (item, isUrgent) => {
  if (item.type === '考试') return { badge: 'red', dot: isUrgent ? 'red' : 'blue' };
  if (item.type === '分组讨论' || item.type === '分组任务') return { badge: 'orange', dot: isUrgent ? 'red' : 'green' };
  if (item.type === '随堂练习' || item.type === '测验') return { badge: 'amber', dot: isUrgent ? 'red' : 'blue' };
  if (item.type === '问卷' || item.type === '签到') return { badge: 'green', dot: 'green' };
  return { badge: 'blue', dot: isUrgent ? 'red' : 'blue' };
};

const isItemCompletedOnServer = (item, section) => {
  if (section === 'homework') return item.isActivity ? item.finished : !item.uncommitted;
  if (section === 'exam') return Boolean(item.finished || item.expired);
  if (section === 'activities') return Boolean(item.finished || !item.ongoing);
  return Boolean(item.finished);
};

export default function TaskPanel({
  nowTick,
  activeTab,
  setActiveTab,
  statusFilter,
  setStatusFilter,
  activitySubType,
  setActivitySubType,
  courseFilter,
  setCourseFilter,
  compactMode,
  tabBadgeCountMode,
  ignoreEnabled,
  todoList,
  homeworkList,
  examList,
  activitiesList,
  isLocallyDone,
  toggleLocalDone,
  resolvingTaskKey,
  onOpenTask,
  onIgnoreItem,
  onRefreshTab,
  onOpenDetailView,
  selectedId,
  setSelectedId,
  activitiesIssuesText,
  activitiesLoadFailed,
  onRetryActivities,
  isRefreshingTab
}) {
  const { portalContainer } = usePortalContainer();
  const [coursePopoverOpen, setCoursePopoverOpen] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState(() => new Set(['far']));
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [taskListRef] = useAutoAnimate({ duration: 200 });

  const currentSection = activeTab === 'all' ? 'todo' : activeTab;

  const baseList = useMemo(() => {
    if (activeTab === 'homework') return homeworkList;
    if (activeTab === 'exam') return examList;
    if (activeTab === 'activities') return activitiesList;
    return todoList;
  }, [activeTab, activitiesList, examList, homeworkList, todoList]);

  // 动态生成课程任务二级分类胶囊（按数量降序）
  const activitySubTypes = useMemo(() => {
    if (activeTab !== 'activities') return [];
    const counts = new Map();
    activitiesList.forEach((item) => {
      const t = item.type || '其他任务';
      counts.set(t, (counts.get(t) || 0) + 1);
    });
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    return [{ label: '全部', count: activitiesList.length }, ...sorted.map(([label, count]) => ({ label, count }))];
  }, [activeTab, activitiesList]);

  const allCourseNames = useMemo(() => {
    const names = new Set();
    [...todoList, ...homeworkList, ...examList, ...activitiesList].forEach((i) => {
      const c = i.course || i.courseName;
      if (c) names.add(c);
    });
    return [...names];
  }, [activitiesList, examList, homeworkList, todoList]);

  const filteredTasks = useMemo(() => {
    return baseList.filter((item) => {
      const cName = item.course || item.courseName || '';
      if (courseFilter && cName !== courseFilter) return false;
      if (activeTab === 'activities' && activitySubType !== '全部' && item.type !== activitySubType) return false;
      if (activeTab !== 'all') {
        const done = isItemCompletedOnServer(item, currentSection) || isLocallyDone(item, currentSection);
        if (statusFilter === 'pending' && done) return false;
        if (statusFilter === 'done' && !done) return false;
      } else if (statusFilter === 'pending' && isLocallyDone(item, 'todo')) {
        return false;
      }
      return true;
    });
  }, [activeTab, activitySubType, baseList, courseFilter, currentSection, isLocallyDone, statusFilter]);

  const pagedTasks = useMemo(() => filteredTasks.slice(0, visibleLimit), [filteredTasks, visibleLimit]);

  const groupedTasks = useMemo(() => {
    const groups = [
      { key: 'urgent', label: '24 小时内 · 紧急焦点', urgent: true, rows: [] },
      { key: 'week', label: '本周截止', urgent: false, rows: [] },
      { key: 'month', label: '本月安排', urgent: false, rows: [] },
      { key: 'far', label: '远期 / 无明确截止（点击展开）', urgent: false, rows: [] },
      { key: 'done', label: '已完成 / 已截止', urgent: false, rows: [] }
    ];
    for (const item of pagedTasks) {
      const times = getTaskDisplayTimes(item, nowTick);
      const localDone = isLocallyDone(item, currentSection);
      const serverDone = isItemCompletedOnServer(item, currentSection);
      if (localDone || serverDone || (Number.isFinite(times.secLeft) && times.secLeft < 0)) {
        groups[4].rows.push({ item, times, localDone, serverDone });
      } else if (Number.isFinite(times.secLeft) && times.secLeft <= 24 * 3600) {
        groups[0].rows.push({ item, times, localDone, serverDone });
      } else if (Number.isFinite(times.secLeft) && times.secLeft <= 7 * 24 * 3600) {
        groups[1].rows.push({ item, times, localDone, serverDone });
      } else if (Number.isFinite(times.secLeft) && times.secLeft <= 30 * 24 * 3600) {
        groups[2].rows.push({ item, times, localDone, serverDone });
      } else {
        groups[3].rows.push({ item, times, localDone, serverDone });
      }
    }
    return groups.filter((g) => g.rows.length > 0);
  }, [currentSection, isLocallyDone, nowTick, pagedTasks]);

  const counts = useMemo(() => {
    const pendingOnly = tabBadgeCountMode !== 'all';
    const hw = pendingOnly ? homeworkList.filter((i) => !isItemCompletedOnServer(i, 'homework')).length : homeworkList.length;
    const ex = pendingOnly ? examList.filter((i) => !isItemCompletedOnServer(i, 'exam')).length : examList.length;
    const act = pendingOnly
      ? activitiesList.filter((i) => !isItemCompletedOnServer(i, 'activities')).length
      : activitiesList.length;
    const td = todoList.filter((i) => !isLocallyDone(i, 'todo')).length;
    return { all: td, homework: hw, exam: ex, activities: act };
  }, [activitiesList, examList, homeworkList, isLocallyDone, tabBadgeCountMode, todoList]);

  const TABS = [
    { key: 'all', label: '待办', count: counts.all },
    { key: 'homework', label: '作业', count: counts.homework },
    { key: 'exam', label: '考试', count: counts.exam },
    { key: 'activities', label: '课程任务', count: counts.activities }
  ];

  const toggleGroup = (key) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div
      data-tour-step="3"
      className="flex flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs dark:border-neutral-800 dark:bg-[#18181B]"
    >
      {/* 头部工具栏 */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-neutral-800/80">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center gap-1" role="tablist" aria-label="任务分类">
            {TABS.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-tab-key={tab.key}
                  onClick={() => {
                    setActiveTab(tab.key);
                    setVisibleLimit(60);
                  }}
                  className={`relative z-10 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                    active
                      ? 'text-blue-700 dark:text-blue-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-neutral-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="active-tab-pill"
                      transition={SPRING_TAB}
                      className="absolute inset-0 -z-10 rounded-lg border border-blue-200/80 bg-blue-50/90 dark:border-blue-800/70 dark:bg-blue-950/60"
                    />
                  )}
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 font-mono text-[11px] tabular-nums ${
                      active
                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/70 dark:text-blue-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-neutral-800 dark:text-neutral-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <Popover.Root open={coursePopoverOpen} onOpenChange={setCoursePopoverOpen}>
            <Popover.Trigger asChild>
              <button
                id="btn-course-popover"
                type="button"
                className={`inline-flex h-7 max-w-[170px] items-center gap-1.5 rounded-lg border px-2.5 text-[12px] transition ${
                  courseFilter
                    ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800/70 dark:text-neutral-300'
                }`}
              >
                <Filter className="h-3 w-3 shrink-0" />
                <span className="truncate">{courseFilter || '全部课程'}</span>
                <ChevronDown className="h-3 w-3 shrink-0 opacity-60" />
              </button>
            </Popover.Trigger>
            <Popover.Portal container={portalContainer || undefined}>
              <Popover.Content
                align="start"
                sideOffset={6}
                className="z-50 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-neutral-700 dark:bg-[#1A1A1E]"
              >
                <button
                  type="button"
                  onClick={() => {
                    setCourseFilter(null);
                    setCoursePopoverOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12px] text-slate-700 hover:bg-slate-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
                >
                  <span>全部课程 ({allCourseNames.length})</span>
                  {!courseFilter && <Check className="h-3.5 w-3.5 text-blue-600" />}
                </button>
                <div className="my-1 h-px bg-slate-100 dark:bg-neutral-800" />
                <div className="slim-scroll max-h-60 overflow-y-auto">
                  {allCourseNames.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        setCourseFilter(name);
                        setCoursePopoverOpen(false);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] text-slate-700 hover:bg-slate-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
                    >
                      <span className="truncate">{name}</span>
                      {courseFilter === name && <Check className="h-3.5 w-3.5 shrink-0 text-blue-600" />}
                    </button>
                  ))}
                </div>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>

          {courseFilter && (
            <button
              type="button"
              onClick={() => setCourseFilter(null)}
              className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11.5px] text-slate-500 hover:bg-slate-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
            >
              <X className="h-3 w-3" />
              <span>清除</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {activeTab !== 'all' && (
            <div className="hidden items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11.5px] sm:flex dark:border-neutral-700 dark:bg-neutral-800/70">
              {[
                { key: 'pending', label: '未完成' },
                { key: 'all', label: '全部' },
                { key: 'done', label: '已完成' }
              ].map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setStatusFilter(s.key)}
                  className={`rounded-md px-2 py-0.5 transition ${
                    statusFilter === s.key
                      ? 'bg-white font-medium text-slate-800 shadow-2xs dark:bg-neutral-700 dark:text-neutral-100'
                      : 'text-slate-500 hover:text-slate-800 dark:text-neutral-400'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => onRefreshTab(activeTab)}
            title="刷新当前列表"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshingTab ? 'animate-spin text-blue-600' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => onOpenDetailView(currentSection)}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[12px] font-medium text-slate-600 transition hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
          >
            <Maximize2 className="h-3 w-3" />
            <span>全屏</span>
          </button>
        </div>
      </div>

      {/* 课程任务二级类型胶囊条 */}
      {activeTab === 'activities' && activitySubTypes.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-slate-50/60 px-4 py-2 dark:border-neutral-800/80 dark:bg-neutral-900/40">
          {activitySubTypes.map((sub) => {
            const active = activitySubType === sub.label;
            return (
              <button
                key={sub.label}
                type="button"
                onClick={() => setActivitySubType(sub.label)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11.5px] transition ${
                  active
                    ? 'border-blue-300 bg-blue-50 font-medium text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'
                }`}
              >
                <span>{sub.label}</span>
                <span className="font-mono text-[10.5px] tabular-nums opacity-75">{sub.count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* 课程任务异常/限流横幅 */}
      {(activitiesIssuesText || activitiesLoadFailed) && activeTab === 'activities' && (
        <div
          className={`flex items-center justify-between gap-2 border-b px-4 py-2 text-[12px] ${
            activitiesLoadFailed
              ? 'border-red-200 bg-red-50/80 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
              : 'border-amber-200 bg-amber-50/80 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300'
          }`}
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {activitiesLoadFailed ? '课程任务加载失败，请检查网络后重试' : activitiesIssuesText}
            </span>
          </span>
          <button
            type="button"
            onClick={onRetryActivities}
            className="shrink-0 rounded-md border border-current/25 px-2 py-0.5 text-[11px] font-medium hover:bg-black/5 dark:hover:bg-white/10"
          >
            重试读取
          </button>
        </div>
      )}

      {/* 限高独立滚动 + 吸顶可折叠分组 */}
      <div ref={taskListRef} className="slim-scroll max-h-[calc(100vh-215px)] min-h-[400px] overflow-y-auto">
        {groupedTasks.length === 0 ? (
          <div className="py-12 text-center text-[13px] text-slate-400">当前筛选下暂无任务</div>
        ) : (
          groupedTasks.map((group) => {
            const collapsed = collapsedGroups.has(group.key);
            return (
              <div key={group.key}>
                <button
                  type="button"
                  data-group-toggle={group.key}
                  onClick={() => toggleGroup(group.key)}
                  className="sticky top-0 z-10 flex w-full items-center justify-between border-b border-slate-100 bg-slate-50/95 px-4 py-1.5 text-left text-[12px] font-semibold text-neutral-600 hover:text-neutral-900 dark:border-neutral-800 dark:bg-neutral-900/95 dark:text-neutral-300 dark:hover:text-neutral-100"
                >
                  <span className="flex items-center gap-1.5">
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${collapsed ? '-rotate-90' : ''}`} />
                    <span className={group.urgent ? 'text-red-600 dark:text-red-400' : ''}>{group.label}</span>
                  </span>
                  <span className="font-mono text-[11.5px] tabular-nums text-neutral-500 dark:text-neutral-400">{group.rows.length}</span>
                </button>

                {!collapsed &&
                  group.rows.map(({ item, times, localDone, serverDone }) => {
                    const rowKey = getItemKey(item, currentSection);
                    const done = localDone || serverDone;
                    const isUrgent = !done && Number.isFinite(times.secLeft) && times.secLeft > 0 && times.secLeft <= 24 * 3600;
                    const tone = getToneForItem(item, isUrgent);
                    const selected = selectedId === rowKey;
                    const isResolving = resolvingTaskKey === getResolvingKey(item, currentSection);
                    const courseName = item.course || item.courseName || '';

                    return (
                      <div
                        key={rowKey}
                        data-task-id={rowKey}
                        onClick={() => setSelectedId(rowKey)}
                        onDoubleClick={() => onOpenTask(item, currentSection)}
                        className={`group flex cursor-pointer items-center justify-between gap-3 border-b border-slate-100/90 px-4 transition-colors last:border-b-0 dark:border-neutral-800/70 ${
                          compactMode ? 'py-2' : 'py-3'
                        } ${
                          selected
                            ? 'bg-blue-50/45 dark:bg-blue-950/25'
                            : 'hover:bg-slate-50/80 dark:hover:bg-neutral-800/40'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleLocalDone(item, currentSection);
                            }}
                            title="仅本地标记已处理，不影响学习通实际提交"
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition ${
                              done
                                ? 'border-slate-400 bg-slate-400 text-white dark:border-neutral-600 dark:bg-neutral-600'
                                : 'border-slate-300 hover:border-blue-500 dark:border-neutral-600'
                            }`}
                          >
                            {done ? (
                              <Check className="h-2.5 w-2.5" />
                            ) : (
                              <span className={`h-1.5 w-1.5 rounded-full ${DOT_STYLE[tone.dot]}`} />
                            )}
                          </button>

                          <div className="flex min-w-0 items-baseline gap-1.5">
                            <span
                              title={item.title}
                              className={`truncate text-[13.5px] font-medium ${
                                done
                                  ? 'text-neutral-400 line-through dark:text-neutral-500'
                                  : 'text-neutral-900 dark:text-neutral-100'
                              }`}
                            >
                              {item.title}
                            </span>
                            {courseName && (
                              <span
                                title={courseName}
                                className="hidden shrink-0 truncate text-[12.5px] text-neutral-600 sm:inline sm:max-w-[200px] dark:text-neutral-300"
                              >
                                · {courseName}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5">
                          {times.absoluteText && (
                            <span className="hidden font-mono text-[12px] tabular-nums text-neutral-600 md:inline dark:text-neutral-300">
                              {times.absoluteText}
                            </span>
                          )}
                          <span
                            className={`font-mono text-[12px] tabular-nums ${
                              isUrgent ? 'font-semibold text-red-600 dark:text-red-400' : 'text-neutral-700 dark:text-neutral-200'
                            }`}
                          >
                            {times.relativeText}
                          </span>
                          <span className={`rounded-md border px-2 py-0.5 text-[11.5px] font-medium ${BADGE_STYLE[tone.badge]}`}>
                            {item.type || '任务'}
                          </span>
                          {ignoreEnabled && (
                            <button
                              type="button"
                              title="忽略此条任务"
                              onClick={(e) => {
                                e.stopPropagation();
                                onIgnoreItem([item], currentSection);
                              }}
                              className="rounded-md p-1 text-slate-400 opacity-0 transition group-hover:opacity-100 hover:bg-slate-100 hover:text-red-500 dark:hover:bg-neutral-800"
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isResolving}
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenTask(item, currentSection);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11.5px] font-medium text-slate-600 transition hover:border-blue-500 hover:text-blue-600 disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:border-blue-500 dark:hover:text-blue-400"
                          >
                            {isResolving && <Loader2 className="h-3 w-3 animate-spin" />}
                            <span>直达</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            );
          })
        )}

        {filteredTasks.length > visibleLimit && (
          <div className="border-t border-slate-100 py-2.5 text-center dark:border-neutral-800">
            <button
              type="button"
              onClick={() => setVisibleLimit((v) => v + 60)}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-1 text-[12px] font-medium text-slate-600 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
            >
              加载更多（剩余 {filteredTasks.length - visibleLimit} 项）
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
