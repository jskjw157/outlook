# Edge Cases & Fallback Scenarios

This document defines edge cases, error handling, and fallback scenarios for the Outlook Mobile PDF Viewer implementation.

---

## 1. Network & Connectivity Issues

### 1.1 Network Disconnection During PDF Loading

**Scenario**: User loses network connectivity while PDF is being fetched.

**Detection**:
```javascript
window.addEventListener('offline', () => {
  showOfflineMessage();
});

// PDF.js error handling
loadingTask.promise.catch((error) => {
  if (!navigator.onLine) {
    showNetworkError('네트워크 연결이 끊어졌습니다.');
  }
});
```

**Fallback**:
- Show clear error message
- Provide retry button
- If PDF was partially loaded, offer to continue when online

### 1.2 Slow Network / Timeout

**Scenario**: PDF takes too long to load on slow mobile networks.

**Detection**:
```javascript
const TIMEOUT_MS = 30000; // 30 seconds

const timeoutPromise = new Promise((_, reject) => {
  setTimeout(() => reject(new Error('TIMEOUT')), TIMEOUT_MS);
});

Promise.race([loadingTask.promise, timeoutPromise])
  .catch((error) => {
    if (error.message === 'TIMEOUT') {
      showTimeoutError();
    }
  });
```

**Fallback**:
- Show progress indicator
- Offer download link as alternative
- Allow user to extend timeout

---

## 2. PDF File Issues

### 2.1 Corrupted PDF File

**Scenario**: PDF file is corrupted or malformed.

**Detection**:
```javascript
loadingTask.promise.catch((error) => {
  if (error.name === 'InvalidPDFException') {
    showCorruptedPdfError();
  }
});
```

**Fallback**:
- Display user-friendly error message
- Suggest contacting PDF source
- Offer to open in external browser

### 2.2 Password-Protected PDF

**Scenario**: PDF requires password to open.

**Detection**:
```javascript
loadingTask.promise.catch((error) => {
  if (error.name === 'PasswordException') {
    if (error.code === 1) { // Need password
      showPasswordPrompt();
    } else if (error.code === 2) { // Incorrect password
      showIncorrectPasswordError();
    }
  }
});
```

**Fallback**:
- Show password input dialog
- Retry with entered password
- Limit retry attempts (3 times)

### 2.3 Very Large PDF (50MB+)

**Scenario**: PDF file exceeds reasonable size for mobile viewing.

**Detection**:
```javascript
// Check file size before loading
async function checkPdfSize(url) {
  const response = await fetch(url, { method: 'HEAD' });
  const size = parseInt(response.headers.get('Content-Length'), 10);

  if (size > 50 * 1024 * 1024) { // 50MB
    return { allowed: false, size };
  }
  return { allowed: true, size };
}
```

**Fallback**:
- Warn user about file size
- Offer download instead of in-app viewing
- Implement streaming/pagination for large files

**Memory Management**:
```javascript
// Render only visible pages
// Destroy off-screen page canvases
function cleanupOffscreenPages(currentPage, buffer = 2) {
  for (const [pageNum, canvas] of pageCache) {
    if (Math.abs(pageNum - currentPage) > buffer) {
      canvas.remove();
      pageCache.delete(pageNum);
    }
  }
}
```

---

## 3. URL & Encoding Issues

### 3.1 Special Characters in PDF URL

**Scenario**: PDF URL contains special characters (Korean, spaces, etc.)

**Handling**:
```javascript
function sanitizePdfUrl(url) {
  try {
    // Ensure proper encoding
    const parsed = new URL(url);
    return parsed.href; // URL constructor handles encoding
  } catch (error) {
    // Fallback: manual encoding
    return encodeURI(url);
  }
}

// Usage
const safeUrl = sanitizePdfUrl('https://example.com/문서 이름.pdf');
```

### 3.2 Invalid URL Format

**Scenario**: URL is malformed or invalid.

**Detection**:
```javascript
function isValidPdfUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

if (!isValidPdfUrl(pdfUrl)) {
  showInvalidUrlError();
}
```

---

## 4. Task Pane Lifecycle Issues

### 4.1 Task Pane Closed During PDF Loading

**Scenario**: User closes task pane while PDF is still loading.

**Handling**:
```javascript
let abortController = new AbortController();

// Start loading
async function loadPdf(url) {
  abortController = new AbortController();

  try {
    const response = await fetch(url, {
      signal: abortController.signal
    });
    // Process PDF
  } catch (error) {
    if (error.name === 'AbortError') {
      console.log('PDF loading cancelled');
    }
  }
}

// Cancel on close
window.addEventListener('beforeunload', () => {
  abortController.abort();
});
```

### 4.2 Memory Cleanup on Close

```javascript
function cleanup() {
  // Destroy PDF.js document
  if (pdfDocument) {
    pdfDocument.destroy();
    pdfDocument = null;
  }

  // Clear canvas cache
  pageCache.clear();

  // Remove event listeners
  window.removeEventListener('resize', handleResize);
}

window.addEventListener('beforeunload', cleanup);
```

---

## 5. Platform-Specific Fallbacks

### 5.1 PDF.js Load Failure

**Scenario**: PDF.js library fails to load (CDN down, etc.)

