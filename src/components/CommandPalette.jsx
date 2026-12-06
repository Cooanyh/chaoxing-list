import React from 'react';
import { createPortal } from 'react-dom';
import { Command } from 'cmdk';
import { Search } from 'lucide-react';
import { usePortalContainer } from '../PortalContext.jsx';

export default function CommandPalette({
  open,
  onOpenChange,
  tasks,
  courses,
  onSelectTask,
  onSelectCourse,
  onCycleTheme,
  onLightRefresh,
  onOpenSettings,
  onStartTour
}) {
  const { portalContainer } = usePortalContainer();
  if (!open || !portalContainer) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/40 pt-[14vh]"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-[min(560px,calc(100vw-32px))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-neutral-700 dark:bg-[#1A1A1E]"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="全局检索">
          <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3 dark:border-neutral-800">
            <Search className="h-4 w-4 text-slate-400" />
            <Command.Input
              autoFocus
              placeholder="输入任务、课程名或快捷命令（如“深色”“刷新”）..."
              className="w-full bg-transparent text-[13.5px] text-slate-800 outline-none placeholder:text-slate-400 dark:text-neutral-100"
            />
            <kbd className="rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[10.5px] text-slate-400 dark:border-neutral-700">
              ESC
            </kbd>
          </div>

          <Command.List className="slim-scroll max-h-[340px] overflow-y-auto p-2">
            <Command.Empty className="py-8 text-center text-[12.5px] text-slate-400">
              未找到匹配的任务或课程
            </Command.Empty>

            <Command.Group heading="待办任务" className="px-1 py-1 text-[11px] font-medium text-slate-400">
              {tasks.slice(0, 30).map((t, idx) => (
                <Command.Item
                  key={`${t.title}-${idx}`}
                  value={`${t.title} ${t.course || t.courseName || ''} ${t.type || ''}`}
                  onSelect={() => {
                    onOpenChange(false);
                    onSelectTask(t);
                  }}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-[13px] text-slate-800 aria-selected:bg-blue-50 aria-selected:text-blue-700 dark:text-neutral-200 dark:aria-selected:bg-blue-950/60 dark:aria-selected:text-blue-300"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{t.title}</div>
                    <div className="truncate text-[11.5px] text-slate-400">{t.course || t.courseName}</div>
                  </div>
                  <span className="shrink-0 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] dark:border-neutral-700 dark:bg-neutral-800">
                    {t.type || '任务'}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>

            {courses.length > 0 && (
              <Command.Group heading="课程筛选" className="mt-1 px-1 py-1 text-[11px] font-medium text-slate-400">
                {courses.map((c) => (
                  <Command.Item
                    key={`${c.courseId}_${c.clazzId}`}
                    value={`课程 ${c.courseName}`}
                    onSelect={() => {
                      onOpenChange(false);
                      onSelectCourse(c.courseName);
                    }}
                    className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-[13px] text-slate-700 aria-selected:bg-slate-100 dark:text-neutral-200 dark:aria-selected:bg-slate-800"
                  >
                    <span className="truncate">{c.courseName}</span>
                    <span className="font-mono text-[11.5px] tabular-nums text-slate-400">
                      {c.completionRate || '--'}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            <Command.Group heading="快捷操作" className="mt-1 px-1 py-1 text-[11px] font-medium text-slate-400">
              <Command.Item
                value="切换深浅色主题"
                onSelect={() => {
                  onOpenChange(false);
                  onCycleTheme();
                }}
                className="cursor-pointer rounded-lg px-3 py-2 text-[13px] text-slate-700 aria-selected:bg-slate-100 dark:text-neutral-200 dark:aria-selected:bg-slate-800"
              >
                切换深浅色模式
              </Command.Item>
              <Command.Item
                value="轻量刷新同步"
                onSelect={() => {
                  onOpenChange(false);
                  onLightRefresh();
                }}
                className="cursor-pointer rounded-lg px-3 py-2 text-[13px] text-slate-700 aria-selected:bg-slate-100 dark:text-neutral-200 dark:aria-selected:bg-slate-800"
              >
                执行轻量刷新
              </Command.Item>
              <Command.Item
                value="打开设置抽屉"
                onSelect={() => {
                  onOpenChange(false);
                  onOpenSettings();
                }}
                className="cursor-pointer rounded-lg px-3 py-2 text-[13px] text-slate-700 aria-selected:bg-slate-100 dark:text-neutral-200 dark:aria-selected:bg-slate-800"
              >
                打开设置中心
              </Command.Item>
              <Command.Item
                value="重看新手引导"
                onSelect={() => {
                  onOpenChange(false);
                  onStartTour();
                }}
                className="cursor-pointer rounded-lg px-3 py-2 text-[13px] text-slate-700 aria-selected:bg-slate-100 dark:text-neutral-200 dark:aria-selected:bg-slate-800"
              >
                重看 6 步新手引导
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>,
    portalContainer
  );
}
