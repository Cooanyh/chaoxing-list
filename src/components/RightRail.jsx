import React, { useMemo, useRef, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { BarChart2, Bell, RefreshCw, RotateCcw } from 'lucide-react';
import { COURSE_IGNORE_PREFIX } from '../core/constants.js';
import { formatClockHMS, getTaskDisplayTimes } from '../core/parsers.js';
import { getIgnoredItems } from '../core/storage.js';
import CourseProgressHoverPopover from './CourseProgressHoverPopover.jsx';

const getProgressBarColor = (pct, isEmpty) => {
  if (isEmpty) return 'bg-slate-300 dark:bg-neutral-600';
  if (pct >= 100) return 'bg-emerald-500';
  if (pct < 50) return 'bg-red-500';
  if (pct < 80) return 'bg-amber-500';
  return 'bg-[#2563EB]';
};

export default function RightRail({
  nowTick,
  urgentTasks,
  progressList,
  homeworkList,
  examList,
  activitiesList,
  progressFromCache,
  loadingProgress,
  progressEnabled,
  courseFilter,
  setCourseFilter,
  onOpenTask,
  onOpenDetailView,
  onRefreshProgress,
  onRestoreIgnored,
  ignoredVersion
}) {
  const [onlyInProgress, setOnlyInProgress] = useState(false);
  const [showIgnoredCourses, setShowIgnoredCourses] = useState(false);
  const [courseListRef] = useAutoAnimate({ duration: 200 });
  const [hoveredCourse, setHoveredCourse] = useState(null);
  const [hoveredRect, setHoveredRect] = useState(null);
  const hoverCloseTimerRef = useRef(null);

  const openHoverPopover = (course, el) => {
    if (hoverCloseTimerRef.current) {
      clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
    const r = el.getBoundingClientRect();
    setHoveredCourse(course);
    setHoveredRect(r);
  };

  const scheduleClosePopover = () => {
    if (hoverCloseTimerRef.current) clearTimeout(hoverCloseTimerRef.current);
    hoverCloseTimerRef.current = setTimeout(() => {
      setHoveredCourse(null);
      setHoveredRect(null);
    }, 140);
  };

  const cancelClosePopover = () => {
    if (hoverCloseTimerRef.current) {
      clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  const nearest = urgentTasks[0];
  const nearestTimes = nearest ? getTaskDisplayTimes(nearest, nowTick) : null;
  const nearestHMS = nearestTimes && Number.isFinite(nearestTimes.secLeft) ? formatClockHMS(nearestTimes.secLeft) : null;

  const visibleCourses = useMemo(() => {
    if (!onlyInProgress) return progressList;
    return progressList.filter((c) => !c.isComplete && Number(c.totalTasks) > 0);
  }, [onlyInProgress, progressList]);

  const ignoredCourses = useMemo(() => {
    void ignoredVersion;
    return Object.entries(getIgnoredItems())
      .filter(([key]) => key.startsWith(COURSE_IGNORE_PREFIX))
      .map(([key, val]) => ({ key, ...val }));
  }, [ignoredVersion]);

  return (
    <div className="flex flex-col gap-4">
      {/* 24h 紧急焦点卡 */}
      <div
        data-tour-step="4"
        className="flex flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs dark:border-neutral-800 dark:bg-[#18181B]"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-neutral-800/80">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-slate-500 dark:text-neutral-400" />
            <span className="text-[13.5px] font-semibold">24h 紧急焦点 ({urgentTasks.length})</span>
          </div>
          {nearestHMS ? (
            <span
              id="nearest-urgent-clock"
              className="font-mono text-[12px] font-semibold tabular-nums text-red-500 dark:text-red-400"
            >
              最近 {nearestHMS.hm}:{nearestHMS.s}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onOpenDetailView('todo')}
              className="text-[12px] text-slate-500 hover:text-slate-800 dark:text-neutral-400 dark:hover:text-neutral-200"
            >
              全部待办
            </button>
          )}
        </div>

        <div className="slim-scroll max-h-[268px] divide-y divide-slate-100 overflow-y-auto px-4 dark:divide-neutral-800/80">
          {urgentTasks.length === 0 ? (
            <div className="py-8 text-center text-[12.5px] text-slate-400 dark:text-neutral-500">
              暂无 24 小时内紧急待办
            </div>
          ) : (
            urgentTasks.map((t, idx) => {
              const times = getTaskDisplayTimes(t, nowTick);
              return (
                <div
                  key={`${t.title}-${idx}`}
                  onClick={() => onOpenTask(t, 'todo')}
                  className="flex cursor-pointer items-center justify-between gap-3 py-3 transition hover:opacity-85"
                >
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium text-slate-800 dark:text-neutral-100">
                      {t.title}
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[11.5px] tabular-nums text-slate-400 dark:text-neutral-400">
                      {t.course || t.courseName} · {times.absoluteText ? `${times.absoluteText} · ` : ''}
                      {times.relativeText}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[11.5px] font-medium text-red-600 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-400">
                    {t.type || '任务'}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 课程进度卡 */}
      <div
        data-tour-step="5"
        className="flex flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs dark:border-neutral-800 dark:bg-[#18181B]"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-neutral-800/80">
          <div className="flex items-center gap-2">
            <BarChart2 className="h-4 w-4 text-slate-500 dark:text-neutral-400" />
            <span className="text-[13.5px] font-semibold">课程进度</span>
            {progressFromCache && (
              <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                缓存
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-[12px]">
            {ignoredCourses.length > 0 && (
              <button
                type="button"
                onClick={() => setShowIgnoredCourses((v) => !v)}
                className={`rounded-md border px-2 py-0.5 transition ${
                  showIgnoredCourses
                    ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                    : 'border-slate-200 bg-white text-slate-500 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-400'
                }`}
              >
                已忽略({ignoredCourses.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setOnlyInProgress((v) => !v)}
              className={`rounded-md border px-2 py-0.5 transition ${
                onlyInProgress
                  ? 'border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'
              }`}
            >
              仅进行中
            </button>
            <button
              type="button"
              onClick={onRefreshProgress}
              title="刷新课程进度"
              className="rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingProgress ? 'animate-spin text-blue-600' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => onOpenDetailView('progress')}
              className="text-slate-500 hover:text-slate-800 dark:text-neutral-400 dark:hover:text-neutral-200"
            >
              全部
            </button>
          </div>
        </div>

        <div ref={courseListRef} className="slim-scroll max-h-[300px] space-y-2.5 overflow-y-auto p-4">
          {showIgnoredCourses ? (
            ignoredCourses.length === 0 ? (
              <div className="py-6 text-center text-[12.5px] text-slate-400 dark:text-neutral-500">暂无已忽略课程</div>
            ) : (
              ignoredCourses.map((c) => (
                <div
                  key={c.key}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 dark:border-neutral-800"
                >
                  <span className="truncate text-[12.5px] text-slate-700 dark:text-neutral-200">{c.title}</span>
                  <button
                    type="button"
                    onClick={() => onRestoreIgnored([c.key])}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 px-2 py-0.5 text-[11px] text-blue-600 hover:bg-blue-50 dark:border-neutral-700 dark:text-blue-400 dark:hover:bg-blue-950/40"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>恢复</span>
                  </button>
                </div>
              ))
            )
          ) : !progressEnabled ? (
            <div className="py-6 text-center text-[12.5px] text-slate-400 dark:text-neutral-500">
              课程进度查询已关闭，可在详情页或设置中开启
            </div>
          ) : visibleCourses.length === 0 ? (
            <div className="py-6 text-center text-[12.5px] text-slate-400 dark:text-neutral-500">
              {loadingProgress ? '正在加载课程进度...' : '暂无课程进度数据'}
            </div>
          ) : (
            visibleCourses.map((c) => {
              const total = Number(c.totalTasks) || 0;
              const done = Number(c.completedTasks) || 0;
              const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
              const isEmpty = c.progressTaskCountConfirmed && total === 0;
              const isFiltered = courseFilter === c.courseName;

              return (
                <div
                  key={`${c.courseId}_${c.clazzId}`}
                  data-course-row={c.courseName}
                  onMouseEnter={(e) => openHoverPopover(c, e.currentTarget)}
                  onMouseLeave={scheduleClosePopover}
                  onClick={() => setCourseFilter(isFiltered ? null : c.courseName)}
                  className={`group cursor-pointer rounded-lg p-2 transition ${
                    isFiltered
                      ? 'bg-blue-50/80 ring-1 ring-blue-200 dark:bg-blue-950/40 dark:ring-blue-800'
                      : 'hover:bg-slate-50 dark:hover:bg-neutral-800/60'
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-[12.5px]">
                    <span className="truncate font-medium text-slate-800 dark:text-neutral-200">{c.courseName}</span>
                    <span className="shrink-0 font-mono tabular-nums">
                      <span className="font-semibold text-blue-600 dark:text-blue-400">
                        {isEmpty ? '无任务点' : `${pct}%`}
                      </span>
                      {!isEmpty && (
                        <span className="text-slate-400 dark:text-neutral-500">
                          {' '}
                          · {done}/{total}
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-neutral-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${getProgressBarColor(pct, isEmpty)}`}
                      style={{ width: `${isEmpty ? 0 : pct}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 悬停课程详情悬浮窗 */}
      <CourseProgressHoverPopover
        course={hoveredCourse}
        rect={hoveredRect}
        homeworkList={homeworkList}
        examList={examList}
        activitiesList={activitiesList}
        onOpenTask={onOpenTask}
        onMouseEnterPopover={cancelClosePopover}
        onMouseLeavePopover={scheduleClosePopover}
      />
    </div>
  );
}
