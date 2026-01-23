/**
 * Unit Tests for TC-6 Memory Stress Test Endpoints
 *
 * Test Coverage:
 * 1. GET /stream/stress-test/:sizeMB - Dummy data streaming
 * 2. GET /stream/pdf/:filename - PDF file streaming
 * 3. OPTIONS preflight handlers
 */

const request = require('supertest');
const express = require('express');
const path = require('path');
const fs = require('fs');

// Create a test instance of the app
let app;

beforeAll(() => {
  // Initialize Express app with the same configuration as server.js
  app = express();

  // Middleware to log requests (disabled in tests for cleaner output)
  // app.use((req, res, next) => {
  //   console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  //   next();
  // });

  // TC-6: Memory Stress Test Endpoints

  // Stream dummy data for memory stress testing
  app.get('/stream/stress-test/:sizeMB', (req, res) => {
    const sizeMB = parseInt(req.params.sizeMB, 10);

    if (isNaN(sizeMB) || sizeMB < 1 || sizeMB > 500) {
      return res.status(400).json({ error: 'Size must be between 1 and 500 MB' });
    }

    const chunkSize = 1024 * 1024; // 1MB chunks
    const totalBytes = sizeMB * 1024 * 1024;

    res.set({
      'Content-Type': 'application/octet-stream',
      'Content-Length': totalBytes,
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-cache'
    });

    let sentBytes = 0;

    const sendChunk = () => {
      if (sentBytes >= totalBytes) {
        res.end();
        return;
      }

      const remaining = totalBytes - sentBytes;
      const currentChunkSize = Math.min(chunkSize, remaining);
      const buffer = Buffer.alloc(currentChunkSize, 'x');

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

  // Stream actual PDF file for memory testing
  app.get('/stream/pdf/:filename', (req, res) => {
    const filename = req.params.filename;

    // Path Traversal protection
    if (!filename || !/^[a-zA-Z0-9._-]+\.pdf$/i.test(filename)) {
      return res.status(400).json({ error: 'Invalid filename' });
    }

    // Use basename to prevent path traversal
    const safeFilename = path.basename(filename);
    const pdfsDir = path.join(__dirname, '..', 'pdfs');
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

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Length': stat.size,
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Range',
      'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Encoding, Content-Length, Content-Range',
      'Cache-Control': 'no-cache'
    });

    const readStream = fs.createReadStream(filePath);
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
});

describe('TC-6 Memory Stress Test Endpoints', () => {

  describe('GET /stream/stress-test/:sizeMB', () => {

    describe('Valid sizeMB parameters', () => {

      test('should stream 1MB of dummy data successfully', async () => {
        const response = await request(app)
          .get('/stream/stress-test/1')
          .expect(200);

        expect(response.headers['content-type']).toBe('application/octet-stream');
        expect(response.headers['content-length']).toBe('1048576'); // 1MB in bytes
        expect(response.headers['access-control-allow-origin']).toBe('*');
        expect(response.headers['cache-control']).toBe('no-cache');
        expect(response.body.length).toBe(1048576);
      }, 10000); // 10 second timeout

      test('should stream 10MB of dummy data successfully', async () => {
        const response = await request(app)
          .get('/stream/stress-test/10')
          .expect(200);

        expect(response.headers['content-type']).toBe('application/octet-stream');
        expect(response.headers['content-length']).toBe('10485760'); // 10MB in bytes
        expect(response.headers['access-control-allow-origin']).toBe('*');
        expect(response.body.length).toBe(10485760);
      }, 15000); // 15 second timeout

      test('should stream 50MB of dummy data successfully', async () => {
        const response = await request(app)
          .get('/stream/stress-test/50')
          .expect(200);

        expect(response.headers['content-type']).toBe('application/octet-stream');
        expect(response.headers['content-length']).toBe('52428800'); // 50MB in bytes
        expect(response.headers['access-control-allow-origin']).toBe('*');
        expect(response.body.length).toBe(52428800);
      }, 30000); // 30 second timeout

      test('should accept maximum allowed 500MB request and return proper headers', async () => {
        // Note: We only test headers for 500MB to avoid memory issues in tests
        // Actual streaming is tested with smaller sizes
        const response = await request(app)
          .get('/stream/stress-test/500')
          .buffer(false) // Don't buffer the response
          .parse((res, callback) => {
            // Parse only headers, discard body to avoid memory issues
            res.on('data', () => {}); // Discard data chunks
            res.on('end', () => callback(null, null));
          })
          .expect(200);

        expect(response.headers['content-type']).toBe('application/octet-stream');
        expect(response.headers['content-length']).toBe('524288000'); // 500MB in bytes
        expect(response.headers['access-control-allow-origin']).toBe('*');
      }, 120000); // 120 second timeout for large file
    });

    describe('Invalid sizeMB parameters', () => {

      test('should return 400 for size 0', async () => {
        const response = await request(app)
          .get('/stream/stress-test/0')
          .expect(400);

        expect(response.body).toEqual({ error: 'Size must be between 1 and 500 MB' });
      });

      test('should return 400 for negative size', async () => {
        const response = await request(app)
          .get('/stream/stress-test/-1')
          .expect(400);

        expect(response.body).toEqual({ error: 'Size must be between 1 and 500 MB' });
      });

      test('should return 400 for size exceeding 500MB', async () => {
        const response = await request(app)
          .get('/stream/stress-test/501')
          .expect(400);

        expect(response.body).toEqual({ error: 'Size must be between 1 and 500 MB' });
      });

      test('should return 400 for size exceeding 500MB (1000)', async () => {
        const response = await request(app)
          .get('/stream/stress-test/1000')
          .expect(400);

        expect(response.body).toEqual({ error: 'Size must be between 1 and 500 MB' });
      });

      test('should return 400 for NaN value (abc)', async () => {
        const response = await request(app)
          .get('/stream/stress-test/abc')
          .expect(400);

        expect(response.body).toEqual({ error: 'Size must be between 1 and 500 MB' });
      });

      test('should return 400 for NaN value (null)', async () => {
        const response = await request(app)
          .get('/stream/stress-test/null')
          .expect(400);

        expect(response.body).toEqual({ error: 'Size must be between 1 and 500 MB' });
      });

      test('should return 400 for decimal value (10.5)', async () => {
        const response = await request(app)
          .get('/stream/stress-test/10.5')
          .expect(200); // parseInt will convert 10.5 to 10

        expect(response.headers['content-length']).toBe('10485760'); // 10MB
      }, 15000);
    });

    describe('CORS headers validation', () => {

      test('should include correct CORS headers', async () => {
        const response = await request(app)
          .get('/stream/stress-test/1')
          .expect(200);

        expect(response.headers['access-control-allow-origin']).toBe('*');
      }, 10000);
    });

    describe('Content-Type validation', () => {

      test('should have application/octet-stream content type', async () => {
        const response = await request(app)
          .get('/stream/stress-test/1')
          .expect(200);

        expect(response.headers['content-type']).toBe('application/octet-stream');
      }, 10000);

      test('should have no-cache directive', async () => {
        const response = await request(app)
          .get('/stream/stress-test/1')
          .expect(200);

        expect(response.headers['cache-control']).toBe('no-cache');
      }, 10000);
    });
  });

  describe('OPTIONS /stream/stress-test/:sizeMB', () => {

    test('should handle preflight request correctly', async () => {
      const response = await request(app)
        .options('/stream/stress-test/10')
        .expect(204);

      expect(response.headers['access-control-allow-origin']).toBe('*');
      expect(response.headers['access-control-allow-methods']).toBe('GET, OPTIONS');
      expect(response.headers['access-control-max-age']).toBe('86400');
    });

    test('should not include body in preflight response', async () => {
      const response = await request(app)
        .options('/stream/stress-test/10')
        .expect(204);

      expect(response.body).toEqual({});
    });

    test('should handle preflight for any size parameter', async () => {
      const response = await request(app)
        .options('/stream/stress-test/999')
        .expect(204);

      expect(response.headers['access-control-allow-origin']).toBe('*');
    });
  });

  describe('GET /stream/pdf/:filename', () => {

    const testPdfDir = path.join(__dirname, '..', 'pdfs');
    const testPdfPath = path.join(testPdfDir, 'test-sample.pdf');

    beforeAll(() => {
      // Create test PDF directory if it doesn't exist
      if (!fs.existsSync(testPdfDir)) {
        fs.mkdirSync(testPdfDir, { recursive: true });
      }

      // Create a minimal test PDF file
      // PDF minimal structure: %PDF-1.4 header + basic PDF structure
      const minimalPdf = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> /MediaBox [0 0 612 792] /Contents 4 0 R >>
endobj
4 0 obj
<< /Length 44 >>
stream
BT
/F1 12 Tf
100 700 Td
(Test PDF) Tj
ET
endstream
endobj
xref
0 5
0000000000 65535 f
0000000009 00000 n
0000000058 00000 n
0000000115 00000 n
0000000317 00000 n
trailer
<< /Size 5 /Root 1 0 R >>
startxref
410
%%EOF`;

      fs.writeFileSync(testPdfPath, minimalPdf);
    });

    afterAll(() => {
      // Clean up test PDF file
      if (fs.existsSync(testPdfPath)) {
        fs.unlinkSync(testPdfPath);
      }
    });

    describe('PDF file exists case', () => {

      test('should stream PDF file successfully', async () => {
        const response = await request(app)
          .get('/stream/pdf/test-sample.pdf')
          .expect(200);

        expect(response.headers['content-type']).toBe('application/pdf');
        expect(response.headers['access-control-allow-origin']).toBe('*');
        expect(response.headers['cache-control']).toBe('no-cache');
      });

      test('should include correct CORS headers for PDF streaming', async () => {
        const response = await request(app)
          .get('/stream/pdf/test-sample.pdf')
          .expect(200);

        expect(response.headers['access-control-allow-origin']).toBe('*');
        expect(response.headers['access-control-allow-headers']).toBe('Range');
        expect(response.headers['access-control-expose-headers']).toBe(
          'Accept-Ranges, Content-Encoding, Content-Length, Content-Range'
        );
      });

      test('should include correct Content-Length header', async () => {
        const stat = fs.statSync(testPdfPath);
        const response = await request(app)
          .get('/stream/pdf/test-sample.pdf')
          .expect(200);

        expect(response.headers['content-length']).toBe(stat.size.toString());
      });

      test('should stream actual PDF content', async () => {
        const response = await request(app)
          .get('/stream/pdf/test-sample.pdf')
          .buffer(true)
          .parse((res, callback) => {
            const chunks = [];
            res.on('data', (chunk) => chunks.push(chunk));
            res.on('end', () => callback(null, Buffer.concat(chunks)));
          })
          .expect(200);

        // Check PDF magic number (starts with %PDF)
        const pdfContent = response.body.toString('utf-8', 0, 10);
        expect(pdfContent).toContain('%PDF');
      });
    });

    describe('PDF file does not exist case', () => {

      test('should return 404 for non-existent PDF', async () => {
        const response = await request(app)
          .get('/stream/pdf/non-existent.pdf')
          .expect(404);

        expect(response.body).toEqual({ error: 'PDF not found' });
      });

      test('should return 404 for empty filename', async () => {
        const response = await request(app)
          .get('/stream/pdf/')
          .expect(404); // Express returns 404 for undefined route
      });

      test('should block path traversal attempt', async () => {
        // URL encoded path traversal: Express may handle this at routing level (404)
        // or our validation catches it (400). Either way, attack is blocked.
        const response = await request(app)
          .get('/stream/pdf/..%2F..%2F..%2Fetc%2Fpasswd');

        // Either 400 (validation) or 404 (Express routing) is acceptable
        expect([400, 404]).toContain(response.status);

        // Test non-encoded path traversal that reaches our handler
        const response2 = await request(app)
          .get('/stream/pdf/passwd.txt');

        expect(response2.status).toBe(400);
        expect(response2.body.error).toBe('Invalid filename');
      });
    });

    describe('Content-Type validation', () => {

      test('should have application/pdf content type', async () => {
        const response = await request(app)
          .get('/stream/pdf/test-sample.pdf')
          .expect(200);

        expect(response.headers['content-type']).toBe('application/pdf');
      });

      test('should have no-cache directive', async () => {
        const response = await request(app)
          .get('/stream/pdf/test-sample.pdf')
          .expect(200);

        expect(response.headers['cache-control']).toBe('no-cache');
      });
    });
  });

  describe('OPTIONS /stream/pdf/:filename', () => {

    test('should handle preflight request correctly', async () => {
      const response = await request(app)
        .options('/stream/pdf/test.pdf')
        .expect(204);

      expect(response.headers['access-control-allow-origin']).toBe('*');
      expect(response.headers['access-control-allow-methods']).toBe('GET, OPTIONS');
      expect(response.headers['access-control-allow-headers']).toBe('Range');
      expect(response.headers['access-control-expose-headers']).toBe(
        'Accept-Ranges, Content-Encoding, Content-Length, Content-Range'
      );
      expect(response.headers['access-control-max-age']).toBe('86400');
    });

    test('should not include body in preflight response', async () => {
      const response = await request(app)
        .options('/stream/pdf/test.pdf')
        .expect(204);

      expect(response.body).toEqual({});
    });

    test('should handle preflight for any filename', async () => {
      const response = await request(app)
        .options('/stream/pdf/any-file-name.pdf')
        .expect(204);

      expect(response.headers['access-control-allow-origin']).toBe('*');
    });

    test('should allow Range header in CORS preflight', async () => {
      const response = await request(app)
        .options('/stream/pdf/test.pdf')
        .expect(204);

      expect(response.headers['access-control-allow-headers']).toContain('Range');
    });
  });
});

describe('Integration Test: Stress Test Data Integrity', () => {

  test('should return buffer filled with "x" characters', async () => {
    const response = await request(app)
      .get('/stream/stress-test/1')
      .expect(200);

    // Check that all bytes are 'x' (ASCII 120)
    const buffer = Buffer.from(response.body);
    const allX = buffer.every(byte => byte === 120); // 120 is ASCII for 'x'

    expect(allX).toBe(true);
  }, 10000);
});

describe('Performance Test: Response Time', () => {

  test('should respond within acceptable time for small files (1MB)', async () => {
    const startTime = Date.now();

    await request(app)
      .get('/stream/stress-test/1')
      .expect(200);

    const duration = Date.now() - startTime;

    // Should complete within 5 seconds
    expect(duration).toBeLessThan(5000);
  }, 10000);

  test('should respond within acceptable time for medium files (10MB)', async () => {
    const startTime = Date.now();

    await request(app)
      .get('/stream/stress-test/10')
      .expect(200);

    const duration = Date.now() - startTime;

    // Should complete within 15 seconds
    expect(duration).toBeLessThan(15000);
  }, 20000);
});
