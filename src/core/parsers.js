// --- 通用数组路径提取 ---
export const getArrayByPaths = (value, paths) => {
  for (const path of paths) {
    let current = value;
    for (const key of path) current = current?.[key];
    if (Array.isArray(current)) return current;
  }
  return null;
};

// --- 课程进度排序辅助 ---
export const getCourseCompletionRate = (item) => {
  const rate = Number.parseFloat(String(item?.completionRate ?? '').replace('%', ''));
  return Number.isFinite(rate) ? rate : null;
};

export const hasCourseProgressTaskCount = (item) =>
  item?.totalTasks !== null && item?.totalTasks !== undefined && item?.totalTasks !== '';

export const compareEmptyProgressLast = (a, b) => {
  const emptyA = hasCourseProgressTaskCount(a) && Number(a.totalTasks) === 0;
  const emptyB = hasCourseProgressTaskCount(b) && Number(b.totalTasks) === 0;
  if (emptyA === emptyB) return 0;
  return emptyA ? 1 : -1;
};

export const compareCourseProgress = (a, b, direction = 1) => {
  const emptyOrder = compareEmptyProgressLast(a, b);
  if (emptyOrder) return emptyOrder;
  const rateA = getCourseCompletionRate(a);
  const rateB = getCourseCompletionRate(b);
  if (rateA === null && rateB !== null) return 1;
  if (rateA !== null && rateB === null) return -1;
  if (rateA !== null && rateB !== null && rateA !== rateB) return (rateA - rateB) * direction;
  return (a.courseName || '').localeCompare(b.courseName || '', 'zh-CN');
};

export const compareCourseProgressByName = (a, b) =>
  compareEmptyProgressLast(a, b) || (a.courseName || '').localeCompare(b.courseName || '', 'zh-CN');

