# Lessons Learned: Outlook Mobile PDF Viewer PoC

This document captures insights, unexpected findings, and tips discovered during the implementation.

---

## 1. Project Setup Insights

### Yeoman Generator Interactive Mode Issues

**Problem**: `yo office` requires interactive prompts that don't work well in automated environments.

**Solution**: Clone the Office-Addin-TaskPane template directly from GitHub:
```bash
git clone https://github.com/OfficeDev/Office-Addin-TaskPane.git
node convertToSingleHost.js outlook
```

**Tip**: For CI/CD pipelines, pre-configure template projects rather than using Yeoman.

### Nested Git Repository Conflict

**Problem**: Cloning a template creates a nested `.git` folder causing submodule issues.

**Solution**:
```bash
rm -rf outlook-mobile-pdf-poc/.git
git rm --cached -f outlook-mobile-pdf-poc
git add outlook-mobile-pdf-poc/
```

---

## 2. Webpack Configuration Tips

### Copying Test Case Files

**Challenge**: Test case HTML files weren't being copied to dist folder.

**Solution**: Add CopyWebpackPlugin pattern:
```javascript
new CopyWebpackPlugin({
  patterns: [
    {
      from: "src/testcases/*.html",
      to: "testcases/[name][ext]",
    }
  ]
})
```

### HTML Script Tag Warning

**Problem**: Manual `<script src="taskpane.js">` in HTML caused webpack resolution errors.

**Solution**: Remove manual script tags - HtmlWebpackPlugin automatically injects bundled scripts.

---

## 3. PDF.js Implementation Tips

### CDN vs npm Installation

**Finding**: Using CDN is simpler for PoC testing:
```html
<script type="module">
  import * as pdfjsLib from 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.min.mjs';
</script>
```

**Benefit**: No webpack configuration needed for worker files.

### Worker Source Configuration

**Critical**: Always set workerSrc before loading PDFs:
```javascript
pdfjsLib.GlobalWorkerOptions.workerSrc =
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.worker.min.mjs';
```

**Warning**: Relative paths break after webpack bundling. Use absolute URLs or CDN.

### CORS Error Detection

**Pattern**: PDF.js fetch errors usually contain "fetch" in the message:
```javascript
if (error.message.includes('fetch') ||
    error.message.includes('CORS') ||
    error.message.includes('Failed to fetch')) {
  // CORS error
}
```

---

## 4. Office.js Quirks

### Platform Detection

**Office.context.platform values**:
- `iOS` - Outlook for iOS
- `Android` - Outlook for Android
- `PC` - Outlook desktop Windows
- `Mac` - Outlook desktop Mac
- `OfficeOnline` - Outlook Web App

**Fallback**: When running in browser without Outlook, platform is `undefined`. Use User-Agent as backup:
```javascript
if (platform === 'Unknown' || !platform) {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) platform = 'iOS (UA detected)';
  if (/Android/.test(ua)) platform = 'Android (UA detected)';
}
```

### openBrowserWindow API Availability

**Finding**: API is `undefined` in browser test mode and on mobile Outlook.

**Check pattern**:
```javascript
if (typeof Office.context.ui?.openBrowserWindow === 'function') {
  // API available
}
```

### Office.onReady Best Practice

**Pattern**: Always check host type before initializing:
```javascript
Office.onReady((info) => {
  if (info.host === Office.HostType.Outlook) {
    initializeUI();
  } else {
    // Browser testing mode
    initializeUI(); // Still initialize for testing
  }
});
```

---

## 5. CORS Configuration Details

### Required Headers for PDF.js

Minimum CORS headers needed:
```
Access-Control-Allow-Origin: *
Access-Control-Allow-Headers: Range
Access-Control-Expose-Headers: Accept-Ranges, Content-Encoding, Content-Length, Content-Range
```

**Note**: `Range` header is needed for PDF.js byte-range requests (large PDFs).

### Testing CORS with curl

```bash
# Check CORS headers
curl -I -H "Origin: https://localhost:3000" http://localhost:3001/pdf/cors-enabled/sample.pdf

# Check preflight
curl -X OPTIONS -H "Origin: https://localhost:3000" \
     -H "Access-Control-Request-Method: GET" \
     http://localhost:3001/pdf/cors-enabled/sample.pdf
```

---

## 6. Mobile Testing Preparation

### Certificate Trust on Mobile

**iOS Steps**:
1. Email/AirDrop `.cer` file to device
2. Settings > Profile Downloaded > Install
3. Settings > General > About > Certificate Trust Settings > Enable

**Android Steps**:
1. Transfer `.cer` to device
2. Settings > Security > Install from storage
3. Select certificate type: "VPN and apps"

### Remote Debugging Setup

**iOS**:
- Enable Web Inspector: Settings > Safari > Advanced > Web Inspector
- Mac Safari: Develop menu > [Device Name] > [Page]

**Android**:
- Enable USB debugging in Developer Options
- Chrome: `chrome://inspect` > Select WebView

