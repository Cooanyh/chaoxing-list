import { fetchCourseList } from './courses.js';
import { gmXmlhttpRequest } from './gm.js';
import { getItemKey } from './storage.js';

export const API_VISIT_COURSE = 'https://mooc1.chaoxing.com/visit/stucoursemiddle?ismooc2=1';
export const API_EXAM_LIST = 'https://mooc1.chaoxing.com/exam-ans/exam/test/examcode/examlist?edition=1&nohead=0&fid=';
export const API_OPEN_EXAM = 'https://mooc1-api.chaoxing.com/exam-ans/exam/test/examcode/examnotes';

const workEncCache = new Map();

export const normalizeChaoxingUrl = (rawUrl, baseUrl = 'https://mooc1.chaoxing.com') => {
  if (!rawUrl) return '';
  try {
    return new URL(String(rawUrl).replace(/&amp;/g, '&'), baseUrl).href;
  } catch {
    return String(rawUrl);
  }
};

const gmRequestHtml = (url, referer = '') =>
  new Promise((resolve) => {
    try {
      gmXmlhttpRequest({
        method: 'GET',
        url,
        headers: referer ? { Referer: referer } : undefined,
        timeout: 12000,
        onload: (res) =>
          resolve({
            ok: res.status >= 200 && res.status < 300,
            finalUrl: res.finalUrl || url,
            text: res.responseText || ''
          }),
        onerror: () => resolve({ ok: false, finalUrl: url, text: '' }),
        ontimeout: () => resolve({ ok: false, finalUrl: url, text: '' })
      });
      return;
    } catch {}
    fetch(url, { credentials: 'include' })
      .then(async (res) => ({ ok: res.ok, finalUrl: res.url || url, text: await res.text() }))
      .catch(() => ({ ok: false, finalUrl: url, text: '' }))
      .then(resolve);
  });

