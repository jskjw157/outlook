/**
 * PDF Test Server for Outlook Mobile Add-in PoC
 *
 * Three endpoints with different CORS configurations:
 * - Server A (/pdf/cors-enabled): Full CORS headers for PDF.js
 * - Server B (/pdf/no-cors): No CORS headers (default)
 * - Server C (/pdf/iframe-blocked): CORS enabled but X-Frame-Options: DENY
 */

const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware to log requests
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

/**
 * Server A: Full CORS headers (for PDF.js)
 * Path: /pdf/cors-enabled/:filename
 */
app.get('/pdf/cors-enabled/:filename', (req, res) => {
  const { filename } = req.params;
  const filePath = path.join(__dirname, 'pdfs', filename);

  // Full CORS headers required for PDF.js
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Range',
    'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Encoding, Content-Length, Content-Range',
    'Content-Type': 'application/pdf',
    'Cache-Control': 'public, max-age=3600'
  });

  res.sendFile(filePath, (err) => {
    if (err) {
      console.error(`Error sending file: ${err.message}`);
      res.status(404).send('PDF not found');
    }
  });
});

// Preflight handler for Server A
app.options('/pdf/cors-enabled/:filename', (req, res) => {
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Range',
    'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Encoding, Content-Length, Content-Range',
    'Access-Control-Max-Age': '86400'
  });
  res.status(204).send();
});

/**
 * Server B: No CORS headers (default Express behavior)
 * Path: /pdf/no-cors/:filename
 */
app.get('/pdf/no-cors/:filename', (req, res) => {
  const { filename } = req.params;
  const filePath = path.join(__dirname, 'pdfs', filename);

  // No CORS headers - will cause CORS error in browser
  res.set({
    'Content-Type': 'application/pdf'
  });

  res.sendFile(filePath, (err) => {
    if (err) {
      console.error(`Error sending file: ${err.message}`);
      res.status(404).send('PDF not found');
    }
  });
});

/**
 * Server C: CORS enabled but iframe blocked
 * Path: /pdf/iframe-blocked/:filename
 */
app.get('/pdf/iframe-blocked/:filename', (req, res) => {
  const { filename } = req.params;
  const filePath = path.join(__dirname, 'pdfs', filename);

  // CORS enabled but X-Frame-Options blocks iframe embedding
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Range',
    'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Encoding, Content-Length, Content-Range',
    'Content-Type': 'application/pdf',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "frame-ancestors 'none'"
  });

  res.sendFile(filePath, (err) => {
    if (err) {
      console.error(`Error sending file: ${err.message}`);
      res.status(404).send('PDF not found');
    }
  });
});

// Preflight handler for Server C
app.options('/pdf/iframe-blocked/:filename', (req, res) => {
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Range',
    'Access-Control-Max-Age': '86400'
  });
  res.status(204).send();
});

/**
 * =====================================================
 * TC-6: Memory Stress Test Endpoints
 * =====================================================
 */

/**
 * Stream dummy data for memory stress testing
 * Path: /stream/stress-test/:sizeMB
 */
app.get('/stream/stress-test/:sizeMB', (req, res) => {
  const sizeMB = parseInt(req.params.sizeMB, 10);

  // Allow up to 2GB for memory stress testing (crash point detection)
  if (isNaN(sizeMB) || sizeMB < 1 || sizeMB > 2048) {
    return res.status(400).json({ error: 'Size must be between 1 and 2048 MB' });
  }

  const chunkSize = 1024 * 1024; // 1MB chunks
  const totalBytes = sizeMB * 1024 * 1024;

  console.log(`[Stream] Starting stress test: ${sizeMB} MB`);

  res.set({
    'Content-Type': 'application/octet-stream',
    'Content-Length': totalBytes,
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-cache'
  });

  let sentBytes = 0;
  let aborted = false;

  // Handle client disconnect (memory leak fix)
  res.on('close', () => {
    if (!aborted && sentBytes < totalBytes) {
      aborted = true;
      console.log(`[Stream] Client disconnected: ${sizeMB}MB (sent ${sentBytes} bytes)`);
    }
  });

  res.on('error', (err) => {
    aborted = true;
    console.error(`[Stream] Error: ${err.message}`);
  });

  const sendChunk = () => {
    if (aborted || sentBytes >= totalBytes) {
      if (!aborted) {
        res.end();
        console.log(`[Stream] Completed: ${sizeMB} MB sent`);
      }
      return;
    }

    const remaining = totalBytes - sentBytes;
    const currentChunkSize = Math.min(chunkSize, remaining);

    // Create random buffer (prevents memory compression/optimization)
    const buffer = crypto.randomBytes(currentChunkSize);

    const canWrite = res.write(buffer);
    sentBytes += currentChunkSize;

    if (canWrite) {
      setImmediate(sendChunk);
    } else {
      res.once('drain', sendChunk);
    }
  };

  sendChunk();
});

