import React from 'react';
import { BookOpen, ClipboardList, FileText, Zap } from 'lucide-react';

export default function KpiGrid({
  hwPending,
  hwTotal,
  actPending,
  actTotal,
  examPending,
  examTotal,
  courseCount,
  onSelectFilter,
  onOpenCourses
}) {
  return (
    <section data-tour-step="2" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <button
        type="button"
        data-kpi-filter="homework"
        onClick={() => onSelectFilter('homework')}
        className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-blue-300 dark:border-neutral-800 dark:bg-[#18181B] dark:hover:border-blue-800"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
            <FileText className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-[12.5px] font-medium text-neutral-700 dark:text-neutral-200">待交作业</div>
            <div className="text-[11px] text-neutral-500 tabular-nums dark:text-neutral-400">共 {hwTotal} 份</div>
          </div>
        </div>
        <span className="shrink-0 font-mono text-[22px] font-semibold leading-none tabular-nums text-blue-600 dark:text-blue-400">
          {hwPending}
        </span>
      </button>

      <button
        type="button"
        data-kpi-filter="activity"
        onClick={() => onSelectFilter('activities')}
        className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-emerald-300 dark:border-neutral-800 dark:bg-[#18181B] dark:hover:border-emerald-800"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <Zap className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-[12.5px] font-medium text-neutral-700 dark:text-neutral-200">进行中活动</div>
            <div className="text-[11px] text-neutral-500 tabular-nums dark:text-neutral-400">共 {actTotal} 项</div>
          </div>
        </div>
        <span className="shrink-0 font-mono text-[22px] font-semibold leading-none tabular-nums text-emerald-600 dark:text-emerald-400">
          {actPending}
        </span>
      </button>

      <button
        type="button"
        data-kpi-filter="exam"
        onClick={() => onSelectFilter('exam')}
        className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-orange-300 dark:border-neutral-800 dark:bg-[#18181B] dark:hover:border-orange-800"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-500 dark:bg-orange-950/60 dark:text-orange-400">
            <ClipboardList className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-[12.5px] font-medium text-neutral-700 dark:text-neutral-200">待考考试</div>
            <div className="text-[11px] text-neutral-500 tabular-nums dark:text-neutral-400">共 {examTotal} 场</div>
          </div>
        </div>
        <span className="shrink-0 font-mono text-[22px] font-semibold leading-none tabular-nums text-orange-500 dark:text-orange-400">
          {examPending}
        </span>
      </button>

      <button
        type="button"
        onClick={onOpenCourses}
        className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-slate-300 dark:border-neutral-800 dark:bg-[#18181B] dark:hover:border-neutral-700"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
            <BookOpen className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-[12.5px] font-medium text-neutral-700 dark:text-neutral-200">全部课程</div>
            <div className="text-[11px] text-neutral-500 dark:text-neutral-400">点击查看详情</div>
          </div>
        </div>
        <span className="shrink-0 font-mono text-[22px] font-semibold leading-none tabular-nums text-neutral-900 dark:text-neutral-100">
          {courseCount}
        </span>
      </button>
    </section>
  );
}
