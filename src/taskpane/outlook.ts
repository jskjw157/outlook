/*
 * PDF Viewer PoC - Outlook Mobile Add-in
 * Platform detection and test case management
 */

/* global document, Office, window */

// Global functions for HTML onclick handlers
declare global {
  interface Window {
    loadTest: (testFile: string) => void;
    showMenu: () => void;
  }
}

Office.onReady((info) => {
  console.log('[Office.js] Ready');
  console.log('[Office.js] Host:', info.host);

  if (info.host === Office.HostType.Outlook) {
    initializeUI();
  } else {
    // For testing in browser without Outlook
    console.log('[Office.js] Not running in Outlook, initializing anyway for testing');
    initializeUI();
  }
});

function initializeUI(): void {
  // Detect and display platform info
  const platform = detectPlatform();
  updatePlatformDisplay(platform);

  // Set up global functions for HTML onclick handlers
  window.loadTest = loadTest;
  window.showMenu = showMenu;

  console.log('[UI] Initialized');
}

interface PlatformInfo {
  platform: string;
  host: string;
  userAgent: string;
}

function detectPlatform(): PlatformInfo {
  let platform = 'Unknown';
  let host = 'Unknown';

  try {
    // Office.context.platform values: iOS, Android, Mac, OfficeOnline, PC
    if (Office.context && Office.context.platform) {
      platform = Office.context.platform.toString();
    }

    if (Office.context && Office.context.host) {
      host = Office.context.host.toString();
    }
  } catch (e) {
    console.log('[Platform] Error detecting Office platform:', e);
  }

  // Fallback to user agent detection
  if (platform === 'Unknown') {
    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(ua)) {
      platform = 'iOS (UA detected)';
    } else if (/Android/.test(ua)) {
      platform = 'Android (UA detected)';
    } else if (/Mac/.test(ua)) {
      platform = 'Mac (UA detected)';
    } else if (/Windows/.test(ua)) {
      platform = 'Windows (UA detected)';
    }
  }

  console.log('[Platform] Detected:', { platform, host, userAgent: navigator.userAgent });

  return {
    platform,
    host,
    userAgent: navigator.userAgent
  };
}

function updatePlatformDisplay(info: PlatformInfo): void {
  const platformEl = document.getElementById('platform');
  const hostEl = document.getElementById('host');

  if (platformEl) {
    platformEl.textContent = info.platform;
    // Color code by platform
    if (info.platform.includes('iOS')) {
      platformEl.style.color = '#28a745';
    } else if (info.platform.includes('Android')) {
      platformEl.style.color = '#dc3545';
    } else {
      platformEl.style.color = '#007bff';
    }
  }

  if (hostEl) {
    hostEl.textContent = info.host;
  }
}

function loadTest(testFile: string): void {
  console.log('[Test] Loading:', testFile);

  const testMenu = document.getElementById('test-menu');
  const testContainer = document.getElementById('test-container');
  const testFrame = document.getElementById('test-frame') as HTMLIFrameElement;

  if (testMenu && testContainer && testFrame) {
    testMenu.style.display = 'none';
    testContainer.style.display = 'block';
    testFrame.src = `testcases/${testFile}`;
  }
}

function showMenu(): void {
  console.log('[Test] Returning to menu');

  const testMenu = document.getElementById('test-menu');
  const testContainer = document.getElementById('test-container');
  const testFrame = document.getElementById('test-frame') as HTMLIFrameElement;

  if (testMenu && testContainer && testFrame) {
    testMenu.style.display = 'block';
    testContainer.style.display = 'none';
    testFrame.src = '';
  }
}

// Export for potential module use
export { loadTest, showMenu, detectPlatform };
