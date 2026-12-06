import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, ClipboardList, ExternalLink, FileText, Loader2, MessageSquare, Sparkles } from 'lucide-react';
import { fetchCourseClassroomActivities, fetchCourseTaskEngineActivities } from '../core/activities.js';
import { isChaoxingHost } from '../core/gm.js';
import { usePortalContainer } from '../PortalContext.jsx';

const courseActivitiesCache = new Map();

const getCourseCacheKey = (c) => `${c?.courseId || ''}_${c?.clazzId || c?.classId || c?.courseName || ''}`;

export default function CourseProgressHoverPopover({
  course,
  rect,
  homeworkList = [],
  examList = [],
  activitiesList = [],
  onOpenTask,
  onMouseEnterPopover,
  onMouseLeavePopover
}) {
  const { portalContainer } = usePortalContainer();
  const [fetchedActivities, setFetchedActivities] = useState([]);
  const [loading, setLoading] = useState(false);

  const cacheKey = getCourseCacheKey(course);

  // 匹配当前已加载数据中的课程活动
  const matchedLocalActivities = useMemo(() => {
    if (!course) return [];
    const matchCourse = (item) => {
      if (course.courseId && item.courseId && String(item.courseId) === String(course.courseId)) return true;
      const cName = item.course || item.courseName || '';
      return Boolean(course.courseName && cName === course.courseName);
    };
    const hw = homeworkList.filter(matchCourse).map((a) => ({
      ...a,
      _sec: 'homework',
      ongoing: a.isActivity ? a.ongoing : a.uncommitted,
      finished: a.isActivity ? a.finished : !a.uncommitted
    }));
    const ex = examList.filter(matchCourse).map((a) => ({
      ...a,
      _sec: 'exam',
      ongoing: !a.finished && !a.expired
    }));
    const act = activitiesList.filter(matchCourse).map((a) => ({ ...a, _sec: 'activities' }));
    return [...hw, ...ex, ...act];
  }, [activitiesList, course, examList, homeworkList]);

  // 真实学习通环境下按需异步拉取该课程学习活动
  useEffect(() => {
    if (!course || !isChaoxingHost()) {
      setFetchedActivities([]);
      setLoading(false);
      return;
    }
    if (courseActivitiesCache.has(cacheKey)) {
      setFetchedActivities(courseActivitiesCache.get(cacheKey));
      setLoading(false);
      return;
    }
    if (matchedLocalActivities.length > 0) {
      setFetchedActivities([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    Promise.allSettled([fetchCourseClassroomActivities(course), fetchCourseTaskEngineActivities(course)])
      .then((results) => {
        if (cancelled) return;
        const items = results.flatMap((r) => (r.status === 'fulfilled' ? r.value?.items || [] : []));
        courseActivitiesCache.set(cacheKey, items);
        setFetchedActivities(items);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cacheKey, course, matchedLocalActivities.length]);

  if (!course || !rect || !portalContainer) return null;

  const isEmpty = course.progressTaskCountConfirmed && Number(course.totalTasks) === 0;
  const rate = Number.parseInt(String(course.completionRate || '').replace('%', ''), 10) || 0;

  const validRows = [
    {
      label: '完成进度',
      val: isEmpty ? '无任务点' : course.completionRate || `${rate}%`,
      tone: rate >= 100 ? 'text-emerald-600 dark:text-emerald-400' : rate >= 60 ? 'text-amber-600 dark:text-amber-400' : ''
    },
    { label: '课程积分', val: course.courseScore },
    { label: '章节测验', val: course.chapterQuiz },
    { label: '当前排名', val: course.ranking },
    { label: 'AI 实践', val: course.aiPractice },
    { label: '分组任务', val: course.groupTask }
  ].filter((r) => r.val && r.val !== '--');

  const combinedActivities = matchedLocalActivities.length > 0 ? matchedLocalActivities : fetchedActivities;

  const groups = [
    {
      title: '课程作业',
      icon: FileText,
      items: combinedActivities.filter((a) => a.type?.includes('作业') || a.type?.includes('AI'))
    },
    {
      title: '在线考试',
      icon: ClipboardList,
      items: combinedActivities.filter((a) => a.type?.includes('考试'))
    },
    {
      title: '章节测验',
      icon: Sparkles,
      items: combinedActivities.filter((a) => a.type?.includes('测验') || a.type?.includes('练习'))
    },
    {
      title: '互动讨论',
      icon: MessageSquare,
      items: combinedActivities.filter(
        (a) =>
          a.type?.includes('讨论') ||
          a.type?.includes('分组') ||
          a.type?.includes('抢答') ||
          a.type?.includes('评分') ||
          a.type?.includes('问卷')
      )
    }
  ].filter((g) => g.items.length > 0);

  const popWidth = 324;
  const popHeight = 380;
  const winW = window.innerWidth || 1280;
  const winH = window.innerHeight || 800;
  const openLeft = rect.left > winW / 2;
  const left = openLeft
    ? Math.max(12, rect.left - popWidth - 10)
    : Math.min(winW - popWidth - 12, rect.right + 10);
  const top = Math.max(12, Math.min(rect.top, winH - popHeight - 12));

  return createPortal(
    <div
      onMouseEnter={onMouseEnterPopover}
      onMouseLeave={onMouseLeavePopover}
      style={{ left: `${left}px`, top: `${top}px`, width: `${popWidth}px` }}
      className="fixed z-50 rounded-xl border border-neutral-200/90 bg-white p-3.5 shadow-xl dark:border-neutral-700/80 dark:bg-[#1A1A1E]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[13.5px] font-semibold text-neutral-900 dark:text-neutral-100">
            {course.courseName}
          </div>
          {course.teacherName && (
            <div className="text-[11.5px] text-neutral-400 dark:text-neutral-400">{course.teacherName}</div>
          )}
        </div>
        {course.studyDataUrl && (
          <a
            href={course.studyDataUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-600 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-400"
          >
            <span>学习记录</span>
            <ExternalLink className="h-2.5 w-2.5" />
          </a>
        )}
      </div>

      {/* 指标行 */}
      <div className="mt-2.5 space-y-1 border-t border-neutral-100 pt-2.5 dark:border-neutral-800">
        {validRows.map((r) => (
          <div key={r.label} className="flex items-center justify-between text-[12px]">
            <span className="text-neutral-500 dark:text-neutral-400">{r.label}</span>
            <span className={`font-mono font-semibold tabular-nums ${r.tone || 'text-neutral-800 dark:text-neutral-200'}`}>
              {r.val}
            </span>
          </div>
        ))}
      </div>

      {/* 学习活动分区 */}
      <div className="mt-3 border-t border-neutral-100 pt-2.5 dark:border-neutral-800">
        <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-neutral-800 dark:text-neutral-200">
          <BookOpen className="h-3.5 w-3.5 text-blue-500" />
          <span>学习活动</span>
        </div>

        {loading ? (
          <div className="flex items-center gap-1.5 py-3 text-[12px] text-neutral-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>正在加载活动...</span>
          </div>
        ) : groups.length === 0 ? (
          <div className="py-2 text-[12px] text-neutral-400">暂无学习活动</div>
        ) : (
          <div className="slim-scroll max-h-[170px] space-y-2 overflow-y-auto pr-0.5">
            {groups.map((g) => {
              const Icon = g.icon;
              return (
                <div key={g.title}>
                  <div className="mb-1 flex items-center gap-1 text-[11px] font-medium text-neutral-400">
                    <Icon className="h-3 w-3" />
                    <span>
                      {g.title} ({g.items.length})
                    </span>
                  </div>
                  <div className="space-y-1">
                    {g.items.slice(0, 3).map((act, idx) => (
                      <button
                        key={`${act.title}-${idx}`}
                        type="button"
                        onClick={() => onOpenTask?.(act, act._sec || 'activities')}
                        className="flex w-full items-center justify-between gap-2 rounded-md bg-neutral-50 px-2 py-1 text-left transition hover:bg-neutral-100 dark:bg-neutral-800/70 dark:hover:bg-neutral-800"
                      >
                        <span className="truncate text-[11.5px] text-neutral-700 dark:text-neutral-200">
                          {act.title}
                        </span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.2 text-[10.5px] font-medium ${
                            act.ongoing
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                              : act.finished
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-neutral-200/70 text-neutral-500 dark:bg-neutral-700 dark:text-neutral-400'
                          }`}
                        >
                          {act.ongoing ? '进行中' : act.finished ? '已完成' : '未开始'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>,
    portalContainer
  );
}
