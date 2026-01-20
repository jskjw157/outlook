# Architecture Recommendations: Outlook Mobile PDF Viewer

Based on PoC testing results, this document provides implementation guidance for PDF viewing in Outlook Mobile Add-ins.

---

## Recommended Architecture: PDF.js with CORS (Option A)

### Why PDF.js?

| Factor | Native iframe | PDF.js |
|--------|---------------|--------|
| iOS Support | ✅ Works | ✅ Works |
| Android Support | ❌ Fails | ✅ Works |
| Cross-platform | ❌ No | ✅ Yes |
| Customization | ❌ Limited | ✅ Full control |
| Error Handling | ❌ Limited | ✅ Programmable |

### Implementation Checklist

1. **Server-Side CORS Configuration (Required)**

```javascript
// Express.js CORS middleware
app.use('/pdf', cors({
  origin: '*', // Or specific Outlook domains
  methods: ['GET', 'OPTIONS'],
  allowedHeaders: ['Range', 'Content-Type'],
  exposedHeaders: [
    'Accept-Ranges',
    'Content-Encoding',
    'Content-Length',
    'Content-Range'
  ]
}));

// Set Content-Type header
app.get('/pdf/:filename', (req, res) => {
  res.setHeader('Content-Type', 'application/pdf');
  res.sendFile(pdfPath);
});
```

2. **Required CORS Headers**

```
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET, OPTIONS
Access-Control-Allow-Headers: Range
Access-Control-Expose-Headers: Accept-Ranges, Content-Encoding, Content-Length, Content-Range
```

3. **PDF.js Integration**

```html
<!-- Use CDN for simplicity -->
<script type="module">
  import * as pdfjsLib from 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.min.mjs';

  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.worker.min.mjs';

  async function renderPDF(url, canvasId) {
    const loadingTask = pdfjsLib.getDocument(url);
    const pdf = await loadingTask.promise;
    const page = await pdf.getPage(1);

    const canvas = document.getElementById(canvasId);
    const context = canvas.getContext('2d');
    const viewport = page.getViewport({ scale: 1.5 });

    canvas.width = viewport.width;
    canvas.height = viewport.height;

    await page.render({
      canvasContext: context,
      viewport: viewport
    }).promise;
  }
</script>
```

---

## Alternative: Platform-Specific Approach (Option B)

If CORS cannot be configured on the PDF server, use platform detection:

```typescript
function renderPDF(pdfUrl: string): void {
  const platform = Office.context.platform;

  switch (platform) {
    case Office.PlatformType.iOS:
      // iOS: Use native iframe (no CORS needed for same-origin)
      renderNativeIframe(pdfUrl);
      break;

    case Office.PlatformType.Android:
      // Android: Must use PDF.js or show download link
      if (isCorsEnabled(pdfUrl)) {
        renderWithPdfJs(pdfUrl);
      } else {
        showDownloadLink(pdfUrl);
      }
      break;

    default:
      // Desktop/Web: Use native or PDF.js
      renderNativeIframe(pdfUrl);
  }
}

function renderNativeIframe(url: string): void {
  const iframe = document.createElement('iframe');
  iframe.src = url;
  iframe.style.width = '100%';
  iframe.style.height = '100vh';
  document.getElementById('pdf-container').appendChild(iframe);
}

function showDownloadLink(url: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.textContent = 'Download PDF';
  link.target = '_blank';
  document.getElementById('pdf-container').appendChild(link);
}
```

---

## Proxy Server Option (When CORS Cannot Be Controlled)

If the PDF source server cannot be modified, implement a proxy:

### Architecture Diagram

```
[Outlook Add-in] --> [Your Proxy Server] --> [External PDF Server]
                     (adds CORS headers)
```

### Proxy Implementation (Node.js)

```javascript
const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');

const app = express();

// Enable CORS for all origins
app.use(cors());

// Proxy endpoint
app.get('/proxy-pdf', async (req, res) => {
  const pdfUrl = req.query.url;

  if (!pdfUrl) {
    return res.status(400).json({ error: 'URL required' });
  }

  try {
    // Fetch PDF from external server
    const response = await fetch(pdfUrl);
    const buffer = await response.buffer();

    // Set headers for PDF
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Access-Control-Allow-Origin', '*');

    // Send PDF data
    res.send(buffer);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch PDF' });
  }
});

app.listen(3002, () => {
  console.log('Proxy server running on port 3002');
});
```

