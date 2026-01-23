# TC-6 Memory Stress Test - Unit Tests

## Overview
This test suite provides comprehensive unit tests for the TC-6 Memory Stress Test endpoints using Jest and Supertest.

## Test Coverage

### 1. GET /stream/stress-test/:sizeMB
Tests for dummy data streaming endpoint:

**Valid Parameters:**
- 1MB, 10MB, 50MB, 500MB streaming tests
- CORS headers validation
- Content-Type verification (application/octet-stream)
- Cache-Control header verification
- Content-Length validation

**Invalid Parameters:**
- Size 0 (should return 400)
- Negative size (should return 400)
- Size exceeding 500MB (should return 400)
- NaN values (abc, null) (should return 400)
- Decimal values (10.5) - parsed as integer

### 2. GET /stream/pdf/:filename
Tests for PDF file streaming endpoint:

**File Exists Case:**
- Successful PDF streaming
- CORS headers validation
- Content-Type verification (application/pdf)
- Content-Length validation
- PDF content validation (starts with %PDF)

**File Does Not Exist Case:**
- 404 error for non-existent files
- 404 error for empty filename
- Path traversal protection

### 3. OPTIONS Preflight Handlers
Tests for CORS preflight requests:

**OPTIONS /stream/stress-test/:sizeMB:**
- 204 status code
- CORS headers (Access-Control-Allow-Origin, Access-Control-Allow-Methods)
- Max-Age header
- Empty response body

**OPTIONS /stream/pdf/:filename:**
- 204 status code
- CORS headers including Range support
- Expose-Headers validation
- Empty response body

### 4. Integration Tests
- Data integrity verification (buffer filled with 'x')
- Response time performance tests

## Installation

Install test dependencies:

```bash
npm install --save-dev jest supertest
```

## Running Tests

### Run all tests
```bash
npm test
```

### Run tests in watch mode
```bash
npm run test:watch
```

### Run tests with coverage report
```bash
npm run test:coverage
```

### Run tests with verbose output
```bash
npm run test:verbose
```

## Test Structure

```
test-server/
├── __tests__/
│   ├── server.test.js    # Main test suite
│   └── README.md         # This file
├── pdfs/                 # Test PDF files (auto-generated)
├── server.js            # Server implementation
└── package.json         # Dependencies and scripts
```

## Test Scenarios

### Scenario 1: Valid Stress Test Requests
```javascript
// Request
GET /stream/stress-test/10

// Expected Response
Status: 200
Headers:
  Content-Type: application/octet-stream
  Content-Length: 10485760
  Access-Control-Allow-Origin: *
  Cache-Control: no-cache
Body: 10MB buffer filled with 'x'
```

### Scenario 2: Invalid Size Parameter
```javascript
// Request
GET /stream/stress-test/0

// Expected Response
Status: 400
Body: { error: 'Size must be between 1 and 500 MB' }
```

### Scenario 3: PDF Streaming Success
```javascript
// Request
GET /stream/pdf/test-sample.pdf

// Expected Response
Status: 200
Headers:
  Content-Type: application/pdf
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Headers: Range
  Cache-Control: no-cache
Body: PDF file content
```

### Scenario 4: PDF Not Found
```javascript
// Request
GET /stream/pdf/non-existent.pdf

// Expected Response
Status: 404
Body: { error: 'PDF not found' }
```

### Scenario 5: CORS Preflight
```javascript
// Request
OPTIONS /stream/stress-test/10

// Expected Response
Status: 204
Headers:
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, OPTIONS
  Access-Control-Max-Age: 86400
Body: (empty)
```

## Coverage Requirements

The test suite is configured with the following coverage thresholds:

- Branches: 70%
- Functions: 70%
- Lines: 70%
- Statements: 70%

## Performance Benchmarks

The test suite includes performance tests:

- 1MB streaming: Should complete within 5 seconds
- 10MB streaming: Should complete within 15 seconds
- 50MB streaming: Should complete within 30 seconds
- 500MB streaming: Should complete within 120 seconds

## Test Data

Test PDF files are automatically generated in the `pdfs/` directory during test setup and cleaned up after tests complete.

## Troubleshooting

### Tests timeout
If tests timeout, increase the timeout value in the test:
```javascript
test('should stream data', async () => {
  // test code
}, 30000); // 30 second timeout
```

### PDF file not found
Ensure the `pdfs/` directory exists and the test setup is creating the test PDF file correctly.

### CORS headers not present
Verify that the server is setting CORS headers correctly in the route handlers.

## CI/CD Integration

This test suite is designed to run in CI/CD pipelines. Example GitHub Actions workflow:

```yaml
name: Test TC-6 Endpoints

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '18'
      - run: npm ci
      - run: npm test
      - run: npm run test:coverage
```

## Contributing

When adding new tests:
1. Follow the existing test structure (describe/test blocks)
2. Use descriptive test names
3. Include both positive and negative test cases
4. Add performance tests for large data transfers
5. Update this README with new test scenarios
