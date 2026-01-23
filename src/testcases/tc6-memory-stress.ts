/*
 * TC-6: Memory Stress Test
 * Stream IO를 사용하여 Add-in 메모리에 데이터를 직접 적재
 */

// PDF.js types
declare const pdfjsLib: any;

// Global state
let memoryBlobs: Uint8Array[] = [];  // 누적 저장을 위한 배열
let pdfDoc: any = null;
let isLoading = false;
let totalLoadedMB = 0;  // 총 누적 메모리

// DOM Elements (initialized after DOM ready)
let logContainer: HTMLElement;
let progressFill: HTMLElement;
let loadedBytesEl: HTMLElement;
let memoryUsageEl: HTMLElement;
let sizeInput: HTMLInputElement;
let btnLoad: HTMLButtonElement;
let btnPdf: HTMLButtonElement;
let pdfContainerEl: HTMLElement;

// Logging (safe - works even if logContainer not yet initialized)
function log(msg: string, type: string = 'info') {
  console.log(`[TC-6] ${msg}`);

  // Try to get logContainer if not yet initialized
  const container = logContainer || document.getElementById('logContainer');
  if (!container) return;

  const entry = document.createElement('div');
  entry.className = `log-entry log-${type}`;
  const time = new Date().toLocaleTimeString();
  entry.textContent = `[${time}] ${msg}`;
  container.appendChild(entry);
  container.scrollTop = container.scrollHeight;
}

// Memory monitoring
function updateMemoryUsage(): { used: number; total: number; usedMB: string; totalMB: string } | null {
  const perf = performance as any;
  if (perf.memory) {
    const used = perf.memory.usedJSHeapSize;
    const total = perf.memory.totalJSHeapSize;
    const usedMB = (used / 1024 / 1024).toFixed(2);
    const totalMB = (total / 1024 / 1024).toFixed(2);
    memoryUsageEl.textContent = `Memory: ${usedMB}MB / ${totalMB}MB`;
    return { used, total, usedMB, totalMB };
  } else {
    memoryUsageEl.textContent = 'Memory: N/A';
    return null;
  }
}

// Size control (no upper limit - test until crash)
function adjustSize(delta: number) {
  let current = parseInt(sizeInput.value) || 50;
  current = Math.max(1, current + delta);  // 상한 제거
  sizeInput.value = String(current);
  updatePresetButtons(current);
}

function setSize(size: number) {
  sizeInput.value = String(size);
  updatePresetButtons(size);
}

function updatePresetButtons(size: number) {
  document.querySelectorAll('.preset-btn').forEach((btn) => {
    const btnSize = parseInt(btn.textContent || '0');
    btn.classList.toggle('active', btnSize === size);
  });
}

// Clear memory
function clearMemory() {
  const prevCount = memoryBlobs.length;
  const prevTotal = totalLoadedMB;
  memoryBlobs = [];  // 배열 비우기
  totalLoadedMB = 0;
  if (pdfDoc) {
    pdfDoc.destroy();
    pdfDoc = null;
  }
  pdfContainerEl.classList.remove('visible');
  progressFill.style.width = '0%';
  progressFill.textContent = '0%';
  loadedBytesEl.textContent = '0 bytes loaded (Total: 0MB)';
  log(`Memory cleared: ${prevCount} chunks, ${prevTotal.toFixed(2)}MB freed (GC pending)`, 'warn');
  updateMemoryUsage();
}