### Usage

```javascript
const externalPdfUrl = 'https://external-server.com/document.pdf';
const proxyUrl = `https://your-proxy.com/proxy-pdf?url=${encodeURIComponent(externalPdfUrl)}`;

// Use proxyUrl with PDF.js
pdfjsLib.getDocument(proxyUrl).promise.then(pdf => {
  // Render PDF
});
```

---

## Error Handling Strategy

### CORS Error Detection

```javascript
async function loadPDFWithFallback(url) {
  try {
    const pdf = await pdfjsLib.getDocument(url).promise;
    return { success: true, pdf };
  } catch (error) {
    if (error.message.includes('fetch') ||
        error.message.includes('CORS')) {
      return {
        success: false,
        error: 'CORS_ERROR',
        message: 'PDF server does not allow cross-origin access'
      };
    }
    return {
      success: false,
      error: 'UNKNOWN',
      message: error.message
    };
  }
}

// Usage
const result = await loadPDFWithFallback(pdfUrl);
if (!result.success) {
  if (result.error === 'CORS_ERROR') {
    showCorsErrorUI();
  } else {
    showGenericErrorUI(result.message);
  }
}
```

### User-Friendly Error Messages

```javascript
const ERROR_MESSAGES = {
  CORS_ERROR: {
    title: 'PDF를 불러올 수 없습니다',
    message: '서버 설정으로 인해 PDF를 직접 표시할 수 없습니다.',
    action: '다운로드하여 확인하시겠습니까?'
  },
  NETWORK_ERROR: {
    title: '네트워크 오류',
    message: '인터넷 연결을 확인해주세요.',
    action: '다시 시도'
  },
  INVALID_PDF: {
    title: '유효하지 않은 PDF',
    message: 'PDF 파일이 손상되었거나 지원되지 않는 형식입니다.',
    action: null
  }
};
```

---

## Performance Recommendations

### 1. Lazy Loading

```javascript
// Only load PDF.js when needed
async function loadPdfJsOnDemand() {
  if (!window.pdfjsLib) {
    const module = await import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.min.mjs');
    window.pdfjsLib = module;
    module.GlobalWorkerOptions.workerSrc = '...';
  }
  return window.pdfjsLib;
}
```

### 2. Page-by-Page Rendering

```javascript
// Render only visible pages for large PDFs
let currentPage = 1;

async function renderPage(pageNum) {
  const page = await pdf.getPage(pageNum);
  // Render logic
}

// Lazy load on scroll
container.addEventListener('scroll', () => {
  const visiblePage = calculateVisiblePage();
  if (visiblePage !== currentPage) {
    currentPage = visiblePage;
    renderPage(currentPage);
  }
});
```

### 3. Caching

```javascript
// Cache rendered pages
const pageCache = new Map();

async function getRenderedPage(pageNum) {
  if (pageCache.has(pageNum)) {
    return pageCache.get(pageNum);
  }
  const canvas = await renderPageToCanvas(pageNum);
  pageCache.set(pageNum, canvas);
  return canvas;
}
```

---

## Security Considerations

1. **Validate PDF URLs**: Only allow whitelisted domains
2. **Content-Security-Policy**: Update manifest.xml if needed
3. **Sanitize User Input**: Never trust user-provided URLs directly
4. **HTTPS Only**: Always use HTTPS for PDF URLs in production

```javascript
const ALLOWED_DOMAINS = [
  'your-company.com',
  'trusted-cdn.com'
];

function isAllowedUrl(url) {
  const hostname = new URL(url).hostname;
  return ALLOWED_DOMAINS.some(domain =>
    hostname === domain || hostname.endsWith('.' + domain)
  );
}
```

---

## Summary

| Scenario | Recommended Approach |
|----------|---------------------|
| CORS enabled on PDF server | PDF.js (cross-platform) |
| iOS only deployment | Native iframe |
| CORS not configurable | Proxy server + PDF.js |
| Offline support needed | Download + local storage |

**Primary Recommendation**: Implement PDF.js with CORS headers on the PDF server for the best cross-platform experience.
