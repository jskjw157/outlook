# E2E Testing Guide for TC-6 Memory Stress Test

This directory contains Playwright-based end-to-end tests for the Outlook Add-in PDF POC project, specifically focusing on the TC-6 Memory Stress Test functionality.

## Overview

The TC-6 Memory Stress Test validates the application's ability to:
- Load and display the memory stress test interface
- Handle user interactions with size controls and preset buttons
- Execute stress tests with varying memory sizes
- Monitor and display memory usage
- Clear memory and reset state
- Handle edge cases and errors gracefully

## Test Structure

```
e2e/
├── tc6-memory-stress.spec.ts  # Main test suite for TC-6
└── README.md                  # This file
```

## Prerequisites

1. **Node.js**: Version 18 or higher
2. **Playwright**: Install using the provided script

## Installation

### 1. Install Dependencies

```bash
cd C:\source\outlook_add_in_pdf\outlook-mobile-pdf-poc
npm install
```

### 2. Install Playwright Browsers

```bash
npm run playwright:install
```

This will install Chromium, Firefox, and WebKit browsers along with their system dependencies.

## Running Tests

### Run All E2E Tests

```bash
npm run test:e2e
```

### Run Only TC-6 Tests

```bash
npm run test:e2e:tc6
```

### Run Tests with UI Mode (Recommended for Development)

```bash
npm run test:e2e:ui
```

UI mode provides:
- Visual test execution
- Step-by-step debugging
- Time travel debugging
- Watch mode for auto-rerun

### Run Tests in Headed Mode (See Browser)

```bash
npm run test:e2e:headed
```

### Debug Tests

```bash
npm run test:e2e:debug
```

This opens Playwright Inspector for step-by-step debugging.

### View Test Report

```bash
npm run test:e2e:report
```

## Test Coverage

### 1. Page Load and Initial State (6 tests)
- Page loads successfully with correct title
- Platform information is detected and displayed
- Info box shows warning message
- Default memory size is 50MB
- All required buttons are visible
- Log container is present with initialization logs
- 50MB preset button is active by default

### 2. UI Interaction Tests (11 tests)
- Size increases by 10MB with + button
- Size decreases by 10MB with - button
- Minimum value enforced at 1MB
- Maximum value enforced at 500MB
- Preset buttons (10MB, 50MB, 100MB, 200MB) set correct values
- Active preset updates when buttons clicked
- Direct input in size field works
- Active state managed correctly

### 3. Stress Test Execution (5 tests)
- 1MB stress test executes successfully
- Progress bar updates during execution
- Memory usage monitoring works
- Buttons disabled during test execution
- Progress logged to console

### 4. Clear Memory Functionality (3 tests)
- Memory cleared and progress reset
- Clear works when no data loaded
- PDF container hidden when clearing

### 5. Error Handling and Edge Cases (3 tests)
- Invalid size input handled correctly
- Rapid button clicks handled gracefully
- Multiple simultaneous tests prevented

### 6. Accessibility and Responsiveness (3 tests)
- Keyboard navigation works
- Proper ARIA labels or text content
- Responsive design across viewports

**Total: 31 comprehensive test cases**

## Test Configuration

The tests are configured via `playwright.config.ts` with:

- **Timeout**: 60 seconds per test (memory operations can be slow)
- **Workers**: 1 (sequential execution to avoid memory conflicts)
- **Retries**: 2 in CI, 0 locally
- **Browsers**: Chromium, Firefox, WebKit, Mobile Chrome, Mobile Safari
- **Reports**: HTML, JSON, List
- **Screenshots**: On failure only
- **Video**: Retained on failure
- **Traces**: On first retry

## CI/CD Integration

The tests are designed to run in CI/CD pipelines with:

```yaml
- name: Install dependencies
  run: npm ci

- name: Install Playwright
  run: npm run playwright:install

- name: Run E2E tests
  run: npm run test:e2e

- name: Upload test results
  uses: actions/upload-artifact@v3
  if: always()
  with:
    name: playwright-report
    path: test-results/
```

## Test Results

Test results are saved to:
- **HTML Report**: `test-results/playwright-report/`
- **JSON Results**: `test-results/e2e-results.json`
- **Artifacts**: `test-results/artifacts/`

## Debugging Tips

### 1. Use UI Mode for Interactive Debugging
```bash
npm run test:e2e:ui
```

### 2. Use Debug Mode for Step-by-Step Execution
```bash
npm run test:e2e:debug
```

### 3. Add Breakpoints in Test Code
```typescript
await page.pause(); // Pauses execution and opens inspector
```

### 4. View Console Logs
```typescript
page.on('console', msg => console.log('Browser console:', msg.text()));
```

### 5. Take Screenshots Manually
```typescript
await page.screenshot({ path: 'debug-screenshot.png' });
```

## Best Practices

1. **Run dev-server before testing**: Tests expect the app to be running on `http://localhost:3000`
2. **Use small memory sizes**: For faster test execution, use 1MB for stress tests
3. **Clean up after tests**: The `beforeEach` hook ensures a clean state
4. **Check test reports**: Always review HTML reports after test runs
5. **Run tests in CI**: Configure CI to run tests on every commit

## Troubleshooting

### Dev Server Not Starting
- Ensure port 3000 is not in use
- Check webpack configuration
- Verify all dependencies are installed

### Tests Timing Out
- Increase timeout in playwright.config.ts
- Check network connectivity
- Verify dev server is running properly

### Browser Not Installed
```bash
npm run playwright:install
```

### Tests Failing Intermittently
- Add explicit waits: `await page.waitForTimeout(1000)`
- Use more specific selectors
- Check for race conditions

## Contributing

When adding new tests:

1. Follow the existing test structure
2. Use descriptive test names
3. Add comments for complex test logic
4. Ensure tests are isolated and don't depend on each other
5. Run all tests before committing:
   ```bash
   npm run test:e2e
   ```

## Resources

- [Playwright Documentation](https://playwright.dev)
- [Playwright Best Practices](https://playwright.dev/docs/best-practices)
- [Playwright API Reference](https://playwright.dev/docs/api/class-playwright)
- [Office Add-ins Documentation](https://learn.microsoft.com/en-us/office/dev/add-ins/)

## Support

For issues or questions:
1. Check the test output and reports
2. Review the Playwright documentation
3. Check the project's main README
4. Open an issue in the project repository