**Detection & Fallback**:
```javascript
async function loadPdfJsWithFallback() {
  const cdnUrls = [
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.min.mjs',
    'https://unpkg.com/pdfjs-dist@4.0.379/build/pdf.min.mjs',
    '/local-fallback/pdf.min.mjs' // Local copy
  ];

  for (const url of cdnUrls) {
    try {
      const module = await import(url);
      return module;
    } catch (error) {
      console.warn(`Failed to load PDF.js from ${url}`);
    }
  }

  throw new Error('All PDF.js sources failed');
}
```

### 5.2 CORS Error Fallback UI

**Scenario**: CORS prevents PDF loading.

**Fallback**:
```javascript
function showCorsErrorFallback(pdfUrl) {
  const container = document.getElementById('pdf-container');
  container.innerHTML = `
    <div class="cors-error">
      <h3>PDF를 직접 표시할 수 없습니다</h3>
      <p>보안 설정으로 인해 PDF를 앱 내에서 볼 수 없습니다.</p>
      <div class="actions">
        <a href="${pdfUrl}" download class="btn-primary">
          PDF 다운로드
        </a>
        <button onclick="copyToClipboard('${pdfUrl}')" class="btn-secondary">
          링크 복사
        </button>
      </div>
    </div>
  `;
}
```

### 5.3 API Unavailable Fallback

**Scenario**: openBrowserWindow API not available on mobile.

**Fallback**:
```javascript
function openPdfExternal(url) {
  // Try Office API first
  if (Office.context?.ui?.openBrowserWindow) {
    Office.context.ui.openBrowserWindow(url);
    return;
  }

  // Fallback: window.open (may be blocked on mobile)
  const newWindow = window.open(url, '_blank');

  if (!newWindow) {
    // Final fallback: show manual link
    showManualLinkUI(url);
  }
}

function showManualLinkUI(url) {
  const modal = document.createElement('div');
  modal.className = 'manual-link-modal';
  modal.innerHTML = `
    <h3>외부 브라우저에서 열기</h3>
    <p>아래 링크를 길게 눌러 복사한 후 브라우저에서 열어주세요:</p>
    <input type="text" value="${url}" readonly onclick="this.select()">
  `;
  document.body.appendChild(modal);
}
```

---

## 6. WebView Version Fallback

### 6.1 Outdated WebView Detection

**Scenario**: Android WebView version is too old for PDF.js.

**Detection**:
```javascript
function checkWebViewVersion() {
  const ua = navigator.userAgent;

  // Extract Chrome/WebView version
  const match = ua.match(/Chrome\/(\d+)/);
  if (match) {
    const version = parseInt(match[1], 10);
    // PDF.js 4.x requires Chrome 90+
    if (version < 90) {
      return { supported: false, version };
    }
  }

  return { supported: true };
}

const webViewCheck = checkWebViewVersion();
if (!webViewCheck.supported) {
  showWebViewUpdateWarning(webViewCheck.version);
}
```

**Fallback**:
- Show warning about outdated WebView
- Suggest updating Chrome/Android System WebView
- Offer download link as alternative

---

## 7. Recovery Strategies

### 7.1 Automatic Retry Logic

```javascript
async function loadWithRetry(url, maxRetries = 3, delay = 1000) {
  let lastError;

  for (let i = 0; i < maxRetries; i++) {
    try {
      return await pdfjsLib.getDocument(url).promise;
    } catch (error) {
      lastError = error;
      console.warn(`Attempt ${i + 1} failed:`, error.message);

      // Don't retry CORS errors
      if (error.message.includes('CORS') || error.message.includes('fetch')) {
        break;
      }

      // Wait before retry
      await new Promise(resolve => setTimeout(resolve, delay * (i + 1)));
    }
  }

  throw lastError;
}
```

### 7.2 Error Reporting

```javascript
function reportError(error, context) {
  const errorData = {
    message: error.message,
    name: error.name,
    context: context,
    platform: Office.context?.platform || 'unknown',
    timestamp: new Date().toISOString(),
    userAgent: navigator.userAgent
  };

  // Send to your error tracking service
  console.error('[PDF Viewer Error]', errorData);

  // Optional: send to backend
  // fetch('/api/errors', {
  //   method: 'POST',
  //   body: JSON.stringify(errorData)
  // });
}
```

---

## 8. User Feedback Messages

### Standard Error Messages

| Error Type | Korean Message | Action |
|------------|---------------|--------|
| CORS Error | PDF를 불러올 수 없습니다 | 다운로드 링크 제공 |
| Network Error | 네트워크 연결을 확인해주세요 | 재시도 버튼 |
| Timeout | 로딩 시간이 초과되었습니다 | 재시도/다운로드 |
| Corrupted PDF | PDF 파일이 손상되었습니다 | 원본 확인 요청 |
| Large File | 파일이 너무 큽니다 (50MB 초과) | 다운로드 권장 |
| Password Required | 비밀번호가 필요한 PDF입니다 | 비밀번호 입력 |
| WebView Outdated | 브라우저를 업데이트해주세요 | 업데이트 안내 |

---

## Summary Checklist

- [ ] Network disconnection handling
- [ ] Timeout with configurable duration
- [ ] Corrupted PDF detection
- [ ] Password-protected PDF support
- [ ] Large file warning (50MB+)
- [ ] Special character URL encoding
- [ ] Task pane close cleanup
- [ ] PDF.js CDN fallback
- [ ] CORS error user-friendly UI
- [ ] openBrowserWindow fallback
- [ ] WebView version check
- [ ] Automatic retry (3 attempts)
- [ ] Error reporting mechanism
- [ ] Korean error messages
