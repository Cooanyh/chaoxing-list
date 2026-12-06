import React from 'react';
import { createPortal } from 'react-dom';
import { Bell, ExternalLink, Info, VolumeX, X } from 'lucide-react';
import { formatReminderRemaining } from '../core/reminders.js';
import { usePortalContainer } from '../PortalContext.jsx';

export function DeadlineReminderBanner({ alerts, onOpenDialog, onDismiss }) {
  if (!alerts?.length) return null;
  const first = alerts[0];
  const summary = `${first.item?.course || first.item?.courseName || '课程'} · ${
    first.item?.title || '待办任务'
  }（${formatReminderRemaining(first.deadlineAt - Date.now())}后截止）${
    alerts.length > 1 ? `，另有 ${alerts.length - 1} 项临近截止` : ''
  }`;

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-2 text-[12.5px] text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
      <div className="flex min-w-0 items-center gap-2">
        <Bell className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <span className="truncate font-medium">{summary}</span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenDialog}
          className="rounded-md bg-amber-600 px-2.5 py-1 text-[11.5px] font-medium text-white transition hover:bg-amber-700"
        >
          查看 {alerts.length} 项
        </button>
        <button
          type="button"
          onClick={onDismiss}
          title="关闭当前批次横幅"
          className="rounded-md p-1 text-amber-700/70 hover:bg-amber-200/50 hover:text-amber-900 dark:text-amber-300/70 dark:hover:bg-amber-900/40"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function DeadlineReminderModal({ open, alerts, onClose, onAcknowledgeAll, onOpenTask, onMuteTask }) {
  const { portalContainer } = usePortalContainer();
  if (!open || !portalContainer) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[540px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-neutral-700 dark:bg-[#1A1A1E]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-amber-500" />
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-neutral-100">
              临近截止提醒（{alerts.length} 项）
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-neutral-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="slim-scroll max-h-[380px] divide-y divide-slate-100 overflow-y-auto px-5 dark:divide-neutral-800">
          {alerts.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-slate-400">当前暂无待确认的临近提醒</div>
          ) : (
            alerts.map((alert) => (
              <div key={alert.id} className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                      {alert.threshold?.label}内
                    </span>
                    <span className="truncate text-[13.5px] font-medium text-slate-800 dark:text-neutral-100">
                      {alert.item?.title || '未命名任务'}
                    </span>
                  </div>
                  <div className="mt-1 truncate font-mono text-[11.5px] tabular-nums text-slate-500 dark:text-neutral-400">
                    {alert.item?.course || alert.item?.courseName || '未知课程'} ·{' '}
                    {formatReminderRemaining(alert.deadlineAt - Date.now())}后截止
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onMuteTask(alert.taskKey)}
                    title="不再提醒此任务"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11.5px] text-slate-500 hover:bg-slate-100 dark:border-neutral-700 dark:text-neutral-400 dark:hover:bg-neutral-800"
                  >
                    <VolumeX className="h-3 w-3" />
                    <span>静音</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenTask(alert)}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11.5px] font-medium text-white hover:bg-blue-700"
                  >
                    <span>去完成</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3 dark:border-neutral-800">
          <button
            type="button"
            onClick={onAcknowledgeAll}
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-[12.5px] font-medium text-white transition hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700"
          >
            我知道了
          </button>
        </div>
      </div>
    </div>,
    portalContainer
  );
}

export function FirstRunHints({
  settingsHintSeen,
  courseIgnoreHintSeen,
  onOpenSettings,
  onOpenIgnoreCourses,
  onDismissSettingsHint,
  onDismissCourseIgnoreHint
}) {
  return (
    <>
      {!settingsHintSeen && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200/80 bg-blue-50/70 px-4 py-2 text-[12px] text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/35 dark:text-blue-200">
          <div className="flex items-center gap-2">
            <Info className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
            <span>默认只展示核心学习任务（作业/考试/测验/讨论/分组任务），可在设置中开启「显示其他任务」或调整忽略规则。</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onDismissSettingsHint();
                onOpenSettings();
              }}
              className="font-medium text-blue-700 underline-offset-2 hover:underline dark:text-blue-300"
            >
              去设置
            </button>
            <button
              type="button"
              onClick={onDismissSettingsHint}
              className="rounded px-2 py-0.5 text-blue-700/80 hover:bg-blue-200/50 dark:text-blue-300/80 dark:hover:bg-blue-900/40"
            >
              知道了
            </button>
          </div>
        </div>
      )}

      {!courseIgnoreHintSeen && (
        <div className="fixed right-5 bottom-5 z-30 max-w-[300px] rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg dark:border-neutral-700 dark:bg-[#1A1A1E]">
          <div className="text-[12.5px] font-semibold text-slate-800 dark:text-neutral-100">按课程忽略可加速同步</div>
          <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500 dark:text-neutral-400">
            忽略已结课或不需要查询的课程后，脚本将跳过对应抓取请求，显著降低限流风险。
          </p>
          <div className="mt-2.5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onDismissCourseIgnoreHint}
              className="rounded-md px-2.5 py-1 text-[11.5px] text-slate-500 hover:bg-slate-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
            >
              知道了
            </button>
            <button
              type="button"
              onClick={() => {
                onDismissCourseIgnoreHint();
                onOpenIgnoreCourses();
              }}
              className="rounded-md bg-blue-600 px-2.5 py-1 text-[11.5px] font-medium text-white hover:bg-blue-700"
            >
              去忽略课程
            </button>
          </div>
        </div>
      )}
    </>
  );
}
