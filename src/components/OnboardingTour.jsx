import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePortalContainer } from '../PortalContext.jsx';

const TOUR_STEPS = [
  {
    step: '1',
    title: '顶部命令栏与快捷键',
    desc: '支持 Ctrl+K / Cmd+K 全局检索、深浅色三态切换（联动外层主框架）以及切回自动轻量刷新。'
  },
  {
    step: '2',
    title: '核心 KPI 指标卡',
    desc: '待交作业、进行中活动、待考考试与全部课程一目了然，点击卡片可直接筛选或进入详情。'
  },
  {
    step: '3',
    title: '主任务工作台',
    desc: '支持 4 个分类 Tab、课程筛选、吸顶时间分组、本地打勾标记（带撤销）、直达作答页与 ↑↓/Enter 键盘流。'
  },
  {
    step: '4',
    title: '24h 紧急焦点',
    desc: '自动聚合 24 小时内临近截止任务，右上角显示实时递减倒计时，点击直达不遗漏。'
  },
  {
    step: '5',
    title: '课程进度与 0 任务点清理',
    desc: '点击课程可联动筛选左侧任务，悬停/点击详情图标查看积分与排名，支持一键隐藏无任务点课程。'
  },
  {
    step: '6',
    title: '设置中心与帮助指南',
    desc: '可拖拽设置抽屉支持按课程忽略、动态规则、定时同步、JSON 备份迁移，并可随时重看本引导。'
  }
];

export default function OnboardingTour({ active, stepIndex, onStepChange, onFinish }) {
  const { portalContainer, shadowRootEl } = usePortalContainer();
  const [rect, setRect] = useState(null);

  useEffect(() => {
    if (!active) return undefined;
    const updateRect = () => {
      const targetStep = TOUR_STEPS[stepIndex]?.step;
      if (!targetStep) return;
      const root = shadowRootEl || document;
      const el = root.querySelector(`[data-tour-step="${targetStep}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        const r = el.getBoundingClientRect();
        setRect({ top: r.top - 4, left: r.left - 4, width: r.width + 8, height: r.height + 8 });
      } else {
        setRect(null);
      }
    };
    const timer = setTimeout(updateRect, 80);
    window.addEventListener('resize', updateRect);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updateRect);
    };
  }, [active, shadowRootEl, stepIndex]);

  if (!active || !portalContainer) return null;
  const current = TOUR_STEPS[stepIndex] || TOUR_STEPS[0];
  const isLast = stepIndex >= TOUR_STEPS.length - 1;

  const cardTop = rect ? Math.min(window.innerHeight - 190, Math.max(16, rect.top + rect.height + 12)) : 120;
  const cardLeft = rect ? Math.min(window.innerWidth - 360, Math.max(16, rect.left)) : 24;

  return createPortal(
    <div className="fixed inset-0 z-50">
      {rect ? (
        <div
          className="pointer-events-none fixed rounded-xl border-2 border-blue-500 transition-all duration-200"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.52)'
          }}
        />
      ) : (
        <div className="fixed inset-0 bg-slate-950/50" />
      )}

      <div
        className="fixed w-[min(340px,calc(100vw-32px))] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-neutral-700 dark:bg-[#1A1A1E]"
        style={{ top: cardTop, left: cardLeft }}
      >
        <div className="flex items-center justify-between text-[11.5px] font-mono text-blue-600 dark:text-blue-400">
          <span>新手引导 {stepIndex + 1} / {TOUR_STEPS.length}</span>
          <button type="button" onClick={onFinish} className="text-slate-400 hover:text-slate-600 dark:hover:text-neutral-200">
            跳过教程
          </button>
        </div>
        <h4 className="mt-1.5 text-[14px] font-semibold text-slate-900 dark:text-neutral-100">{current.title}</h4>
        <p className="mt-1 text-[12px] leading-relaxed text-slate-500 dark:text-neutral-400">{current.desc}</p>

        <div className="mt-3.5 flex items-center justify-between">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => onStepChange(Math.max(0, stepIndex - 1))}
            className="rounded-lg border border-slate-200 px-3 py-1 text-[12px] text-slate-600 disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-300"
          >
            上一步
          </button>
          <button
            type="button"
            onClick={() => (isLast ? onFinish() : onStepChange(stepIndex + 1))}
            className="rounded-lg bg-blue-600 px-3.5 py-1 text-[12px] font-medium text-white hover:bg-blue-700"
          >
            {isLast ? '开始使用' : '下一步'}
          </button>
        </div>
      </div>
    </div>,
    portalContainer
  );
}
