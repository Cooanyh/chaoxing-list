import React from 'react';
import { Bell, Monitor, Moon, Search, Settings, Sun, User, Zap } from 'lucide-react';
import { Drawer } from 'vaul';
import { APP_VERSION } from '../core/constants.js';

const getGreeting = (nowMs) => {
  const h = new Date(nowMs).getHours();
  if (h < 6) return '凌晨了';
  if (h < 12) return '上午好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '夜深了';
};

const getFormattedDate = (nowMs) => {
  const d = new Date(nowMs);
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 · ${weekdays[d.getDay()]}`;
};

export default function TopBar({
  nowTick,
  userName,
  themeMode,
  onCycleTheme,
  onLightRefresh,
  onOpenCmdk,
  reminderCount,
  onOpenReminders,
  isRefreshing
}) {
  const themeLabel = themeMode === 'light' ? '浅色' : themeMode === 'dark' ? '深色' : '跟随系统';

  return (
    <header
      data-tour-step="1"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 shadow-xs dark:border-neutral-800 dark:bg-[#18181B]"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <User className="h-4 w-4 shrink-0 text-slate-500 dark:text-neutral-400" />
        <span className="truncate text-[14px] font-semibold tracking-tight">
          {getGreeting(nowTick)}，{userName}
        </span>
        <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-medium text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
          v{APP_VERSION}
        </span>
        <span className="hidden shrink-0 text-[12px] text-neutral-600 sm:inline dark:text-neutral-300">
          {getFormattedDate(nowTick)}
        </span>
      </div>

      <button
        type="button"
        id="btn-cmdk-trigger"
        onClick={onOpenCmdk}
        className="flex h-9 w-full max-w-[360px] items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 text-[12.5px] text-neutral-600 transition hover:border-slate-300 hover:bg-white dark:border-neutral-700/80 dark:bg-neutral-900/70 dark:text-neutral-300 dark:hover:border-neutral-600 dark:hover:bg-neutral-800"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="truncate">搜索任务、课程或快捷操作...</span>
        </span>
        <kbd className="shrink-0 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10.5px] text-slate-500 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-400">
          Ctrl K
        </kbd>
      </button>

      <div className="flex items-center gap-2">
        {reminderCount > 0 && (
          <button
            type="button"
            onClick={onOpenReminders}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-300/80 bg-amber-50 px-2.5 text-[12px] font-medium text-amber-700 transition hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300"
          >
            <Bell className="h-3.5 w-3.5" />
            <span className="font-mono tabular-nums">临近 {reminderCount} 项</span>
          </button>
        )}

        <button
          id="btn-theme-toggle"
          type="button"
          onClick={onCycleTheme}
          title="切换主题（浅色 / 深色 / 跟随系统）"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[12px] font-medium text-slate-700 transition hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800/80 dark:text-neutral-200 dark:hover:bg-neutral-800"
        >
          {themeMode === 'light' ? (
            <Sun className="h-3.5 w-3.5" />
          ) : themeMode === 'dark' ? (
            <Moon className="h-3.5 w-3.5" />
          ) : (
            <Monitor className="h-3.5 w-3.5" />
          )}
          <span>{themeLabel}</span>
        </button>

        <button
          id="btn-light-refresh"
          type="button"
          onClick={onLightRefresh}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[12px] font-medium text-slate-700 transition hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800/80 dark:text-neutral-200 dark:hover:bg-neutral-800"
        >
          <Zap className={`h-3.5 w-3.5 text-slate-500 dark:text-neutral-400 ${isRefreshing ? 'animate-pulse text-blue-500' : ''}`} />
          <span>轻量刷新</span>
        </button>

        <Drawer.Trigger asChild>
          <button
            id="btn-open-settings"
            data-tour-step="6"
            type="button"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-[12px] font-medium text-white shadow-xs transition hover:bg-blue-700 active:scale-[0.98]"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>设置</span>
          </button>
        </Drawer.Trigger>
      </div>
    </header>
  );
}
