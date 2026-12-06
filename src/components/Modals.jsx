import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Ban, Check, Sparkles, X } from 'lucide-react';
import { getCourseIgnoreKey } from '../core/storage.js';
import { usePortalContainer } from '../PortalContext.jsx';

export function ConfirmIgnoreModal({ payload, onCancel, onConfirm }) {
  const { portalContainer } = usePortalContainer();
  if (!payload || !portalContainer) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" onClick={onCancel}>
      <div
        className="w-full max-w-[440px] rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-neutral-700 dark:bg-[#1A1A1E]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 text-[15px] font-semibold text-slate-900 dark:text-neutral-100">
          <Ban className="h-4 w-4 text-red-500" />
          <span>确认忽略以下 {payload.items.length} 项内容？</span>
        </div>
        <p className="mt-1 text-[12px] text-slate-500 dark:text-neutral-400">
          忽略后将不再在列表中展示，可随时在「已忽略」面板恢复。
        </p>

        <div className="slim-scroll mt-3 max-h-48 space-y-1.5 overflow-y-auto rounded-xl bg-slate-50 p-3 dark:bg-neutral-900">
          {payload.items.map((item, idx) => (
            <div key={idx} className="truncate text-[12.5px] font-medium text-slate-700 dark:text-neutral-200">
              • {item.title || item.courseName}
            </div>
          ))}
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-[12.5px] text-slate-600 hover:bg-slate-50 dark:border-neutral-700 dark:text-neutral-300"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-red-600 px-3.5 py-1.5 text-[12.5px] font-medium text-white hover:bg-red-700"
          >
            确认忽略
          </button>
        </div>
      </div>
    </div>,
    portalContainer
  );
}

export function ZeroTaskModal({ open, courses, onDismiss, onHideCourses }) {
  const { portalContainer } = usePortalContainer();
  const [selectedKeys, setSelectedKeys] = useState(() => new Set());
  const lastIdxRef = useRef(-1);

  useEffect(() => {
    if (open) {
      setSelectedKeys(new Set(courses.map((c) => getCourseIgnoreKey(c))));
      lastIdxRef.current = -1;
    }
  }, [courses, open]);

  if (!open || !courses.length || !portalContainer) return null;

  const toggleCourse = (idx, key, e) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (e.shiftKey && lastIdxRef.current >= 0) {
        const start = Math.min(lastIdxRef.current, idx);
        const end = Math.max(lastIdxRef.current, idx);
        const shouldSelect = !prev.has(key);
        for (let i = start; i <= end; i += 1) {
          const k = getCourseIgnoreKey(courses[i]);
          if (shouldSelect) next.add(k);
          else next.delete(k);
        }
      } else {
        if (next.has(key)) next.delete(key);
        else next.add(key);
      }
      return next;
    });
    lastIdxRef.current = idx;
  };

  const selectedCourses = courses.filter((c) => selectedKeys.has(getCourseIgnoreKey(c)));

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" onClick={onDismiss}>
      <div
        className="w-full max-w-[480px] rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-neutral-700 dark:bg-[#1A1A1E]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[15px] font-semibold text-slate-900 dark:text-neutral-100">
            <Sparkles className="h-4 w-4 text-amber-500" />
            <span>发现 {courses.length} 门无任务点课程</span>
          </div>
          <button type="button" onClick={onDismiss} className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-neutral-800">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1 text-[12px] text-slate-500 dark:text-neutral-400">
          隐藏 0 任务点课程可减少进度与活动查询耗时（支持 Shift 区间连选）。
        </p>

        <div className="mt-3 flex items-center justify-between text-[12px]">
          <button
            type="button"
            onClick={() =>
              setSelectedKeys(
                selectedKeys.size === courses.length ? new Set() : new Set(courses.map((c) => getCourseIgnoreKey(c)))
              )
            }
            className="text-blue-600 hover:underline dark:text-blue-400"
          >
            {selectedKeys.size === courses.length ? '取消全选' : '全选'}
          </button>
          <span className="font-mono text-slate-400">已选 {selectedCourses.length} 门</span>
        </div>

        <div className="slim-scroll mt-2 max-h-52 space-y-1.5 overflow-y-auto rounded-xl bg-slate-50 p-2.5 dark:bg-neutral-900">
          {courses.map((c, idx) => {
            const key = getCourseIgnoreKey(c);
            const checked = selectedKeys.has(key);
            return (
              <button
                key={key}
                type="button"
                onClick={(e) => toggleCourse(idx, key, e)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] hover:bg-white dark:hover:bg-neutral-800"
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                    checked ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 dark:border-neutral-600'
                  }`}
                >
                  {checked && <Check className="h-3 w-3" />}
                </span>
                <span className="truncate font-medium text-slate-800 dark:text-neutral-200">{c.courseName}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-[12.5px] text-slate-600 hover:bg-slate-50 dark:border-neutral-700 dark:text-neutral-300"
          >
            暂不隐藏（不再提示）
          </button>
          <button
            type="button"
            disabled={selectedCourses.length === 0}
            onClick={() => onHideCourses(selectedCourses)}
            className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-[12.5px] font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            一键隐藏 ({selectedCourses.length} 门)
          </button>
        </div>
      </div>
    </div>,
    portalContainer
  );
}