// Main stress test
async function runStressTest() {
  if (isLoading) return;

  const sizeMB = parseInt(sizeInput.value) || 50;
  const url = `/stream/stress-test/${sizeMB}`;

  isLoading = true;
  btnLoad.disabled = true;
  btnPdf.disabled = true;

  log(`Starting stress test: ${sizeMB}MB (Chunk #${memoryBlobs.length + 1})...`);
  log(`Current total: ${totalLoadedMB.toFixed(2)}MB in ${memoryBlobs.length} chunks`);
  log(`URL: ${url}`);

  const startMem = updateMemoryUsage();
  if (startMem) {
    log(`Initial memory: ${startMem.usedMB}MB`, 'info');
  }

  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  let newBlob: Uint8Array | null = null;

  try {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    reader = response.body!.getReader();
    const contentLength = +(response.headers.get('Content-Length') || 0);

    log(`Content-Length: ${(contentLength / 1024 / 1024).toFixed(2)}MB`);

    // Pre-allocate buffer for this chunk
    newBlob = new Uint8Array(contentLength);
    let receivedLength = 0;

    log(`Buffer pre-allocated: ${sizeMB}MB (adding to existing ${totalLoadedMB.toFixed(2)}MB)`);

    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      // Write directly to pre-allocated buffer
      newBlob.set(value, receivedLength);
      receivedLength += value.length;

      // Update progress
      const percent = Math.round((receivedLength / contentLength) * 100);
      progressFill.style.width = percent + '%';
      progressFill.textContent = percent + '%';
      const currentMB = receivedLength / 1024 / 1024;
      loadedBytesEl.textContent = `${currentMB.toFixed(2)}MB loaded (Total: ${(totalLoadedMB + currentMB).toFixed(2)}MB)`;

      // Update memory periodically
      if (receivedLength % (5 * 1024 / 1024) < value.length) {
        updateMemoryUsage();
      }
    }

    // 성공 시 배열에 추가 (누적)
    memoryBlobs.push(newBlob);
    totalLoadedMB += sizeMB;

    log(`SUCCESS: ${sizeMB}MB loaded (Chunk #${memoryBlobs.length})`, 'success');
    log(`TOTAL: ${totalLoadedMB.toFixed(2)}MB in ${memoryBlobs.length} chunks`, 'success');

    const endMem = updateMemoryUsage();
    if (endMem && startMem) {
      const delta = ((endMem.used - startMem.used) / 1024 / 1024).toFixed(2);
      log(`Memory delta: +${delta}MB`, 'success');
    }

    loadedBytesEl.textContent = `Total: ${totalLoadedMB.toFixed(2)}MB in ${memoryBlobs.length} chunks`;

  } catch (error: any) {
    log(`ERROR: ${error.message}`, 'error');
    log(`CRASH at ${totalLoadedMB.toFixed(2)}MB + ${sizeMB}MB attempt`, 'error');
    log('Memory limit likely exceeded!', 'error');
    progressFill.style.width = '0%';
    progressFill.textContent = 'Failed';
  } finally {
    // Release stream lock to prevent memory leak
    if (reader) {
      try {
        reader.releaseLock();
      } catch (e) {
        // Reader already released, ignore
      }
    }
    isLoading = false;
    btnLoad.disabled = false;
    btnPdf.disabled = false;
  }
}

// Load PDF list from server
async function loadPdfList() {
  const pdfSelect = document.getElementById('pdfSelect') as HTMLSelectElement;
  try {
    const response = await fetch('/api/pdfs');
    if (!response.ok) throw new Error('Failed to fetch PDF list');

    const data = await response.json();
    pdfSelect.innerHTML = data.pdfs.map((pdf: any) =>
      `<option value="${encodeURIComponent(pdf.name)}">${pdf.name} (${pdf.sizeMB}MB)</option>`
    ).join('');

    log(`PDF list loaded: ${data.pdfs.length} files`);
  } catch (error: any) {
    log(`Failed to load PDF list: ${error.message}`, 'error');
    pdfSelect.innerHTML = '<option value="sample.pdf">sample.pdf (fallback)</option>';
  }
}

// Real PDF stream test
async function loadRealPdfStream() {
  if (isLoading) return;

  const pdfSelect = document.getElementById('pdfSelect') as HTMLSelectElement;
  const filename = decodeURIComponent(pdfSelect.value) || 'sample.pdf';
  const url = `/stream/pdf/${encodeURIComponent(filename)}`;

  isLoading = true;
  btnLoad.disabled = true;
  btnPdf.disabled = true;

  log(`Loading PDF via stream: ${filename}`);

  try {
    // Fetch PDF as stream
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const buffer = await response.arrayBuffer();
    log(`PDF loaded to memory: ${(buffer.byteLength / 1024).toFixed(2)}KB`);

    // Check if PDF.js is available (CDN may be blocked on mobile)
    if (typeof pdfjsLib === 'undefined') {
      log('PDF.js not loaded (CDN blocked?). PDF loaded to memory but cannot render.', 'warn');
      log(`Memory test successful: ${(buffer.byteLength / 1024).toFixed(2)}KB in memory`, 'success');
      updateMemoryUsage();
      return;
    }
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.worker.min.mjs';

    log('PDF.js loaded, rendering...');

    // Load PDF from buffer (not URL)
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buffer),
      cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
      cMapPacked: true,
    });

    pdfDoc = await loadingTask.promise;
    log(`PDF parsed: ${pdfDoc.numPages} page(s)`, 'success');

    // Render first page
    const page = await pdfDoc.getPage(1);
    const scale = 1.5;
    const viewport = page.getViewport({ scale });

    const canvas = document.getElementById('pdf-canvas') as HTMLCanvasElement;
    const context = canvas.getContext('2d')!;
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({
      canvasContext: context,
      viewport: viewport
    }).promise;

    pdfContainerEl.classList.add('visible');
    log('PDF rendered successfully', 'success');
    updateMemoryUsage();

  } catch (error: any) {
    log(`PDF Error: ${error.message}`, 'error');
  } finally {
    isLoading = false;
    btnLoad.disabled = false;
    btnPdf.disabled = false;
  }
}

