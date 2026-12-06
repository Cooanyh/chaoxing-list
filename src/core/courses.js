import { API_COURSE_LIST } from './constants.js';
import { gmXmlhttpRequest } from './gm.js';
import { gmFetchWithRetry } from './network.js';
import { compareCourseProgress, extractTaskDataFromHTML } from './parsers.js';
import {
  delay,
  getCachedEncMap,
  getCachedPEncMap,
  getProgressDelay,
  isCourseIgnored,
  isProgressEnabled,
  saveCachedEncMap,
  saveCachedPEncMap
} from './storage.js';

export const courseListDiagnostics = new WeakMap();

// 获取所有课程列表（供课程任务使用，带诊断）
export const fetchCourseList = async () => {
  let skippedCourseCount = 0;
  let wasEmpty = false;
  try {
    const response = await gmFetchWithRetry(API_COURSE_LIST);
    const data = JSON.parse(response.responseText);
    if (!data || !Array.isArray(data.channelList)) throw new Error('课程列表响应格式无法识别');
    wasEmpty = data.channelList.length === 0;

    const courses = [];
    for (const channel of data.channelList) {
      if (!channel || typeof channel !== 'object') {
        skippedCourseCount += 1;
        continue;
      }
      const content = channel.content;
      if (!content) continue;

      if (content.course) {
        if (!Array.isArray(content.course.data)) {
          skippedCourseCount += 1;
          continue;
        }
        if (content.course.data.length === 0) continue;
        const courseInfo = content.course.data[0];

        let clazzId = '';
        const clazzData = content.clazz?.data;
        if (Array.isArray(clazzData) && clazzData[0]?.id != null) {
          clazzId = String(clazzData[0].id).trim();
        } else if (content.id != null && String(content.id).trim()) {
          clazzId = String(content.id).trim();
        } else if (channel.key != null && String(channel.key).trim()) {
          clazzId = String(channel.key).trim();
        }

        const courseId = courseInfo?.id == null ? '' : String(courseInfo.id).trim();
        if (courseInfo && courseId && clazzId && courseId !== 'undefined' && clazzId !== 'undefined') {
          courses.push({
            courseId,
            courseName: courseInfo.name || '未知课程',
            clazzId,
            cpi: String(content.cpi || ''),
            teacherName: courseInfo.teacherfactor || ''
          });
        } else {
          skippedCourseCount += 1;
        }
      }
    }
    if (data.channelList.length > 0 && courses.length === 0) {
      throw new Error('课程列表有数据，但没有识别出可读取的课程');
    }
    courseListDiagnostics.set(courses, { skippedCourseCount, wasEmpty });
    return courses;
  } catch (error) {
    console.error('[课程任务] 获取课程列表失败:', error?.message || error);
    throw error;
  }
};

