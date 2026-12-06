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
    <section data-tour-step="2" className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
      <button
        type="button"
        data-kpi-filter="homework"
        onClick={() => onSelectFilter('homework')}
        className="group flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-4 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-blue-300 dark:border-neutral-800 dark:bg-[#18181B] dark:hover:border-blue-800"
      >
        <div className="flex w-full items-center justify-between text-[12.5px] font-medium text-neutral-600 dark:text-neutral-300">
          <span>待交作业</span>
          <FileText className="h-4 w-4 text-neutral-500 transition group-hover:text-blue-500 dark:text-neutral-400" />
        </div>
        <div className="mt-3 flex items-baseline justify-between">
          <span className="font-mono text-[26px] font-semibold leading-none tabular-nums text-blue-600 dark:text-blue-400">
            {hwPending}
          </span>
          <span className="text-[12px] text-neutral-500 tabular-nums dark:text-neutral-400">共 {hwTotal} 份</span>
        </div>
      </button>

      <button
        type="button"
        data-kpi-filter="activity"
        onClick={() => onSelectFilter('activities')}
        className="group flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-4 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-emerald-300 dark:border-neutral-800 dark:bg-[#18181B] dark:hover:border-emerald-800"
      >
        <div className="flex w-full items-center justify-between text-[12.5px] font-medium text-neutral-600 dark:text-neutral-300">
          <span>进行中活动</span>
          <Zap className="h-4 w-4 text-neutral-500 transition group-hover:text-emerald-500 dark:text-neutral-400" />
        </div>
        <div className="mt-3 flex items-baseline justify-between">
          <span className="font-mono text-[26px] font-semibold leading-none tabular-nums text-emerald-600 dark:text-emerald-400">
            {actPending}
          </span>
          <span className="text-[12px] text-neutral-500 tabular-nums dark:text-neutral-400">共 {actTotal} 项</span>
        </div>
      </button>

      <button
        type="button"
        data-kpi-filter="exam"
        onClick={() => onSelectFilter('exam')}
        className="group flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-4 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-orange-300 dark:border-neutral-800 dark:bg-[#18181B] dark:hover:border-orange-800"
      >
        <div className="flex w-full items-center justify-between text-[12.5px] font-medium text-neutral-600 dark:text-neutral-300">
          <span>待考考试</span>
          <ClipboardList className="h-4 w-4 text-neutral-500 transition group-hover:text-orange-500 dark:text-neutral-400" />
        </div>
        <div className="mt-3 flex items-baseline justify-between">
          <span className="font-mono text-[26px] font-semibold leading-none tabular-nums text-orange-500 dark:text-orange-400">
            {examPending}
          </span>
          <span className="text-[12px] text-neutral-500 tabular-nums dark:text-neutral-400">共 {examTotal} 场</span>
        </div>
      </button>

      <button
        type="button"
        onClick={onOpenCourses}
        className="group flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-4 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-slate-300 dark:border-neutral-800 dark:bg-[#18181B] dark:hover:border-neutral-700"
      >
        <div className="flex w-full items-center justify-between text-[12.5px] font-medium text-neutral-600 dark:text-neutral-300">
          <span>全部课程</span>
          <BookOpen className="h-4 w-4 text-neutral-500 transition group-hover:text-neutral-800 dark:text-neutral-400 dark:group-hover:text-neutral-200" />
        </div>
        <div className="mt-3 flex items-baseline justify-between">
          <span className="font-mono text-[26px] font-semibold leading-none tabular-nums text-neutral-900 dark:text-neutral-100">
            {courseCount}
          </span>
          <span className="text-[12px] text-neutral-500 dark:text-neutral-400">点击查看详情</span>
        </div>
      </button>
    </section>
  );
}