// Initialize
function init() {
  // Get DOM elements
  logContainer = document.getElementById('logContainer')!;
  progressFill = document.getElementById('progressFill')!;
  loadedBytesEl = document.getElementById('loadedBytes')!;
  memoryUsageEl = document.getElementById('memoryUsage')!;
  sizeInput = document.getElementById('sizeInput') as HTMLInputElement;
  btnLoad = document.getElementById('btnLoad') as HTMLButtonElement;
  btnPdf = document.getElementById('btnPdf') as HTMLButtonElement;
  pdfContainerEl = document.getElementById('pdfContainer')!;

  // Detect platform
  const ua = navigator.userAgent;
  let platform = 'Unknown';
  if (/iPad|iPhone|iPod/.test(ua)) platform = 'iOS';
  else if (/Android/.test(ua)) platform = 'Android';
  else if (/Windows/.test(ua)) platform = 'Windows';
  else if (/Mac/.test(ua)) platform = 'macOS';

  document.getElementById('platform')!.textContent = platform;

  // Check memory API
  const hasMemoryApi = !!(performance as any).memory;
  const memoryApiEl = document.getElementById('memoryApi')!;
  memoryApiEl.textContent = hasMemoryApi ? 'Supported' : 'Not Supported';
  memoryApiEl.style.color = hasMemoryApi ? '#28a745' : '#dc3545';

  log(`Platform: ${platform}`);
  log(`User Agent: ${ua.substring(0, 60)}...`);
  log(`Memory API: ${hasMemoryApi ? 'Available' : 'Not available'}`);

  updateMemoryUsage();

  // Size input change handler
  sizeInput.addEventListener('change', () => {
    let val = parseInt(sizeInput.value) || 50;
    val = Math.max(1, Math.min(500, val));
    sizeInput.value = String(val);
    updatePresetButtons(val);
  });

  // Load PDF list
  loadPdfList();
}

// Expose functions to window for onclick handlers IMMEDIATELY
(window as any).adjustSize = adjustSize;
(window as any).setSize = setSize;
(window as any).clearMemory = clearMemory;
(window as any).runStressTest = runStressTest;
(window as any).loadRealPdfStream = loadRealPdfStream;

// Main initialization logic
function onDocumentReady() {
  console.log('[TC-6] Document ready, readyState:', document.readyState);

  try {
    // Try Office.js if available
    if (typeof Office !== 'undefined' && Office.onReady) {
      console.log('[TC-6] Office.js detected, calling onReady');

      Office.onReady((info) => {
        console.log('[TC-6] Office.js ready');
        init();  // init first to setup logContainer
        log(`Office.js ready - Host: ${info.host || 'N/A'}, Platform: ${info.platform || 'N/A'}`, 'success');
      });

      // Fallback if Office.onReady doesn't fire within 3 seconds
      setTimeout(() => {
        const platformEl = document.getElementById('platform');
        if (platformEl && platformEl.textContent?.includes('Detecting')) {
          console.log('[TC-6] Office.js timeout, using fallback');
          init();  // init first to setup logContainer
          log('Office.js timeout - initializing standalone', 'warn');
        }
      }, 3000);
    } else {
      // Office.js not available, initialize immediately
      console.log('[TC-6] Office.js not available, initializing standalone');
      init();  // init first to setup logContainer
      log('Office.js not available - standalone mode', 'warn');
    }
  } catch (e) {
    // Error during Office.js initialization - still init
    console.error('[TC-6] Error during initialization:', e);
    init();  // init first to setup logContainer
    log(`Initialization error: ${e} - continuing anyway`, 'error');
  }
}

// CRITICAL: Check if DOMContentLoaded already fired (defer script timing issue)
// When office.js loads slowly, DOMContentLoaded may fire before this script runs
if (document.readyState === 'loading') {
  // DOM still loading, wait for DOMContentLoaded
  console.log('[TC-6] DOM loading, waiting for DOMContentLoaded');
  document.addEventListener('DOMContentLoaded', onDocumentReady);
} else {
  // DOM already ready (interactive or complete), run immediately
  console.log('[TC-6] DOM already ready, running immediately');
  onDocumentReady();
}