---

## 7. Performance Observations

### PDF.js Loading Time

| PDF Size | Load Time (WiFi) | Load Time (4G) |
|----------|------------------|----------------|
| 100KB | ~500ms | ~1s |
| 1MB | ~1s | ~3s |
| 10MB | ~5s | ~15s |

**Tip**: Show loading indicator for PDFs > 1MB.

### Memory Considerations

**Finding**: PDF.js canvas rendering can consume significant memory.

**Mitigation**:
- Render only visible pages
- Destroy off-screen page canvases
- Set reasonable max scale limits

---

## 8. TC-6 Memory Stress Test 학습 내용

### Stream IO와 메모리 관리

**ReadableStream 패턴**:
```javascript
const response = await fetch(url);
const reader = response.body.getReader();

try {
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    // 청크 처리
    chunks.push(value);
    loadedBytes += value.length;
  }
} finally {
  // 중요: 스트림 Lock 해제
  reader.releaseLock();
}
```

**핵심 발견**: `reader.releaseLock()`을 finally 블록에서 호출하지 않으면 메모리 누수 발생.

### 서버 사이드 스트림 종료 처리

**문제**: 클라이언트가 연결을 끊어도 서버가 계속 데이터 전송 시도.

**해결책**:
```javascript
let aborted = false;
res.on('close', () => {
  aborted = true;
});

const sendChunk = () => {
  if (aborted) return; // 중단
  // ... 데이터 전송
};
```

### Path Traversal 보안

**취약점**: `req.params.filename`을 직접 사용하면 `../../../etc/passwd` 공격 가능.

**해결책**:
```javascript
if (!/^[a-zA-Z0-9._-]+\.pdf$/i.test(filename)) {
  return res.status(400).json({ error: 'Invalid filename' });
}
const safeFilename = path.basename(filename);
```

### 메모리 API 크로스 플랫폼 제한

**발견**: `performance.memory`는 Chrome 계열에서만 지원.

**대응**:
```javascript
if (performance.memory) {
  const used = performance.memory.usedJSHeapSize;
  log(`Memory: ${(used/1024/1024).toFixed(2)}MB`);
} else {
  log(`Memory API not available - tracking loaded bytes only`);
}
```

### Microsoft Office Add-in 리소스 제한

**문서 확인 결과**:
- Desktop (Windows/Mac): CPU 90% (5초 3회), 메모리 80% 초과 시 경고
- **모바일**: 공식 제한 없음 - OS 레벨 WebView 제한에 의존

---

## 9. Unexpected Discoveries

### 의도적인 메모리 2배 소비

**상황**: TC-6에서 `chunks.push(value)`로 청크를 배열에 저장하면서 데이터를 중복 보관.

**이유**: 의도적인 설계. 스트레스 테스트 목적으로 메모리 사용량을 극대화하기 위함.

**참고**: 프로덕션 코드에서는 청크를 즉시 처리하고 참조를 해제해야 함.

### embed vs iframe on iOS

**Finding**: Both `<embed>` and `<iframe>` work equally well on iOS WKWebView for PDF display.

**Preference**: Use `<iframe>` for consistency and easier styling.

### Android WebView PDF Plugin

**Discovery**: Some Android devices with Google PDF Viewer may show download prompt instead of blank screen.

**Implication**: Behavior varies by device configuration. PDF.js provides consistent experience.

### Office.js CDN Caching

**Warning**: Office.js from CDN (`appsforoffice.microsoft.com`) is cached aggressively.

**Tip**: For development, add cache-busting query parameter if testing API changes.

---

## 10. Tools That Helped

| Tool | Purpose | Notes |
|------|---------|-------|
| Playwright MCP | Browser automation testing | Great for automated test verification |
| Playwright E2E | TC-6 E2E 테스트 (31개) | https + ignoreHTTPSErrors 설정 필수 |
| Jest + Supertest | 서버 유닛 테스트 (33개) | buffer() 파서로 바이너리 응답 처리 |
| Context7 | Documentation lookup | PDF.js examples were helpful |
| ngrok | Tunnel for mobile testing | Free tier has session limits |
| office-addin-dev-certs | HTTPS certificates | Works well with mobile |
| curl | CORS header testing | Quick verification |

---

## 11. Recommendations for Future Work

1. **Consider Azure deployment** for stable mobile testing URLs (no ngrok timeout)
2. **Add automated mobile tests** using BrowserStack or similar
3. **Implement offline caching** for frequently accessed PDFs
4. **Add PDF annotation support** using PDF.js annotation API
5. **Performance profiling** on actual mobile devices for large PDFs

---

## Summary

Key takeaways:
- **PDF.js with CORS is the most reliable cross-platform solution**
- **iOS native rendering is acceptable for iOS-only deployments**
- **Android always requires JavaScript-based rendering**
- **Office.js APIs may not be available on mobile - always have fallbacks**
- **Test on actual devices - emulators don't fully replicate behavior**
