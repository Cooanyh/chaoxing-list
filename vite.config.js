import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import monkey from 'vite-plugin-monkey';

export default defineConfig({
  build: {
    minify: 'esbuild'
  },
  plugins: [
    react(),
    tailwindcss(),
    monkey({
      entry: 'src/main.jsx',
      userscript: {
        name: '学习通作业/考试/任务列表（优化版）',
        namespace: 'https://github.com/Cooanyh',
        version: '2.6.0',
        author: '甜檸Cirtron (lcandy2); Modified by Coren',
        description:
          '【优化版】支持作业、考试与课程任务快速查看；提供深浅色主题、KPI概览、全局搜索、作业直达答题页、考试自动整卷预览、轻量/定时同步与配置导入导出。',
        license: 'AGPL-3.0-or-later',
        icon: 'https://www.google.com/s2/favicons?sz=64&domain=chaoxing.com',
        source: 'https://github.com/Cooanyh/chaoxing-list',
        match: [
          '*://i.chaoxing.com/*',
          '*://i.mooc.chaoxing.com/space/index*',
          '*://i.mooc.chaoxing.com/settings*',
          '*://mooc2-ans.chaoxing.com/*',
          '*://mooc1-api.chaoxing.com/work/stu-work*',
          '*://mooc1-api.chaoxing.com/exam-ans/exam/phone/examcode*',
          '*://mooc1.chaoxing.com/exam-ans/exam/test/examcode/examlist*',
          '*://mooc1.chaoxing.com/exam-ans/exam/test/reVersionTestStartNew*',
          '*://mooc2-ans.chaoxing.com/exam-ans/exam/test/reVersionTestStartNew*',
          '*://mooc1-api.chaoxing.com/exam-ans/exam/test/reVersionTestStartNew*',
          '*://mobilelearn.chaoxing.com/widget/pcpick/stu/index*'
        ],
        grant: [
          'GM_addStyle',
          'GM_xmlhttpRequest',
          'GM_getValue',
          'GM_setValue',
          'unsafeWindow'
        ],
        connect: [
          'mooc1-api.chaoxing.com',
          'mobilelearn.chaoxing.com',
          'stat2-ans.chaoxing.com',
          'mooc2-ans.chaoxing.com',
          'mooc1.chaoxing.com',
          'i.chaoxing.com',
          'task.chaoxing.com'
        ],
        'run-at': 'document-end'
      },
      build: {
        fileName: 'chaoxing-list.user.js'
      }
    })
  ]
});