const extractWorkEncFromHtml = (html) => {
  if (!html) return '';
  const m =
    html.match(/id=["']workEnc["'][^>]*value=["']([^"']+)["']/i) ||
    html.match(/value=["']([^"']+)["'][^>]*id=["']workEnc["']/i) ||
    html.match(/workEnc["']?\s*[:=]\s*["']([a-zA-Z0-9]+)["']/i) ||
    html.match(/[?&]enc=([a-zA-Z0-9]{16,})/i);
  return m?.[1] || '';
};

export const resolveDirectHomeworkUrl = async (item, fallbackUrl) => {
  const courseId = String(item?.courseId || '').trim();
  const classId = String(item?.clazzId || item?.classId || '').trim();
  if (!courseId || !classId) {
    return item?.raw ? normalizeChaoxingUrl(item.raw, 'https://mooc1-api.chaoxing.com') : fallbackUrl;
  }
  const cacheKey = `${courseId}_${classId}`;
  try {
    let cpi = String(item?.cpi || '').trim();
    if (!cpi) {
      try {
        const courses = await fetchCourseList();
        const matchedCourse = courses.find(
          (c) => String(c.courseId) === courseId && String(c.clazzId || c.classId) === classId
        );
        cpi = String(matchedCourse?.cpi || '').trim();
      } catch {}
    }
    const cached = workEncCache.get(cacheKey) || {};
    let { stuenc = '', workEnc = '', directFrameSrc = '', finalStuUrl = '' } = cached;
    const middleUrl = `https://mooc1.chaoxing.com/visit/stucoursemiddle?ismooc2=1&courseid=${encodeURIComponent(
      courseId
    )}&clazzid=${encodeURIComponent(classId)}&pageHeader=8`;
    const stuFallbackUrl = `https://mooc2-ans.chaoxing.com/mooc2-ans/mycourse/stu?courseid=${encodeURIComponent(
      courseId
    )}&clazzid=${encodeURIComponent(classId)}${cpi ? `&cpi=${encodeURIComponent(cpi)}` : ''}&ut=s`;

    if (!workEnc && !directFrameSrc) {
      const middleRes = await gmRequestHtml(middleUrl);
      finalStuUrl = middleRes.finalUrl || stuFallbackUrl;
      const middleHtml = middleRes.text || '';
      const frameMatch = middleHtml.match(/<iframe[^>]+src=["']([^"']*\/work\/[^"']+)["']/i);
      if (frameMatch?.[1]) {
        directFrameSrc = normalizeChaoxingUrl(frameMatch[1], 'https://mooc1.chaoxing.com');
      }
      try {
        stuenc = new URL(finalStuUrl).searchParams.get('enc') || '';
      } catch {}
      workEnc = extractWorkEncFromHtml(middleHtml);

      if (!workEnc && !directFrameSrc) {
        const stuRes = await gmRequestHtml(finalStuUrl.startsWith('http') ? finalStuUrl : stuFallbackUrl, middleUrl);
        const stuHtml = stuRes.text || '';
        if (!stuenc && stuRes.finalUrl) {
          try {
            stuenc = new URL(stuRes.finalUrl).searchParams.get('enc') || '';
          } catch {}
        }
        workEnc = extractWorkEncFromHtml(stuHtml);
      }
      if (workEnc || directFrameSrc) {
        workEncCache.set(cacheKey, { stuenc, workEnc, directFrameSrc, finalStuUrl });
      }
    }

    if (!directFrameSrc && !workEnc) return fallbackUrl;
    const workListUrl =
      directFrameSrc ||
      `https://mooc1.chaoxing.com/mooc2/work/list?courseId=${encodeURIComponent(courseId)}&classId=${encodeURIComponent(
        classId
      )}${cpi ? `&cpi=${encodeURIComponent(cpi)}` : ''}&ut=s${
        stuenc ? `&stuenc=${encodeURIComponent(stuenc)}` : ''
      }&enc=${encodeURIComponent(workEnc)}`;

    let workRes = await gmRequestHtml(workListUrl, finalStuUrl || middleUrl);
    if (!workRes.ok || !workRes.text) {
      const altUrl = `https://mooc2-ans.chaoxing.com/mooc2/work/list?courseId=${encodeURIComponent(
        courseId
      )}&classId=${encodeURIComponent(classId)}${cpi ? `&cpi=${encodeURIComponent(cpi)}` : ''}&ut=s${
        stuenc ? `&stuenc=${encodeURIComponent(stuenc)}` : ''
      }&enc=${encodeURIComponent(workEnc)}`;
      workRes = await gmRequestHtml(altUrl, finalStuUrl || middleUrl);
    }
    if (workRes.finalUrl && (/dowork/i.test(workRes.finalUrl) || /\/work\/view/i.test(workRes.finalUrl))) {
      return workRes.finalUrl;
    }
    if (!workRes.text) return fallbackUrl;

    const hasExactWorkIdParam = (normalizedUrl, workId) => {
      if (!normalizedUrl || !workId) return false;
      try {
        const parsed = new URL(normalizedUrl);
        for (const param of ['workId', 'workid', 'taskrefId', 'workRelationId']) {
          if (parsed.searchParams.get(param) === workId) return true;
        }
        const escaped = workId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const nestedRe = new RegExp(`(?:workId|workid|taskrefId|workRelationId)(?:=|%3D)${escaped}(?:&|%26|$)`, 'i');
        return nestedRe.test(normalizedUrl);
      } catch {
        return false;
      }
    };

    const doc = new DOMParser().parseFromString(workRes.text, 'text/html');
    const workId = String(item?.workId || '').trim();
    const targetTitle = String(item?.title || '').replace(/\s+/g, '').trim();
    const items = doc.querySelectorAll('li, .bottomList ul li, .work-list li');
    const exactTitleMatches = [];
    const substringTitleMatches = [];
    for (const li of items) {
      let candidateUrl =
        li.getAttribute('data') ||
        li.querySelector('[data]')?.getAttribute('data') ||
        li.querySelector('a[href*="work"], a[href*="doHomeWork"]')?.getAttribute('href') ||
        '';
      if (!candidateUrl && li.innerHTML) {
        const urlInHtml = li.innerHTML.match(/(?:https?:)?\/\/[^"'\s<>)]*work[^"'\s<>)]*/i);
        if (urlInHtml?.[0]) candidateUrl = urlInHtml[0];
      }
      if (!candidateUrl || (!/work/i.test(candidateUrl) && !/doHomeWork/i.test(candidateUrl))) continue;
      const normalized = normalizeChaoxingUrl(candidateUrl, 'https://mooc1.chaoxing.com');
      if (workId && /^\d+$/.test(workId) && hasExactWorkIdParam(normalized, workId)) {
        return normalized;
      }
      if (targetTitle) {
        const titleNodeText = (li.querySelector?.('.overHidden2, .tit, p, a, h3, h4')?.textContent || '')
          .replace(/\s+/g, '')
          .trim();
        const cleanText = (li.textContent || '').replace(/\s+/g, '').trim();
        if (titleNodeText && titleNodeText === targetTitle) {
          exactTitleMatches.push(normalized);
        } else if (cleanText.includes(targetTitle)) {
          substringTitleMatches.push(normalized);
        }
      }
    }
    if (exactTitleMatches.length === 1) return exactTitleMatches[0];
    if (exactTitleMatches.length === 0 && substringTitleMatches.length === 1) return substringTitleMatches[0];
  } catch (err) {
    console.warn('[作业直达] 解析直达链接失败，回退课程页:', err);
  }
  return fallbackUrl;
};

export const buildActivityDirectLink = (item) => {
  if (!item) return '';
  if (item.taskLink) return normalizeChaoxingUrl(item.taskLink, 'https://task.chaoxing.com');
  if (item.url && /^https?:\/\/|^\/\//i.test(String(item.url))) {
    return normalizeChaoxingUrl(item.url, 'https://mobilelearn.chaoxing.com');
  }
  const courseId = String(item.courseId || '').trim();
  const classId = String(item.clazzId || item.classId || '').trim();
  const activeId = String(item.activeId || '').trim();
  if (!courseId || !classId) return '';
  if (activeId && !activeId.startsWith('task-engine')) {
    const isQuizType = item.activeType === 42 || item.activeType === 23 || item.type === '随堂练习';
    if (isQuizType) {
      if (item.finished || item.status === '已结束') {
        return `https://mobilelearn.chaoxing.com/page/quiz/stu/quizStudentQuestion?activeId=${encodeURIComponent(
          activeId
        )}&classId=${encodeURIComponent(classId)}&courseId=${encodeURIComponent(
          courseId
        )}&returnType=0&viewType=1&timetable=0`;
      }
      return `https://mobilelearn.chaoxing.com/page/quiz/stu/answerQuestion2?courseId=${encodeURIComponent(
        courseId
      )}&classId=${encodeURIComponent(classId)}&activeId=${encodeURIComponent(activeId)}&timetable=0`;
    }
    return `https://mobilelearn.chaoxing.com/widget/pcpick/stu/index?courseId=${encodeURIComponent(
      courseId
    )}&jclassId=${encodeURIComponent(classId)}#active_${encodeURIComponent(activeId)}`;
  }
  return '';
};

export const buildExamDirectLink = (item) => {
  const courseId = String(item?.courseId || '').trim();
  const classId = String(item?.classId || item?.clazzId || '').trim();
  const examId = String(item?.examId || '').trim();
  if (courseId && classId && examId) {
    const url = new URL(API_OPEN_EXAM);
    url.searchParams.append('courseId', courseId);
    url.searchParams.append('classId', classId);
    url.searchParams.append('examId', examId);
    return url.href;
  }
  if (item?.raw) return normalizeChaoxingUrl(item.raw, 'https://mooc1-api.chaoxing.com');
  if (courseId && classId) {
    const url = new URL(API_VISIT_COURSE);
    url.searchParams.append('courseid', courseId);
    url.searchParams.append('clazzid', classId);
    return url.href;
  }
  return '';
};

export const getActivityLink = (item) => {
  if (!item) return '#';
  const direct = buildActivityDirectLink(item);
  if (direct) return direct;
  if (item.courseId && (item.clazzId || item.classId)) {
    const url = new URL(API_VISIT_COURSE);
    url.searchParams.append('courseid', item.courseId);
    url.searchParams.append('clazzid', item.clazzId || item.classId);
    return url.href;
  }
  return '#';
};

export const getHomeworkLink = (item) => {
  if (!item) return '#';
  if (item.isActivity) return getActivityLink(item);
  if (item.courseId && (item.clazzId || item.classId)) {
    const url = new URL(API_VISIT_COURSE);
    url.searchParams.append('courseid', item.courseId);
    url.searchParams.append('clazzid', item.clazzId || item.classId);
    url.searchParams.append('pageHeader', '8');
    return url.href;
  }
  return item.raw ? normalizeChaoxingUrl(item.raw, 'https://mooc1-api.chaoxing.com') : '#';
};

export const getExamLink = (item) => {
  if (!item) return '#';
  if (item.isActivity) return getActivityLink(item);
  return buildExamDirectLink(item) || '#';
};

export const getTodoLink = (item) => {
  if (!item) return '#';
  if (item.isActivity) return getActivityLink(item);
  if (item.type === '作业') return getHomeworkLink(item);
  return buildExamDirectLink(item) || '#';
};

export const getResolvingKey = (item, section = 'task') => `${section}_${getItemKey(item, section)}`;

export const openTaskLink = async (
  item,
  sectionType,
  { directHomeworkJumpEnabled = true, onResolvingChange, onBlocked } = {}
) => {
  if (!item) return;
  const fallbackUrl =
    sectionType === 'todo'
      ? getTodoLink(item)
      : sectionType === 'homework'
        ? getHomeworkLink(item)
        : sectionType === 'exam'
          ? getExamLink(item)
          : getActivityLink(item);

  const isHomeworkDirect =
    !item?.isActivity &&
    (sectionType === 'homework' || (sectionType === 'todo' && item?.type === '作业')) &&
    directHomeworkJumpEnabled;

  if (!isHomeworkDirect) {
    if (fallbackUrl && fallbackUrl !== '#') {
      const opened = window.open(fallbackUrl, '_blank');
      if (!opened && typeof onBlocked === 'function') {
        onBlocked('弹出窗口被浏览器拦截，请允许学习通站点的弹出式窗口');
      }
    }
    return;
  }

  const taskKey = getResolvingKey(item, sectionType);
  onResolvingChange?.(taskKey);
  const popupWin = window.open('about:blank', '_blank');
  try {
    const directUrl = await Promise.race([
      resolveDirectHomeworkUrl(item, fallbackUrl),
      new Promise((resolve) => setTimeout(() => resolve(fallbackUrl), 9000))
    ]);
    const finalUrl = directUrl && directUrl !== '#' ? directUrl : fallbackUrl;
    if (popupWin && !popupWin.closed) {
      popupWin.location.href = finalUrl;
    } else if (finalUrl && finalUrl !== '#') {
      window.open(finalUrl, '_blank');
    }
  } catch {
    if (popupWin && !popupWin.closed) {
      popupWin.location.href = fallbackUrl;
    } else if (fallbackUrl && fallbackUrl !== '#') {
      window.open(fallbackUrl, '_blank');
    }
  } finally {
    onResolvingChange?.('');
  }
};
