import React, { useEffect, useMemo, useState } from 'react';
import { Drawer } from 'vaul';
import { Toaster } from 'sonner';
import CommandPalette from './components/CommandPalette.jsx';
import DetailView from './components/DetailView.jsx';
import KpiGrid from './components/KpiGrid.jsx';
import { ConfirmIgnoreModal, ZeroTaskModal } from './components/Modals.jsx';
import OnboardingTour from './components/OnboardingTour.jsx';
import { DeadlineReminderBanner, DeadlineReminderModal, FirstRunHints } from './components/ReminderWidgets.jsx';
import RightRail from './components/RightRail.jsx';
import SettingsDrawer from './components/SettingsDrawer.jsx';
import TaskPanel from './components/TaskPanel.jsx';
import TopBar from './components/TopBar.jsx';
import { getItemKey } from './core/storage.js';
import { useDashboardStore } from './hooks/useDashboardStore.js';
import { usePortalContainer } from './PortalContext.jsx';

export default function App({ initialView = 'dashboard' }) {
  const store = useDashboardStore({ initialView });
  const { shadowRootEl } = usePortalContainer();
  const [selectedId, setSelectedId] = useState('');

  // 计算当前工作台 KPI 数字
  const kpi = useMemo(() => {
    const hwPending = store.homeworkList.filter((i) => (i.isActivity ? !i.finished : i.uncommitted)).length;
    const actPending = store.activitiesList.filter((i) => i.ongoing && !i.finished).length;
    const examPending = store.examList.filter((i) => !i.finished && !i.expired).length;
    return {
      hwPending,
      hwTotal: store.homeworkList.length,
      actPending,
      actTotal: store.activitiesList.length,
      examPending,
      examTotal: store.examList.length,
      courseCount: store.progressList.length
    };
  }, [store.activitiesList, store.examList, store.homeworkList, store.progressList.length]);

  // 当前主列表可见条目（用于 ↑/↓/Enter 键盘流）
  const activeKeyboardList = useMemo(() => {
    const sec = store.activeTab === 'all' ? 'todo' : store.activeTab;
    const base =
      store.activeTab === 'homework'
        ? store.homeworkList
        : store.activeTab === 'exam'
          ? store.examList
          : store.activeTab === 'activities'
            ? store.activitiesList
            : store.todoList;
    return base.filter((item) => {
      const cName = item.course || item.courseName || '';
      if (store.courseFilter && cName !== store.courseFilter) return false;
      if (store.activeTab === 'activities' && store.activitySubType !== '全部' && item.type !== store.activitySubType) {
        return false;
      }
      if (store.statusFilter === 'pending' && store.isLocallyDone(item, sec)) return false;
      return true;
    });
  }, [
    store.activeTab,
    store.activitySubType,
    store.courseFilter,
    store.examList,
    store.homeworkList,
    store.activitiesList,
    store.todoList,
    store.statusFilter,
    store.isLocallyDone
  ]);

  // 全局快捷键：Ctrl/Cmd+K + Esc 清除筛选 + ↑/↓/Enter 列表导航
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        store.setCmdkOpen((v) => !v);
        return;
      }
      if (store.cmdkOpen || store.settingsOpen || store.showReminderDialog || store.tourActive) return;

      const activeTag = (shadowRootEl?.ownerDocument?.activeElement || document.activeElement)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;

      if (e.key === 'Escape' && store.courseFilter) {
        store.setCourseFilter(null);
        return;
      }
      if (store.currentView !== 'dashboard' || !activeKeyboardList.length) return;

      const sec = store.activeTab === 'all' ? 'todo' : store.activeTab;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const idx = activeKeyboardList.findIndex((i) => getItemKey(i, sec) === selectedId);
        const nextIdx =
          e.key === 'ArrowDown'
            ? idx < 0
              ? 0
              : Math.min(activeKeyboardList.length - 1, idx + 1)
            : idx < 0
              ? 0
              : Math.max(0, idx - 1);
        setSelectedId(getItemKey(activeKeyboardList[nextIdx], sec));
      } else if (e.key === 'Enter') {
        const cur = activeKeyboardList.find((i) => getItemKey(i, sec) === selectedId);
        if (cur) {
          e.preventDefault();
          store.handleOpenTask(cur, sec);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeKeyboardList,
    selectedId,
    shadowRootEl,
    store.activeTab,
    store.cmdkOpen,
    store.courseFilter,
    store.currentView,
    store.settingsOpen,
    store.showReminderDialog,
    store.tourActive,
    store.handleOpenTask,
    store.setCmdkOpen,
    store.setCourseFilter
  ]);

  const isRefreshingAny =
    store.loadingState.homework ||
    store.loadingState.exam ||
    store.loadingState.activities ||
    store.loadingState.progress;

  return (
    <Drawer.Root open={store.settingsOpen} onOpenChange={store.setSettingsOpen} shouldScaleBackground={false}>
      <div className="min-h-screen bg-black">
        <div
          vaul-drawer-wrapper=""
          className={`min-h-screen origin-top bg-[#F5F6FA] text-slate-900 transition-[transform,border-radius] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] dark:bg-[#0F0F12] dark:text-neutral-100 ${
            store.settingsOpen ? 'scale-[0.965] translate-y-2 overflow-hidden rounded-2xl shadow-2xl' : ''
          }`}
        >
        <div className="mx-auto flex max-w-[1380px] flex-col gap-4 px-4 py-4 sm:px-6">
          <TopBar
            nowTick={store.nowTick}
            userName={store.userName}
            themeMode={store.settings.themeMode}
            onCycleTheme={store.cycleThemeMode}
            onLightRefresh={() => store.refreshLightTasks({ silent: false })}
            onOpenCmdk={() => store.setCmdkOpen(true)}
            reminderCount={store.reminderAlerts.length}
            onOpenReminders={() => store.setShowReminderDialog(true)}
            isRefreshing={isRefreshingAny}
          />

          <DeadlineReminderBanner
            alerts={store.reminderBannerAlerts}
            onOpenDialog={() => store.setShowReminderDialog(true)}
            onDismiss={store.dismissReminderBanner}
          />

          <FirstRunHints
            settingsHintSeen={store.settings.settingsHintSeen}
            courseIgnoreHintSeen={store.settings.courseIgnoreHintSeen}
            onOpenSettings={() => {
              store.setSettingsSection('display');
              store.setSettingsOpen(true);
            }}
            onOpenIgnoreCourses={() => {
              store.setSettingsSection('ignore');
              store.loadCoursesForIgnoreModal();
              store.setSettingsOpen(true);
            }}
            onDismissSettingsHint={() => store.updateSetting('settingsHintSeen', true)}
            onDismissCourseIgnoreHint={() => store.updateSetting('courseIgnoreHintSeen', true)}
          />

          {store.currentView === 'dashboard' ? (
            <>
              <KpiGrid
                hwPending={kpi.hwPending}
                hwTotal={kpi.hwTotal}
                actPending={kpi.actPending}
                actTotal={kpi.actTotal}
                examPending={kpi.examPending}
                examTotal={kpi.examTotal}
                courseCount={kpi.courseCount}
                onSelectFilter={(tabKey) => {
                  store.setActiveTab(tabKey);
                  store.setStatusFilter('pending');
                }}
                onOpenCourses={() => store.setCurrentView('progress')}
              />

              <section className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.58fr)_minmax(340px,1fr)]">
                <TaskPanel
                  nowTick={store.nowTick}
                  activeTab={store.activeTab}
                  setActiveTab={store.setActiveTab}
                  statusFilter={store.statusFilter}
                  setStatusFilter={store.setStatusFilter}
                  activitySubType={store.activitySubType}
                  setActivitySubType={store.setActivitySubType}
                  courseFilter={store.courseFilter}
                  setCourseFilter={store.setCourseFilter}
                  compactMode={store.compactMode}
                  tabBadgeCountMode={store.settings.tabBadgeCountMode}
                  ignoreEnabled={store.settings.ignoreEnabled}
                  todoList={store.todoList}
                  homeworkList={store.homeworkList}
                  examList={store.examList}
                  activitiesList={store.activitiesList}
                  isLocallyDone={store.isLocallyDone}
                  toggleLocalDone={store.toggleLocalDone}
                  resolvingTaskKey={store.resolvingTaskKey}
                  onOpenTask={store.handleOpenTask}
                  onIgnoreItem={store.requestIgnoreItems}
                  onRefreshTab={store.refreshActiveTab}
                  onOpenDetailView={(sec) => store.setCurrentView(sec)}
                  selectedId={selectedId}
                  setSelectedId={setSelectedId}
                  activitiesIssuesText={store.activitiesIssuesText}
                  activitiesLoadFailed={store.activitiesLoadFailed}
                  onRetryActivities={store.refreshActivities}
                  isRefreshingTab={store.loadingState[store.activeTab === 'all' ? 'homework' : store.activeTab]}
                />

                <RightRail
                  nowTick={store.nowTick}
                  urgentTasks={store.urgentTasks}
                  progressList={store.progressList}
                  homeworkList={store.homeworkList}
                  examList={store.examList}
                  activitiesList={store.activitiesList}
                  progressFromCache={store.progressFromCache}
                  loadingProgress={store.loadingState.progress}
                  progressEnabled={store.progressEnabled}
                  courseFilter={store.courseFilter}
                  setCourseFilter={store.setCourseFilter}
                  onOpenTask={store.handleOpenTask}
                  onOpenDetailView={(sec) => store.setCurrentView(sec)}
                  onRefreshProgress={store.refreshProgress}
                  onRestoreIgnored={store.restoreIgnoredItems}
                  ignoredVersion={store.ignoredVersion}
                />
              </section>
            </>
          ) : (
            <DetailView
              viewType={store.currentView}
              nowTick={store.nowTick}
              todoList={store.todoList}
              homeworkList={store.homeworkList}
              examList={store.examList}
              activitiesList={store.activitiesList}
              progressList={store.progressList}
              progressFromCache={store.progressFromCache}
              activitiesFromCache={store.activitiesFromCache}
              progressLastUpdate={store.progressLastUpdate}
              progressEnabled={store.progressEnabled}
              progressDelay={store.progressDelay}
              loadingState={store.loadingState}
              zeroTaskCount={store.zeroTaskCourses.length}
              ignoredVersion={store.ignoredVersion}
              onBack={() => store.setCurrentView('dashboard')}
              onOpenTask={store.handleOpenTask}
              onRefresh={(sec) =>
                sec === 'progress' ? store.refreshProgress() : store.refreshActiveTab(sec === 'todo' ? 'all' : sec)
              }
              onToggleProgressEnabled={store.setProgressEnabled}
              onOpenSyncSettings={() => {
                store.setSettingsSection('sync');
                store.setSettingsOpen(true);
              }}
              onOpenZeroTaskModal={() => store.setShowZeroTaskModal(true)}
              onIgnoreItems={store.requestIgnoreItems}
              onRestoreIgnored={store.restoreIgnoredItems}
            />
          )}
        </div>

        {/* 命令面板 */}
        <CommandPalette
          open={store.cmdkOpen}
          onOpenChange={store.setCmdkOpen}
          tasks={store.todoList}
          courses={store.progressList}
          onSelectTask={(t) => store.handleOpenTask(t, 'todo')}
          onSelectCourse={(name) => {
            store.setCurrentView('dashboard');
            store.setCourseFilter(name);
          }}
          onCycleTheme={store.cycleThemeMode}
          onLightRefresh={() => store.refreshLightTasks({ silent: false })}
          onOpenSettings={() => store.setSettingsOpen(true)}
          onStartTour={store.startTour}
        />

        {/* 设置抽屉 */}
        <SettingsDrawer
          open={store.settingsOpen}
          onOpenChange={store.setSettingsOpen}
          activeSection={store.settingsSection}
          setActiveSection={store.setSettingsSection}
          settings={store.settings}
          updateSetting={store.updateSetting}
          setThemeModeExplicit={store.setThemeModeExplicit}
          compactMode={store.compactMode}
          setCompactMode={store.setCompactMode}
          progressEnabled={store.progressEnabled}
          setProgressEnabled={store.setProgressEnabled}
          progressDelay={store.progressDelay}
          setProgressDelay={store.setProgressDelay}
          onClearCache={store.clearCache}
          reminderDiagnostics={store.reminderDiagnostics}
          onClearReminderDiagnostics={store.clearReminderDiagnostics}
          onRequestBrowserNotification={store.requestBrowserNotification}
          allCoursesList={store.allCoursesList}
          loadingAllCourses={store.loadingAllCourses}
          onLoadCourses={store.loadCoursesForIgnoreModal}
          onToggleCourseIgnore={store.toggleCourseIgnoreState}
          ignoredVersion={store.ignoredVersion}
          rawHomework={store.rawHomework}
          rawExams={store.rawExams}
          rawActivities={store.rawActivities}
          rawProgress={store.rawProgress}
          onStartTour={store.startTour}
          onConfigImported={() => window.location.reload()}
        />

        {/* 临近提醒模态弹窗 */}
        <DeadlineReminderModal
          open={store.showReminderDialog}
          alerts={store.reminderAlerts}
          onClose={() => store.setShowReminderDialog(false)}
          onAcknowledgeAll={store.acknowledgeReminders}
          onOpenTask={store.openReminderTask}
          onMuteTask={store.muteReminder}
        />

        {/* 确认忽略弹窗 & 0 任务点清理弹窗 */}
        <ConfirmIgnoreModal
          payload={store.confirmIgnorePayload}
          onCancel={() => store.setConfirmIgnorePayload(null)}
          onConfirm={store.confirmIgnoreNow}
        />

        <ZeroTaskModal
          open={store.showZeroTaskModal}
          courses={store.zeroTaskCourses}
          onDismiss={store.dismissZeroTaskModal}
          onHideCourses={store.hideZeroTaskCourses}
        />

        {/* 6 步聚光灯新手引导 */}
        <OnboardingTour
          active={store.tourActive}
          stepIndex={store.tourStep}
          onStepChange={store.setTourStep}
          onFinish={store.finishTour}
        />

        <Toaster position="bottom-right" theme={store.resolvedTheme} richColors={false} />
        </div>
      </div>
    </Drawer.Root>
  );
}