// Preflight for stress test
app.options('/stream/stress-test/:sizeMB', (req, res) => {
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Max-Age': '86400'
  });
  res.status(204).send();
});

/**
 * Stream actual PDF file for memory testing
 * Path: /stream/pdf/:filename
 */
app.get('/stream/pdf/:filename', (req, res) => {
  const filename = decodeURIComponent(req.params.filename);

  // Path Traversal protection - block ../ and absolute paths
  if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return res.status(400).json({ error: 'Invalid filename' });
  }

  // Must end with .pdf
  if (!filename.toLowerCase().endsWith('.pdf')) {
    return res.status(400).json({ error: 'Only PDF files allowed' });
  }

  // Use basename to prevent path traversal
  const safeFilename = path.basename(filename);
  const pdfsDir = path.join(__dirname, 'pdfs');
  const filePath = path.join(pdfsDir, safeFilename);

  // Verify path doesn't escape pdfs directory
  const normalizedPath = path.normalize(filePath);
  if (!normalizedPath.startsWith(pdfsDir)) {
    return res.status(403).json({ error: 'Access denied' });
  }

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'PDF not found' });
  }

  const stat = fs.statSync(filePath);

  console.log(`[Stream] Streaming PDF: ${safeFilename} (${stat.size} bytes)`);

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Length': stat.size,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Range',
    'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Encoding, Content-Length, Content-Range',
    'Cache-Control': 'no-cache'
  });

  const readStream = fs.createReadStream(filePath);

  // Handle stream errors
  readStream.on('error', (err) => {
    console.error(`[Stream] Read error: ${err.message}`);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Stream error' });
    } else {
      res.end();
    }
  });

  // Handle client disconnect
  res.on('close', () => {
    readStream.destroy();
  });

  readStream.pipe(res);
});

// Preflight for PDF stream
app.options('/stream/pdf/:filename', (req, res) => {
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Range',
    'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Encoding, Content-Length, Content-Range',
    'Access-Control-Max-Age': '86400'
  });
  res.status(204).send();
});

/**
 * List available PDFs
 * Path: /api/pdfs
 */
app.get('/api/pdfs', (req, res) => {
  const pdfsDir = path.join(__dirname, 'pdfs');

  res.set({
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json'
  });

  try {
    const files = fs.readdirSync(pdfsDir)
      .filter(file => file.toLowerCase().endsWith('.pdf'))
      .map(file => {
        const filePath = path.join(pdfsDir, file);
        const stat = fs.statSync(filePath);
        return {
          name: file,
          size: stat.size,
          sizeMB: (stat.size / 1024 / 1024).toFixed(2)
        };
      })
      .sort((a, b) => a.size - b.size); // Sort by size

    res.json({ pdfs: files });
  } catch (error) {
    res.status(500).json({ error: 'Failed to list PDFs' });
  }
});

// Preflight for API
app.options('/api/pdfs', (req, res) => {
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS'
  });
  res.status(204).send();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    endpoints: {
      corsEnabled: '/pdf/cors-enabled/:filename',
      noCors: '/pdf/no-cors/:filename',
      iframeBlocked: '/pdf/iframe-blocked/:filename',
      streamStressTest: '/stream/stress-test/:sizeMB',
      streamPdf: '/stream/pdf/:filename'
    }
  });
});

// Root endpoint with API documentation
app.get('/', (req, res) => {
  res.send(`
    <html>
      <head><title>PDF Test Server</title></head>
      <body>
        <h1>PDF Test Server for Outlook Mobile Add-in PoC</h1>
        <h2>Endpoints:</h2>
        <ul>
          <li><strong>Server A (CORS Enabled):</strong> <code>/pdf/cors-enabled/:filename</code></li>
          <li><strong>Server B (No CORS):</strong> <code>/pdf/no-cors/:filename</code></li>
          <li><strong>Server C (iframe Blocked):</strong> <code>/pdf/iframe-blocked/:filename</code></li>
        </ul>
        <h2>Test URLs:</h2>
        <ul>
          <li><a href="/pdf/cors-enabled/sample.pdf">/pdf/cors-enabled/sample.pdf</a></li>
          <li><a href="/pdf/no-cors/sample.pdf">/pdf/no-cors/sample.pdf</a></li>
          <li><a href="/pdf/iframe-blocked/sample.pdf">/pdf/iframe-blocked/sample.pdf</a></li>
        </ul>
        <h2>Health Check:</h2>
        <p><a href="/health">/health</a></p>
      </body>
    </html>
  `);
});

app.listen(PORT, () => {
  console.log(`
========================================
  PDF Test Server running on port ${PORT}
========================================

Endpoints:
  - Server A (CORS):    http://localhost:${PORT}/pdf/cors-enabled/:filename
  - Server B (No CORS): http://localhost:${PORT}/pdf/no-cors/:filename
  - Server C (Blocked): http://localhost:${PORT}/pdf/iframe-blocked/:filename

Health check: http://localhost:${PORT}/health
  `);
});