// --- 日期与截止时间解析 ---
export const normalizeTaskEngineDateText = (value) =>
  `${value || ''}`
    .trim()
    .replace(/年|\//g, '-')
    .replace(/月/g, '-')
    .replace(/日/g, '')
    .replace(/\./g, '-')
    .replace(/\s+/g, ' ');

export const parseTaskEngineDate = (value) => {
  if (value === null || value === undefined || value === '') return NaN;
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;

  const text = normalizeTaskEngineDateText(value);
  // 平台详情页常返回“09-20 20:00”这种省略年份的日期，避免 Date.parse 误判为 2001 年
  const shortDateMatch = text.match(/^(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (shortDateMatch) {
    const [, monthText, dayText, hourText = '0', minuteText = '0', secondText = '0'] = shortDateMatch;
    const now = new Date();
    const year = now.getFullYear();
    const parsed = new Date(
      year,
      Number(monthText) - 1,
      Number(dayText),
      Number(hourText),
      Number(minuteText),
      Number(secondText)
    );
    if (
      parsed.getFullYear() === year &&
      parsed.getMonth() === Number(monthText) - 1 &&
      parsed.getDate() === Number(dayText)
    ) {
      return parsed.getTime();
    }
  }

  return Date.parse(text.replace(/-/g, '/'));
};

export const parseTaskDeadlineText = (value) => {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return NaN;
    return value < 1e12 ? value * 1000 : value;
  }
  const text = `${value || ''}`.trim();
  if (!text) return NaN;
  if (/^\d{13}$/.test(text)) return Number(text);
  if (/^\d{10}$/.test(text)) return Number(text) * 1000;
  if (/^\d{4}-\d{2}-\d{2}T/i.test(text)) {
    const isoTimestamp = Date.parse(text);
    if (Number.isFinite(isoTimestamp)) return isoTimestamp;
  }

  const datePattern = '(?:\\d{4}[-/.年]\\d{1,2}[-/.月]\\d{1,2}日?|\\d{1,2}[-/.月]\\d{1,2}日?)';
  const timePattern = '\\d{1,2}:\\d{2}(?::\\d{2})?';
  const rangeMatch = text.match(
    new RegExp(`(${datePattern})\\s+(${timePattern})\\s*(?:至|到|[-–—~～])\\s*(?:(${datePattern})\\s*)?(${timePattern})`)
  );
  if (rangeMatch) {
    return parseTaskEngineDate(`${rangeMatch[3] || rangeMatch[1]} ${rangeMatch[4]}`);
  }

  const dateTimePattern = new RegExp(`${datePattern}(?:\\s+${timePattern})?`, 'g');
  const dateMatches = Array.from(text.matchAll(dateTimePattern), (match) => match[0]);
  if (!dateMatches.length) return NaN;
  const lastDate = dateMatches[dateMatches.length - 1].trim();
  const hasTime = new RegExp(`${timePattern}`).test(lastDate);
  return parseTaskEngineDate(hasTime ? lastDate : `${lastDate} 23:59:59`);
};

export const getTaskDeadlineTimestamp = (item) => {
  const candidates = [
    item?.endTimeTimestamp,
    item?.deadlineAt,
    item?.deadline,
    item?.endTime,
    item?.timeRange,
    item?.timeLeft,
    item?.leftTime
  ];
  for (const candidate of candidates) {
    const timestamp = parseTaskDeadlineText(candidate);
    if (Number.isFinite(timestamp)) return timestamp;
  }
  return NaN;
};

export const parseTaskRemainingMinutes = (value) => {
  const text = `${value || ''}`;
  if (!text) return Infinity;
  if (/过期|已结束|已截止/.test(text)) return -1;
  let minutes = 0;
  let matched = false;
  const dayMatch = text.match(/(\d+)\s*天/);
  const hourMatch = text.match(/(\d+)\s*小时/);
  const minuteMatch = text.match(/(\d+)\s*分/);
  const secondMatch = text.match(/(\d+)\s*秒/);
  if (dayMatch) {
    minutes += Number(dayMatch[1]) * 24 * 60;
    matched = true;
  }
  if (hourMatch) {
    minutes += Number(hourMatch[1]) * 60;
    matched = true;
  }
  if (minuteMatch) {
    minutes += Number(minuteMatch[1]);
    matched = true;
  }
  if (secondMatch) {
    minutes += Number(secondMatch[1]) / 60;
    matched = true;
  }
  return matched ? minutes : Infinity;
};

export const getTaskRemainingMinutes = (item, now = Date.now()) => {
  const deadlineAt = getTaskDeadlineTimestamp(item);
  if (Number.isFinite(deadlineAt)) return (deadlineAt - now) / 60000;
  return parseTaskRemainingMinutes(item?.leftTime || item?.timeLeft || item?.info || '');
};

export const compareTodoItemsByDeadline = (a, b, direction = 1) => {
  const remainingA = getTaskRemainingMinutes(a);
  const remainingB = getTaskRemainingMinutes(b);
  if (remainingA === remainingB) return 0;
  if (!Number.isFinite(remainingA)) return 1;
  if (!Number.isFinite(remainingB)) return -1;
  return (remainingA - remainingB) * direction;
};

export const isTodoItemUrgent = (item, now = Date.now()) => {
  const remainingMinutes = getTaskRemainingMinutes(item, now);
  if (Number.isFinite(remainingMinutes)) return remainingMinutes >= 0 && remainingMinutes <= 24 * 60;
  return Boolean(item?.isActivity && item?.status === '进行中');
};

// --- 展示用时间格式化（自然绝对时间 + 相对倒计时 + HH:MM:SS） ---
export function formatClockHMS(sec) {
  if (!Number.isFinite(sec) || sec < 0) return { hm: '--:--', s: '--' };
  const totalSec = Math.floor(sec);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return {
    hm: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
    s: String(s).padStart(2, '0')
  };
}

export function formatRelativeText(sec) {
  if (!Number.isFinite(sec)) return '无明确截止';
  if (sec < 0) return '已结束';
  const totalSec = Math.floor(sec);
  if (totalSec < 60) return `剩余${totalSec}秒`;
  if (totalSec < 3600) return `剩余${Math.floor(totalSec / 60)}分钟`;
  if (totalSec < 86400) {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    return `剩余${h}小时${m}分钟`;
  }
  const d = Math.floor(totalSec / 86400);
  if (d >= 60) {
    return `剩余${Math.floor(d / 30)}个月`;
  }
  const h = Math.floor((totalSec % 86400) / 3600);
  return h > 0 ? `剩余${d}天${h}小时` : `剩余${d}天`;
}

export function formatAbsoluteDeadlineFromTimestamp(targetMs, nowMs = Date.now()) {
  if (!Number.isFinite(targetMs) || targetMs <= 0) return '';
  if (targetMs < nowMs) return '已截止';
  const target = new Date(targetMs);
  const now = new Date(nowMs);
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const dayDiff = Math.round((startTarget - startToday) / 86400000);
  const hhmm = `${String(target.getHours()).padStart(2, '0')}:${String(target.getMinutes()).padStart(2, '0')}`;
  if (dayDiff === 0) return `今天 ${hhmm}`;
  if (dayDiff === 1) return `明天 ${hhmm}`;
  if (dayDiff === 2) return `后天 ${hhmm}`;
  const mmdd = `${String(target.getMonth() + 1).padStart(2, '0')}/${String(target.getDate()).padStart(2, '0')}`;
  if (target.getFullYear() !== now.getFullYear()) {
    return `${target.getFullYear()}/${mmdd} ${hhmm}`;
  }
  return `${mmdd} ${hhmm}`;
}

export function getTaskDisplayTimes(item, nowMs = Date.now()) {
  const deadlineMs = getTaskDeadlineTimestamp(item);
  if (Number.isFinite(deadlineMs)) {
    const secLeft = Math.floor((deadlineMs - nowMs) / 1000);
    return {
      deadlineMs,
      secLeft,
      absoluteText: formatAbsoluteDeadlineFromTimestamp(deadlineMs, nowMs),
      relativeText: formatRelativeText(secLeft)
    };
  }
  const remMin = parseTaskRemainingMinutes(item?.leftTime || item?.timeLeft || item?.info || '');
  if (Number.isFinite(remMin)) {
    const secLeft = Math.floor(remMin * 60);
    const approxTargetMs = nowMs + secLeft * 1000;
    return {
      deadlineMs: secLeft >= 0 ? approxTargetMs : NaN,
      secLeft,
      absoluteText: secLeft >= 0 ? formatAbsoluteDeadlineFromTimestamp(approxTargetMs, nowMs) : '已截止',
      relativeText: formatRelativeText(secLeft)
    };
  }
  return {
    deadlineMs: NaN,
    secLeft: Infinity,
    absoluteText: '',
    relativeText: item?.leftTime || item?.timeLeft || item?.status || '进行中'
  };
}

// --- 活动类型归一化 ---
export const normalizeTaskType = (item) => {
  const typeMap = {
    0: '签到',
    2: '签到',
    4: '抢答',
    5: '分组讨论',
    6: '投票',
    14: '问卷',
    17: '直播',
    23: '随堂练习',
    35: '分组任务',
    42: '随堂练习',
    43: '评分',
    45: '拍照',
    47: '作业',
    64: '笔记'
  };
  const title = `${item?.nameOne || item?.name || item?.title || ''}`;
  if (/AI\s*实践|AI\s*评价/i.test(title)) return 'AI实践';
  if (/分组/.test(title) && /讨论/.test(title)) return '分组讨论';
  if (/考试/.test(title)) return '考试';
  if (/测验|练习/.test(title)) return '测验';
  return typeMap[item?.activeType] || typeMap[item?.type] || '其他任务';
};

export const normalizeTaskEnginePlanType = (plan) => {
  const typeName = `${plan?.planTypeName || ''}`.trim();
  const searchable = `${typeName} ${plan?.name || ''}`;
  if (/AI\s*实践|AI\s*评价|AI\s*对话/i.test(searchable)) return 'AI实践';
  if (/分组/.test(searchable) && /(任务|作业)/.test(searchable)) return '分组任务';
  if (/讨论/.test(searchable)) return '分组讨论';
  if (/考试/.test(searchable)) return '考试';
  if (/作业/.test(searchable)) return '作业';
  if (/随堂练习/.test(searchable)) return '随堂练习';
  if (/测验|自测|练习/.test(searchable)) return '测验';
  if (/签到/.test(searchable)) return '签到';
  if (/问卷/.test(searchable)) return '问卷';
  if (/抢答/.test(searchable)) return '抢答';
  if (/投票/.test(searchable)) return '投票';
  if (/直播/.test(searchable)) return '直播';
  if (/评分/.test(searchable)) return '评分';
  if (/拍照/.test(searchable)) return '拍照';
  if (/笔记/.test(searchable)) return '笔记';
  if (/课程|章节|知识点|视频|文档|音频|阅读/.test(searchable)) return '视频/任务点';

  const typeMap = {
    0: '视频/任务点',
    1: '视频/任务点',
    4: '作业',
    5: '考试',
    8: '视频/任务点',
    9: '签到',
    10: '视频/任务点',
    11: '视频/任务点',
    13: '测验',
    14: '分组讨论',
    15: 'AI实践',
    17: '测验',
    22: '视频/任务点'
  };
  return typeMap[plan?.planType] || '其他任务';
};

export const htmlToTaskEngineText = (html) => {
  const source = `${html || ''}`;
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(source, 'text/html');
    return `${doc.body?.textContent || ''}`.replace(/\s+/g, ' ').trim();
  }
  return source
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
};

export const extractTaskEngineDetailTimes = (html) => {
  const text = htmlToTaskEngineText(html);
  if (!text) return { startTime: '', endTime: '' };
  const datePattern =
    '(?:\\d{4}[-/.年]\\d{1,2}[-/.月]\\d{1,2}日?|\\d{1,2}[-/.月]\\d{1,2}日?)(?:\\s+\\d{1,2}:\\d{2}(?::\\d{2})?)?';
  const endMatch = text.match(new RegExp(`(?:截止时间|结束时间|截止日期|有效期至)\\s*[:：]?\\s*(${datePattern})`, 'i'));
  const startMatch = text.match(new RegExp(`(?:开始时间|开放时间)\\s*[:：]?\\s*(${datePattern})`, 'i'));
  const periodMatch = text.match(
    new RegExp(`(?:作答时间|考试时间|活动时间|任务时间|学习时间|开放时间)\\s*[:：]?\\s*(${datePattern})\\s*(?:至|到|~|～)\\s*(${datePattern})`, 'i')
  );
  return {
    startTime: normalizeTaskEngineDateText(startMatch?.[1] || periodMatch?.[1] || ''),
    endTime: normalizeTaskEngineDateText(endMatch?.[1] || periodMatch?.[2] || '')
  };
};

// --- DOM 解析：作业 ---
export function extractTasks(doc = document) {
  let taskElements = doc.querySelectorAll('#chaoxing-assignment-wrapper ul.nav > li');
  if (taskElements.length === 0) taskElements = doc.querySelectorAll('ul.nav > li');

  return Array.from(taskElements).map((task) => {
    const optionElement = task.querySelector('div[role="option"]');
    let title = '';
    let status = '';
    let uncommitted = false;
    let statusKnown = false;
    let course = '';
    let leftTime = '';
    if (optionElement) {
      title = optionElement.querySelector('p')?.textContent || '';
      const statusElement = optionElement.querySelector('span:nth-of-type(1)');
      status = statusElement?.textContent || '';
      statusKnown = !!statusElement;
      uncommitted = statusElement?.className?.includes('status') || false;
      course = optionElement.querySelector('span:nth-of-type(2)')?.textContent || '';
      leftTime = optionElement.querySelector('.fr')?.textContent || '';
    }
    const raw = task.getAttribute('data') || '';
    let workId = '';
    let courseId = '';
    let clazzId = '';
    if (raw) {
      try {
        const rawUrl = new URL(raw, typeof window !== 'undefined' ? window.location.origin : 'https://mooc1-api.chaoxing.com');
        const searchParams = rawUrl.searchParams;
        workId = searchParams.get('taskrefId') || '';
        courseId = searchParams.get('courseId') || '';
        clazzId = searchParams.get('clazzId') || '';
      } catch {}
    }
    return {
      type: '作业',
      title,
      status,
      statusKnown,
      uncommitted,
      course,
      leftTime,
      workId,
      courseId,
      clazzId,
      raw
    };
  });
}

// --- DOM 解析：考试（双源） ---
export function extractExams(doc = document) {
  let examElements = doc.querySelectorAll('#chaoxing-assignment-wrapper ul.ks_list > li');
  if (examElements.length === 0) examElements = doc.querySelectorAll('ul.ks_list > li');

  return Array.from(examElements).map((exam) => {
    const dlElement = exam.querySelector('dl');
    const imgElement = exam.querySelector('div.ks_pic > img');
    let title = '';
    let timeLeft = '';
    let status = '';
    let expired = false;
    let examId = '';
    let courseId = '';
    let classId = '';
    if (dlElement) {
      title = dlElement.querySelector('dt')?.textContent || '';
      timeLeft = dlElement.querySelector('dd')?.textContent || '';
    }
    if (imgElement) {
      expired = imgElement.getAttribute('src')?.includes('ks_02') || false;
    }
    status = exam.querySelector('span.ks_state')?.textContent || '';
    const raw = exam.getAttribute('data') || '';
    if (raw) {
      let fullRaw = raw;
      if (raw.startsWith('/') && typeof window !== 'undefined') {
        fullRaw = window.location.protocol + '//' + window.location.host + raw;
      }
      try {
        const rawUrl = new URL(fullRaw);
        const searchParams = rawUrl.searchParams;
        examId = searchParams.get('taskrefId') || searchParams.get('examId') || '';
        courseId = searchParams.get('courseId') || '';
        classId = searchParams.get('classId') || searchParams.get('clazzId') || '';
      } catch {}
    }
    const finished = status.includes('已完成') || status.includes('待批阅');
    return { type: '考试', title, status, timeLeft, expired, finished, examId, courseId, classId, raw };
  });
}

export function extractExamsFromTable(doc = document) {
  const examRows = doc.querySelectorAll('table.dataTable tr.dataTr');
  if (examRows.length === 0) return [];

  return Array.from(examRows)
    .map((row) => {
      const cells = row.querySelectorAll('td');
      if (cells.length < 9) return null;

      const title = cells[1]?.textContent?.trim() || '';
      const timeRange = cells[2]?.textContent?.trim() || '';
      const duration = cells[3]?.textContent?.trim() || '';
      const examStatus = cells[4]?.textContent?.trim() || '';
      const answerStatus = cells[5]?.textContent?.trim() || '';
      const score = cells[6]?.textContent?.trim() || '---';
      const examMethod = cells[7]?.textContent?.trim() || '';

      const actionLink = cells[8]?.querySelector('a');
      const onclickAttr = actionLink?.getAttribute('onclick') || '';

      let courseId = '';
      let classId = '';
      let examId = '';
      let raw = '';

      const goMatch = onclickAttr.match(/go\(['"]([^'"]+)['"]\)/);
      if (goMatch) {
        raw = goMatch[1];
        try {
          const origin = typeof window !== 'undefined' ? window.location.origin : 'https://mooc1.chaoxing.com';
          const fullUrl = new URL(raw, origin);
          const refer = fullUrl.searchParams.get('refer') || '';
          const referDecoded = decodeURIComponent(refer);
          const referUrl = new URL(referDecoded, origin);
          courseId = referUrl.searchParams.get('courseId') || fullUrl.searchParams.get('moocId') || '';
          classId = referUrl.searchParams.get('classId') || fullUrl.searchParams.get('clazzid') || '';
          examId = referUrl.searchParams.get('examId') || '';
        } catch {
          const moocMatch = onclickAttr.match(/moocId=(\d+)/);
          const clazzMatch = onclickAttr.match(/clazzid=(\d+)/);
          const examIdMatch = onclickAttr.match(/examId=(\d+)/);
          if (moocMatch) courseId = moocMatch[1];
          if (clazzMatch) classId = clazzMatch[1];
          if (examIdMatch) examId = examIdMatch[1];
        }
      }

      const expired = examStatus.includes('已结束');
      const finished = answerStatus.includes('已完成') || answerStatus.includes('待批阅');
      const status = answerStatus || examStatus;
      const timeLeft = expired ? '已结束' : timeRange;

      return {
        type: '考试',
        title,
        status,
        timeLeft,
        timeRange,
        duration,
        examStatus,
        answerStatus,
        score,
        examMethod,
        expired,
        finished,
        examId,
        courseId,
        classId,
        raw
      };
    })
    .filter((e) => e !== null);
}

export function mergeExams(primaryList = [], secondaryList = []) {
  const seen = new Set();
  const merged = [];
  for (const item of [...primaryList, ...secondaryList]) {
    const key = item.examId || item.title;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return merged;
}

// --- HTML 学习记录回退提取 ---
export const extractTaskDataFromHTML = (html) => {
  const result = {
    aiPractice: '--',
    groupTask: '--',
    chapterQuiz: '--',
    onlineExam: '--',
    courseWork: '--',
    interactiveQuiz: '--'
  };
  try {
    const testNumMatch = html.match(/id="testNum"[^>]*>(\d+)</);
    const publishTestNumMatch = html.match(/id="publishTestNum"[^>]*>(\d+)</);
    if (testNumMatch && publishTestNumMatch) result.chapterQuiz = `${testNumMatch[1]}/${publishTestNumMatch[1]}`;

    const workNumMatch = html.match(/id="workNum"[^>]*>(\d+)</);
    const publishWorkNumMatch = html.match(/id="publishWorkNum"[^>]*>(\d+)</);
    if (workNumMatch && publishWorkNumMatch) result.courseWork = `${workNumMatch[1]}/${publishWorkNumMatch[1]}`;

    const aiEvaluateReachCountMatch = html.match(/id="aiEvaluateReachCount"[^>]*>(\d+)</);
    const publishLibraryNumMatch = html.match(/id="publishLibraryNum"[^>]*>(\d+)</);
    if (aiEvaluateReachCountMatch && publishLibraryNumMatch) {
      result.aiPractice = `${aiEvaluateReachCountMatch[1]}/${publishLibraryNumMatch[1]}`;
    }

    const videoTestFinishMatch = html.match(/id="videoTestFinish"[^>]*>(\d+)</);
    const videoTestCountMatch = html.match(/id="videoTestCount"[^>]*>(\d+)</);
    if (videoTestFinishMatch && videoTestCountMatch) {
      result.interactiveQuiz = `${videoTestFinishMatch[1]}/${videoTestCountMatch[1]}`;
    }

    const taskNumMatch = html.match(/id="taskNum"[^>]*>(\d+)</);
    const publishTaskNumMatch = html.match(/id="publishTaskNum"[^>]*>(\d+)</);
    if (taskNumMatch && publishTaskNumMatch) result.groupTask = `${taskNumMatch[1]}/${publishTaskNumMatch[1]}`;

    const examMatch = html.match(/在线考试[\s\S]*?<span class="right-rate">(\d+)\/(\d+)<\/span>/);
    if (examMatch) result.onlineExam = `${examMatch[1]}/${examMatch[2]}`;
  } catch (e) {
    console.error('[API学习记录] 提取学习任务数据失败:', e);
  }
  return result;
};
