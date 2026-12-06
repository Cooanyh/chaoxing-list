import { detectRoute } from './pages/router.js';
import { takeoverChaoxingPage } from './pages/domTakeover.js';
import { initHostFrame } from './pages/hostFrame.js';
import { startExamAutoFullPreview } from './pages/examAutoPreview.js';
import { startPcpickAutoOpen } from './pages/pcpickAutoOpen.js';
import { mountDashboardApp } from './shadowMount.jsx';

const bootstrap = () => {
  const route = detectRoute();

  switch (route) {
    case 'home':
      initHostFrame({ includeDarkSync: true });
      break;
    case 'legacyHome':
      initHostFrame({ includeDarkSync: false });
      break;
    case 'exam_take':
      startExamAutoFullPreview();
      break;
    case 'pcpick_auto':
      startPcpickAutoOpen();
      break;
    case 'dashboard':
    case 'todo':
    case 'homework':
    case 'exam':
    case 'activities':
      takeoverChaoxingPage({ keepWatchHtmlStyle: route === 'exam' });
      mountDashboardApp({ initialView: route, route });
      break;
    case 'dev_preview':
      mountDashboardApp({ initialView: 'dashboard', route });
      break;
    default:
      break;
  }
};

bootstrap();
