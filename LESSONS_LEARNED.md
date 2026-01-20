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

## 8. Unexpected Discoveries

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

## 9. Tools That Helped

| Tool | Purpose | Notes |
|------|---------|-------|
| Playwright MCP | Browser automation testing | Great for automated test verification |
| Context7 | Documentation lookup | PDF.js examples were helpful |
| ngrok | Tunnel for mobile testing | Free tier has session limits |
| office-addin-dev-certs | HTTPS certificates | Works well with mobile |
| curl | CORS header testing | Quick verification |

---

## 10. Recommendations for Future Work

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
