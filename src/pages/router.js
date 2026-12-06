import { isChaoxingHost } from '../core/gm.js';

export const detectRoute = () => {
  if (!isChaoxingHost()) {
    return 'dev_preview';
  }
  const url = window.location.href;
  const hash = window.location.hash;

  if (hash.includes('chaoxing-dashboard')) return 'dashboard';
  if (hash.includes('chaoxing-assignment-activities')) return 'activities';
  if (hash.includes('chaoxing-assignment-todo')) return 'todo';

  if (hash.includes('chaoxing-assignment')) {
    if (url.includes('mooc1-api.chaoxing.com/work/stu-work')) return 'homework';
    if (url.includes('mooc1-api.chaoxing.com/exam-ans/exam/phone/examcode')) return 'exam';
  }
  if (url.includes('mooc1.chaoxing.com/exam-ans/exam/test/examcode/examlist')) return 'exam';
  if (url.includes('i.chaoxing.com')) return 'home';
  if (url.includes('i.mooc.chaoxing.com/space/index') || url.includes('i.mooc.chaoxing.com/settings')) {
    return 'legacyHome';
  }
  if (url.includes('/exam-ans/exam/test/reVersionTestStartNew')) return 'exam_take';
  if (url.includes('mobilelearn.chaoxing.com/widget/pcpick/stu/index') && hash.includes('active_')) {
    return 'pcpick_auto';
  }
  if (
    url.includes('mooc2-ans.chaoxing.com/mooc2-ans/mycourse/studentcourse') ||
    url.includes('mooc2-ans.chaoxing.com/mooc2-ans/mycourse/stu')
  ) {
    return 'course_chapter';
  }
  return 'unknown';
};