// 异步获取课程 pEnc 参数
export const fetchPEncForCourses = (courses) => {
  const promises = courses.slice(0, 25).map((course) => {
    return new Promise((resolve) => {
      const stuenc = course.enc || '';
      const studyIndexUrl = `https://stat2-ans.chaoxing.com/study-data/index?courseid=${course.courseId}&clazzid=${course.clazzId}&cpi=${course.cpi}&ut=s&t=${Date.now()}&stuenc=${stuenc}`;
      gmXmlhttpRequest({
        method: 'GET',
        url: studyIndexUrl,
        timeout: 10000,
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
        },
        onload: (response) => {
          const text = response.responseText || '';
          const patterns = [
            /pEnc["\s]*[:=]["\s]*([^"'&\s,}]+)/,
            /var\s+pEnc\s*=\s*["']([^"']+)["']/,
            /pEnc\s*=\s*["']([^"']+)["']/
          ];
          let pEnc = null;
          for (const pattern of patterns) {
            const match = text.match(pattern);
            if (match) {
              pEnc = match[1].replace(/^["']|["']$/g, '');
              break;
            }
          }
          if (pEnc) {
            course.pEnc = pEnc;
            const pEncMap = getCachedPEncMap();
            pEncMap[course.clazzId] = pEnc;
            saveCachedPEncMap(pEncMap);
          }
          // 修复原版 encMatch 未定义的隐藏 bug：尝试从页面提取 enc
          if (!course.enc) {
            const encMatch = text.match(/(?:stuenc|enc)\s*[:=]\s*["']([^"']+)["']/i);
            if (encMatch?.[1]) {
              course.enc = encMatch[1];
              const encMap = getCachedEncMap();
              encMap[course.clazzId] = course.enc;
              saveCachedEncMap(encMap);
            }
          }
          resolve();
        },
        onerror: () => resolve(),
        ontimeout: () => resolve()
      });
    });
  });
  return Promise.all(promises);
};

// 从课程对象与 DOM 提取 enc，并异步补全 pEnc
export const extractEncFromDOM = (courses) => {
  const encMap = getCachedEncMap();
  let updated = false;
  courses.forEach((c) => {
    if (c.enc) {
      encMap[c.clazzId] = c.enc;
      updated = true;
    } else if (encMap[c.clazzId]) {
      c.enc = encMap[c.clazzId];
    }
  });
  if (updated) saveCachedEncMap(encMap);
  setTimeout(() => {
    fetchPEncForCourses(courses);
  }, updated ? 200 : 500);
};

// 获取全部课程（用于课程进度与按课程忽略）
export const getAllCourses = () => {
  return new Promise((resolve) => {
    gmXmlhttpRequest({
      method: 'GET',
      url: API_COURSE_LIST,
      timeout: 15000,
      onload: (response) => {
        try {
          const data = JSON.parse(response.responseText);
          const courses = [];
          if (data && data.channelList) {
            data.channelList.forEach((channel) => {
              if (channel.cataid === '100000002' && channel.content && channel.content.course) {
                const courseData = channel.content.course.data;
                if (Array.isArray(courseData)) {
                  courseData.forEach((course) => {
                    courses.push({
                      courseId: course.id,
                      clazzId: channel.key,
                      cpi: channel.cpi,
                      courseName: course.name,
                      teacherName: course.teacherfactor || '',
                      enc: channel.content.enc || course.enc || '',
                      pEnc: channel.content.pEnc || course.pEnc || ''
                    });
                  });
                }
              }
            });
          }
          const uniqueCourseMap = new Map();
          courses.forEach((course) => {
            const key = `${course.courseId}_${course.clazzId}`;
            const existing = uniqueCourseMap.get(key);
            uniqueCourseMap.set(
              key,
              existing
                ? {
                    ...existing,
                    ...course,
                    enc: existing.enc || course.enc || '',
                    pEnc: existing.pEnc || course.pEnc || ''
                  }
                : course
            );
          });
          const uniqueCourses = Array.from(uniqueCourseMap.values());
          setTimeout(() => {
            extractEncFromDOM(uniqueCourses);
          }, 100);
          resolve(uniqueCourses);
        } catch (e) {
          console.error('[课程进度] 解析课程列表失败:', e);
          resolve([]);
        }
      },
      onerror: (err) => {
        console.error('[课程进度] 请求课程列表失败:', err);
        resolve([]);
      },
      ontimeout: () => resolve([])
    });
  });
};

// 获取单门课程学习进度（5 接口并行 + HTML 回退）
export const getCourseProgress = async (course) => {
  const courseEntryUrl = `https://mooc1.chaoxing.com/visit/stucoursemiddle?ismooc2=1&courseid=${course.courseId}&clazzid=${course.clazzId}&pageHeader=6`;

  let enc = course.enc;
  if (!enc) {
    enc = getCachedEncMap()[course.clazzId] || '';
  }

  let pEnc = course.pEnc;
  if (!pEnc) {
    pEnc = String(getCachedPEncMap()[course.clazzId] || '').replace(/^["']|["']$/g, '');
  }

  if (!pEnc) {
    pEnc = enc || 'stuenc_' + course.clazzId;
  }

  const baseParams = `clazzid=${course.clazzId}&courseid=${course.courseId}&cpi=${course.cpi}&ut=s&pEnc=${pEnc}`;
  const jobUrl = `https://stat2-ans.chaoxing.com/stat2/study-data/job?${baseParams}`;
  const pointUrl = 'https://stat2-ans.chaoxing.com/stat2/study-data/point';
  const aiEvaluateUrl = `https://stat2-ans.chaoxing.com/stat2/study-data/ai-evaluate-stat?${baseParams}`;
  const groupTaskUrl = `https://stat2-ans.chaoxing.com/stat2/study-data/groupTask?${baseParams}`;
  const taskPageUrl = courseEntryUrl;
  const refererUrl = `https://stat2-ans.chaoxing.com/study-data/index?courseid=${course.courseId}&clazzid=${course.clazzId}&cpi=${course.cpi}&ut=s`;

  return new Promise((resolve) => {
    let completedTasks = 0;
    let totalTasks = 0;
    let completionRate = '点击查看';
    const shouldFilter = false;
    let progressTaskCountConfirmed = false;
    let courseScore = '--';
    let chapterQuiz = '--';
    let ranking = '--';
    let aiPractice = '--';
    let groupTask = '--';

    let successCount = 0;
    const checkAllDone = () => {
      successCount += 1;
      if (successCount >= 5) {
        const unfinishedCount = Math.max(totalTasks - completedTasks, 0);
        resolve({
          ...course,
          totalTasks,
          completedTasks,
          completionRate,
          unfinishedTasks: [],
          unfinishedCount,
          studyDataUrl: courseEntryUrl,
          isComplete: totalTasks > 0 && completedTasks >= totalTasks,
          shouldFilter,
          progressTaskCountConfirmed,
          progressReadFailed: !progressTaskCountConfirmed,
          courseScore,
          chapterQuiz,
          ranking,
          aiPractice,
          groupTask
        });
      }
    };

    gmXmlhttpRequest({
      method: 'GET',
      url: jobUrl,
      timeout: 10000,
      headers: { 'X-Requested-With': 'XMLHttpRequest', Referer: refererUrl },
      onload: (response) => {
        try {
          const data = JSON.parse(response.responseText);
          if (data.status && data.data) {
            const jobData = data.data;
            ranking = jobData.jobRank ? `第${jobData.jobRank}名` : '--';
            chapterQuiz = jobData.job ? `${jobData.job}/${jobData.publishJobNum || jobData.job}` : '--';
            totalTasks = jobData.publishJobNum || jobData.job || 0;
            completedTasks = jobData.job || 0;
            completionRate = jobData.jobPer ? `${jobData.jobPer}%` : '0%';
            progressTaskCountConfirmed = true;

            const aiReach = jobData.aiEvaluateReachCount !== undefined ? jobData.aiEvaluateReachCount : '--';
            const pubLib = jobData.publishLibraryNum !== undefined ? jobData.publishLibraryNum : '--';
            aiPractice = aiReach !== '--' && pubLib !== '--' ? `${aiReach}/${pubLib}` : '--';

            const taskNum = jobData.taskNum !== undefined ? jobData.taskNum : '--';
            const pubTask = jobData.publishTaskNum !== undefined ? jobData.publishTaskNum : '--';
            groupTask = taskNum !== '--' && pubTask !== '--' ? `${taskNum}/${pubTask}` : '--';
          }
        } catch {}
        checkAllDone();
      },
      onerror: checkAllDone,
      ontimeout: checkAllDone
    });

    gmXmlhttpRequest({
      method: 'POST',
      url: pointUrl,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
        Referer: refererUrl
      },
      data: baseParams,
      timeout: 10000,
      onload: (response) => {
        try {
          const data = JSON.parse(response.responseText);
          if (data.ponits !== undefined) courseScore = `${data.ponits}分`;
        } catch {}
        checkAllDone();
      },
      onerror: checkAllDone,
      ontimeout: checkAllDone
    });

    gmXmlhttpRequest({
      method: 'GET',
      url: aiEvaluateUrl,
      timeout: 10000,
      headers: { 'X-Requested-With': 'XMLHttpRequest', Referer: refererUrl },
      onload: (response) => {
        try {
          const data = JSON.parse(response.responseText);
          if (data.status && data.data) {
            const aiData = data.data;
            const aiReach = aiData.aiEvaluateReachCount !== undefined ? aiData.aiEvaluateReachCount : '--';
            const pubLib = aiData.publishLibraryNum !== undefined ? aiData.publishLibraryNum : '--';
            aiPractice = aiReach !== '--' && pubLib !== '--' ? `${aiReach}/${pubLib}` : '--';
          }
        } catch {}
        checkAllDone();
      },
      onerror: checkAllDone,
      ontimeout: checkAllDone
    });

    gmXmlhttpRequest({
      method: 'GET',
      url: groupTaskUrl,
      timeout: 10000,
      headers: { 'X-Requested-With': 'XMLHttpRequest', Referer: refererUrl },
      onload: (response) => {
        try {
          const data = JSON.parse(response.responseText);
          if (data.status && data.data) {
            const taskData = data.data;
            const taskNum = taskData.taskNum !== undefined ? taskData.taskNum : '--';
            const pubTask = taskData.publishTaskNum !== undefined ? taskData.publishTaskNum : '--';
            groupTask = taskNum !== '--' && pubTask !== '--' ? `${taskNum}/${pubTask}` : '--';
          }
        } catch {}
        checkAllDone();
      },
      onerror: checkAllDone,
      ontimeout: checkAllDone
    });

    gmXmlhttpRequest({
      method: 'GET',
      url: taskPageUrl,
      timeout: 15000,
      headers: { 'X-Requested-With': 'XMLHttpRequest', Referer: 'https://mooc1.chaoxing.com/' },
      onload: (response) => {
        try {
          const taskData = extractTaskDataFromHTML(response.responseText || '');
          if (aiPractice === '--' && taskData.aiPractice !== '--') aiPractice = taskData.aiPractice;
          if (groupTask === '--' && taskData.groupTask !== '--') groupTask = taskData.groupTask;
          if (chapterQuiz === '--' && taskData.chapterQuiz !== '--') chapterQuiz = taskData.chapterQuiz;
        } catch {}
        checkAllDone();
      },
      onerror: checkAllDone,
      ontimeout: checkAllDone
    });
  });
};

// 串行限速加载所有未忽略课程进度
export const loadAllCourseProgress = async ({ onProgress } = {}) => {
  if (!isProgressEnabled()) {
    return { items: [], skippedDisabled: true };
  }
  const courses = await getAllCourses();
  const activeCourses = courses.filter((course) => !isCourseIgnored(course));
  if (activeCourses.length === 0) {
    return { items: [], skippedDisabled: false };
  }
  const requestDelay = getProgressDelay();
  const results = [];
  for (let i = 0; i < activeCourses.length; i += 1) {
    const course = activeCourses[i];
    if (isCourseIgnored(course)) continue;
    const result = await getCourseProgress(course);
    results.push(result);
    if (typeof onProgress === 'function') {
      onProgress(i + 1, activeCourses.length, result);
    }
    if (i < activeCourses.length - 1) {
      await delay(requestDelay);
    }
  }
  const sorted = results.filter((item) => !item.shouldFilter).sort(compareCourseProgress);
  return { items: sorted, skippedDisabled: false };
};
