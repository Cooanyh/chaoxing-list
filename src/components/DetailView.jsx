import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  ExternalLink,
  Layers,
  Power,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles
} from 'lucide-react';
import CourseProgressHoverPopover from './CourseProgressHoverPopover.jsx';
import { URL_EXAM, URL_HOMEWORK } from '../core/constants.js';
import {
  compareCourseProgress,
  compareCourseProgressByName,
  compareTodoItemsByDeadline,
  getTaskDisplayTimes
} from '../core/parsers.js';
import { getIgnoredItems, getItemKey } from '../core/storage.js';

const VIEW_TITLES = {
  todo: '全部待办任务',
  homework: '全部作业',
  exam: '全部考试',
  activities: '全部课程任务',
  progress: '全部课程进度'
};

export default function DetailView({
  viewType,
  nowTick,
  todoList,
  homeworkList,
  examList,
  activitiesList,
  progressList,
  progressFromCache,
  activitiesFromCache,
  progressLastUpdate,
  progressEnabled,
  progressDelay,
  loadingState,
  zeroTaskCount,
  ignoredVersion,
  onBack,
  onOpenTask,
  onRefresh,
  onToggleProgressEnabled,
  onOpenSyncSettings,
  onOpenZeroTaskModal,
  onIgnoreItems,
  onRestoreIgnored
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortType, setSortType] = useState('urgent');
  const [filterMode, setFilterMode] = useState('all');
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState(() => new Set());
  const [showIgnoredPanel, setShowIgnoredPanel] = useState(false);
  const [restoreSelectedKeys, setRestoreSelectedKeys] = useState(() => new Set());
  const [hoveredCourse, setHoveredCourse] = useState(null);
  const [hoveredRect, setHoveredRect] = useState(null);
  const hoverCloseTimerRef = useRef(null);

  const openHoverPopover = (course, el) => {
    if (hoverCloseTimerRef.current) {
      clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
    setHoveredCourse(course);
    setHoveredRect(el.getBoundingClientRect());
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

  const ignoredEntries = useMemo(() => {
    void ignoredVersion;
    const all = getIgnoredItems();
    return Object.entries(all)
      .filter(([, val]) => {
        if (viewType === 'progress') return val.sectionType === 'course';
        return val.sectionType === viewType || val.sectionType === 'course';
      })
      .map(([key, val]) => ({ key, ...val }));
  }, [ignoredVersion, viewType]);

  const rawItems = useMemo(() => {
    if (viewType === 'todo') return todoList;
    if (viewType === 'homework') return homeworkList;
    if (viewType === 'exam') return examList;
    if (viewType === 'activities') return activitiesList;
    return progressList;
  }, [activitiesList, examList, homeworkList, progressList, todoList, viewType]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = rawItems.filter((item) => {
      if (q) {
        const hay = `${item.title || ''} ${item.course || item.courseName || ''} ${item.type || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (viewType === 'homework') {
        const done = item.isActivity ? item.finished : !item.uncommitted;
        if (filterMode === 'pending' && done) return false;
        if (filterMode === 'done' && !done) return false;
      } else if (viewType === 'exam') {
        const done = item.finished || item.expired;
        if (filterMode === 'pending' && done) return false;
        if (filterMode === 'done' && !done) return false;
      } else if (viewType === 'activities') {
        if (filterMode === 'pending' && !item.ongoing) return false;
        if (filterMode === 'done' && item.ongoing) return false;
      } else if (viewType === 'progress') {
        const isEmpty = item.progressTaskCountConfirmed && Number(item.totalTasks) === 0;
        if (filterMode === 'pending' && (item.isComplete || isEmpty)) return false;
        if (filterMode === 'done' && !item.isComplete) return false;
        if (filterMode === 'empty' && !isEmpty) return false;
      }
      return true;
    });

    if (viewType === 'progress') {
      list = [...list];
      if (sortType === 'time-desc') return list.sort((a, b) => compareCourseProgress(a, b, -1));
      if (sortType === 'name') return list.sort(compareCourseProgressByName);
      return list.sort(compareCourseProgress);
    }

    list = [...list];
    if (sortType === 'time-asc' || sortType === 'urgent') {
      return list.sort((a, b) => compareTodoItemsByDeadline(a, b, 1));
    }
    if (sortType === 'time-desc') {
      return list.sort((a, b) => compareTodoItemsByDeadline(a, b, -1));
    }
    if (sortType === 'name') {
      return list.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'zh-CN'));
    }
    return list;
  }, [filterMode, rawItems, searchQuery, sortType, viewType]);

  const filterChips = useMemo(() => {
    if (viewType === 'homework') {
      return [
        { key: 'all', label: '全部' },
        { key: 'pending', label: '待提交' },
        { key: 'done', label: '已提交' }
      ];
    }
    if (viewType === 'exam') {
      return [
        { key: 'all', label: '全部' },
        { key: 'pending', label: '待考' },
        { key: 'done', label: '已结束' }
      ];
    }
    if (viewType === 'activities') {
      return [
        { key: 'all', label: '全部' },
        { key: 'pending', label: '进行中' },
        { key: 'done', label: '已结束' }
      ];
    }
    if (viewType === 'progress') {
      return [
        { key: 'all', label: '全部' },
        { key: 'pending', label: '进行中' },
        { key: 'done', label: '已完成' },
        { key: 'empty', label: '无任务点' }
      ];
    }
    return [];
  }, [viewType]);

  const toggleSelect = (key) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleBatchIgnore = () => {
    const selectedItems = filteredAndSorted.filter((item) =>
      selectedKeys.has(getItemKey(item, viewType === 'progress' ? 'course' : viewType))
    );
    if (!selectedItems.length) return;
    onIgnoreItems(selectedItems, viewType === 'progress' ? 'course' : viewType);
    setSelectedKeys(new Set());
    setMultiSelectMode(false);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* 详情页顶部栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs dark:border-neutral-800 dark:bg-[#18181B]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>返回仪表盘</span>
          </button>
          <h2 className="text-[15px] font-semibold text-slate-900 dark:text-neutral-100">
            {VIEW_TITLES[viewType] || '全部列表'}
          </h2>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11.5px] tabular-nums text-slate-600 dark:bg-neutral-800 dark:text-neutral-300">
            {filteredAndSorted.length} 项
          </span>
          {((viewType === 'progress' && progressFromCache) || (viewType === 'activities' && activitiesFromCache)) && (
            <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
              缓存
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewType === 'progress' && (
            <>
              {progressLastUpdate && (
                <span className="hidden text-[11.5px] text-slate-400 sm:inline">更新于 {progressLastUpdate}</span>
              )}
              <button
                type="button"
                onClick={() => onToggleProgressEnabled(!progressEnabled)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[12px] font-medium transition ${
                  progressEnabled
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-400'
                }`}
              >
                <Power className="h-3 w-3" />
                <span>{progressEnabled ? '进度查询已开启' : '查询已关闭'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenSyncSettings}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-[11.5px] text-slate-600 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
              >
                间隔 {progressDelay}ms
              </button>
              {zeroTaskCount > 0 && (
                <button
                  type="button"
                  onClick={onOpenZeroTaskModal}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[12px] font-medium text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>清理 0 任务点 ({zeroTaskCount})</span>
                </button>
              )}
            </>
          )}

          {(viewType === 'homework' || viewType === 'exam') && (
            <a
              href={viewType === 'homework' ? URL_HOMEWORK : URL_EXAM}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[12px] text-slate-600 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
            >
              <span>在原始页面打开</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}

          <button
            type="button"
            onClick={() => setShowIgnoredPanel((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[12px] font-medium transition ${
              showIgnoredPanel
                ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'
            }`}
          >
            <Ban className="h-3 w-3" />
            <span>已忽略 ({ignoredEntries.length})</span>
          </button>

          {!showIgnoredPanel && (
            <button
              type="button"
              onClick={() => {
                setMultiSelectMode((v) => !v);
                setSelectedKeys(new Set());
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[12px] font-medium transition ${
                multiSelectMode
                  ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'
              }`}
            >
              <Layers className="h-3 w-3" />
              <span>{multiSelectMode ? '退出多选' : '多选'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onRefresh(viewType)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingState[viewType] ? 'animate-spin text-blue-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* 已忽略内容管理面板 */}
      {showIgnoredPanel ? (
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-neutral-800 dark:bg-[#18181B]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[13.5px] font-semibold">已忽略内容管理 ({ignoredEntries.length})</h3>
            {restoreSelectedKeys.size > 0 && (
              <button
                type="button"
                onClick={() => {
                  onRestoreIgnored([...restoreSelectedKeys]);
                  setRestoreSelectedKeys(new Set());
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1 text-[12px] font-medium text-white hover:bg-blue-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>恢复所选 ({restoreSelectedKeys.size})</span>
              </button>
            )}
          </div>
          {ignoredEntries.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-slate-400">当前板块暂无已忽略内容</div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-neutral-800">
              {ignoredEntries.map((entry) => {
                const checked = restoreSelectedKeys.has(entry.key);
                return (
                  <div key={entry.key} className="flex items-center justify-between gap-3 py-2.5">
                    <label className="flex min-w-0 cursor-pointer items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setRestoreSelectedKeys((prev) => {
                            const next = new Set(prev);
                            if (next.has(entry.key)) next.delete(entry.key);
                            else next.add(entry.key);
                            return next;
                          });
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-medium text-slate-800 dark:text-neutral-100">
                          {entry.title}
                        </div>
                        <div className="text-[11.5px] text-slate-400">
                          {entry.course || '整门课程'} · 忽略于{' '}
                          {entry.ignoredAt ? new Date(entry.ignoredAt).toLocaleDateString() : '未知'}
                        </div>
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => onRestoreIgnored([entry.key])}
                      className="shrink-0 rounded-md border border-slate-200 px-2.5 py-1 text-[11.5px] text-blue-600 hover:bg-blue-50 dark:border-neutral-700 dark:text-blue-400"
                    >
                      撤销忽略
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* 过滤与排序工具栏 */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 shadow-xs dark:border-neutral-800 dark:bg-[#18181B]">
            <div className="flex flex-wrap items-center gap-2">
              {filterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => setFilterMode(chip.key)}
                  className={`rounded-lg px-2.5 py-1 text-[12px] font-medium transition ${
                    filterMode === chip.key
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-neutral-400 dark:hover:bg-neutral-800'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索当前列表..."
                  className="h-8 w-48 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-[12px] text-slate-800 outline-none focus:border-blue-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                />
              </div>

              <select
                value={sortType}
                onChange={(e) => setSortType(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-[12px] text-slate-700 outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
              >
                <option value="urgent">紧急优先</option>
                <option value="time-asc">剩余时间升序</option>
                <option value="time-desc">剩余时间降序</option>
                <option value="status">按状态分组</option>
                <option value="name">按名称排序</option>
              </select>
            </div>
          </div>

          {/* 列表主体 */}
          {viewType === 'progress' ? (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {filteredAndSorted.map((c) => {
                const key = getItemKey(c, 'course');
                const selected = selectedKeys.has(key);
                const total = Number(c.totalTasks) || 0;
                const done = Number(c.completedTasks) || 0;
                const pct = total > 0 ? (done >= total ? 100 : Math.min(99, Math.floor((done / total) * 100))) : 0;
                const isEmpty = c.progressTaskCountConfirmed && total === 0;

                return (
                  <div
                    key={`${c.courseId}_${c.clazzId}`}
                    onMouseEnter={(e) => openHoverPopover(c, e.currentTarget)}
                    onMouseLeave={scheduleClosePopover}
                    onClick={() => multiSelectMode && toggleSelect(key)}
                    className={`rounded-xl border bg-white p-4 shadow-xs transition dark:bg-[#18181B] ${
                      selected
                        ? 'border-blue-400 ring-1 ring-blue-300 dark:border-blue-700'
                        : 'border-slate-200/80 dark:border-neutral-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        {multiSelectMode && (
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              selected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 dark:border-neutral-600'
                            }`}
                          >
                            {selected && <Check className="h-3 w-3" />}
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-[14px] font-semibold text-slate-900 dark:text-neutral-100">
                            {c.courseName}
                          </div>
                          {c.teacherName && <div className="text-[11.5px] text-slate-400">{c.teacherName}</div>}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[13px] font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                        {isEmpty ? '无任务点' : `${pct}% (${done}/${total})`}
                      </span>
                    </div>

                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-neutral-800">
                      <div
                        className={`h-full rounded-full ${isEmpty ? 'bg-slate-300' : pct >= 100 ? 'bg-emerald-500' : 'bg-[#2563EB]'}`}
                        style={{ width: `${isEmpty ? 0 : pct}%` }}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-500 dark:text-neutral-400">
                      <span className="font-mono tabular-nums">
                        积分 {c.courseScore || '--'} · 排名 {c.ranking || '--'} · 测验 {c.chapterQuiz || '--'}
                      </span>
                      {c.studyDataUrl && (
                        <a
                          href={c.studyDataUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="text-blue-600 hover:underline dark:text-blue-400"
                        >
                          查看学习记录 →
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs dark:border-neutral-800 dark:bg-[#18181B]">
              {filteredAndSorted.length === 0 ? (
                <div className="py-12 text-center text-[13px] text-slate-400">暂无匹配条目</div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-neutral-800">
                  {filteredAndSorted.map((item) => {
                    const key = getItemKey(item, viewType);
                    const selected = selectedKeys.has(key);
                    const times = getTaskDisplayTimes(item, nowTick);
                    return (
                      <div
                        key={key}
                        onClick={() => (multiSelectMode ? toggleSelect(key) : onOpenTask(item, viewType))}
                        className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition ${
                          selected ? 'bg-blue-50/50 dark:bg-blue-950/30' : 'hover:bg-slate-50 dark:hover:bg-neutral-800/40'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {multiSelectMode && (
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                selected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 dark:border-neutral-600'
                              }`}
                            >
                              {selected && <Check className="h-3 w-3" />}
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="truncate text-[13.5px] font-medium text-neutral-900 dark:text-neutral-100">
                              {item.title}
                            </div>
                            <div className="mt-0.5 truncate text-[12px] text-neutral-600 dark:text-neutral-300">
                              {item.course || item.courseName} · {item.status || '进行中'}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5">
                          {times.absoluteText && (
                            <span className="hidden font-mono text-[12px] tabular-nums text-neutral-600 sm:inline dark:text-neutral-300">
                              {times.absoluteText}
                            </span>
                          )}
                          <span className="font-mono text-[12px] tabular-nums text-neutral-700 dark:text-neutral-200">
                            {times.relativeText}
                          </span>
                          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                            {item.type || '任务'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 底部批量操作栏 */}
          {multiSelectMode && selectedKeys.size > 0 && (
            <div className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-4 rounded-full border border-slate-200 bg-white px-5 py-2.5 shadow-xl dark:border-neutral-700 dark:bg-[#1A1A1E]">
              <span className="text-[12.5px] font-medium text-slate-700 dark:text-neutral-200">
                已选 <span className="font-mono font-semibold text-blue-600">{selectedKeys.size}</span> 项
              </span>
              <button
                type="button"
                onClick={handleBatchIgnore}
                className="rounded-full bg-red-600 px-3.5 py-1 text-[12px] font-medium text-white hover:bg-red-700"
              >
                忽略所选 ({selectedKeys.size})
              </button>
            </div>
          )}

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
        </>
      )}
    </div>
  );
}
