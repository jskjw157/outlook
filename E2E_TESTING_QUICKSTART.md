# E2E Testing Quick Start Guide

This guide will help you quickly set up and run the TC-6 Memory Stress Test E2E tests using Playwright.

## Quick Setup (5 minutes)

### Step 1: Install Dependencies

```bash
cd C:\source\outlook_add_in_pdf\outlook-mobile-pdf-poc
npm install
```

### Step 2: Install Playwright Browsers

```bash
npm run playwright:install
```

This downloads Chromium, Firefox, and WebKit browsers (approximately 500MB).

### Step 3: Start Development Server

In one terminal:

```bash
npm run dev-server
```

Wait until you see:
```
webpack compiled successfully
```

### Step 4: Run Tests

In another terminal:

```bash
# Run all tests
npm run test:e2e

# Or run just TC-6 tests
npm run test:e2e:tc6

# Or run with UI for better visibility
npm run test:e2e:ui
```

## Available Commands

| Command | Description |
|---------|-------------|
| `npm run test:e2e` | Run all E2E tests headless |
| `npm run test:e2e:tc6` | Run only TC-6 tests |
| `npm run test:e2e:ui` | Run tests in UI mode (recommended) |
| `npm run test:e2e:headed` | Run tests with browser visible |
| `npm run test:e2e:debug` | Debug tests with Playwright Inspector |
| `npm run test:e2e:report` | View HTML test report |
| `npm run playwright:install` | Install Playwright browsers |

## Test Results

After running tests, you'll find:

- **HTML Report**: `test-results/playwright-report/index.html`
- **JSON Results**: `test-results/e2e-results.json`
- **Screenshots**: `test-results/artifacts/` (on failure)
- **Videos**: `test-results/artifacts/` (on failure)

## Viewing Reports

To view the HTML report:

```bash
npm run test:e2e:report
```

This opens an interactive report showing:
- Test execution timeline
- Screenshots and videos of failures
- Detailed error messages
- Performance metrics

## What's Being Tested

The TC-6 E2E test suite includes **31 comprehensive tests** covering:

### 1. Initial State Validation
- Page loads correctly with all UI elements
- Default memory size is 50MB
- Platform information is detected
- All buttons and controls are visible

### 2. UI Interactions
- Size adjustment with +/- buttons
- Preset button functionality (10MB, 50MB, 100MB, 200MB)
- Min/max value enforcement (1MB - 500MB)
- Direct input handling

### 3. Stress Test Execution
- Loading data with configurable size
- Progress bar updates
- Memory usage monitoring
- Button state management during execution
- Logging functionality

### 4. Memory Management
- Clear memory functionality
- Progress reset
- PDF container visibility toggle

### 5. Error Handling
- Invalid input handling
- Rapid click prevention
- Concurrent test prevention

### 6. Accessibility
- Keyboard navigation
- Responsive design (mobile, tablet, desktop)
- ARIA labels and semantic HTML

## Test Execution Flow

```
1. Navigate to /testcases/tc6-memory-stress.html
2. Wait for page to load and initialize
3. Verify initial state
4. Test UI interactions
5. Execute lightweight stress test (1MB)
6. Verify results and cleanup
7. Generate report
```

## Common Issues

### Issue: Dev server not running
**Solution**: Run `npm run dev-server` in a separate terminal first

### Issue: Port 3000 already in use
**Solution**:
```bash
# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Or change port in playwright.config.ts
```

### Issue: Browsers not installed
**Solution**:
```bash
npm run playwright:install
```

### Issue: Tests timing out
**Solution**:
- Ensure dev server is running
- Check network connectivity
- Increase timeout in test file if needed

## Test Configuration

Key configuration in `playwright.config.ts`:

```typescript
{
  timeout: 60000,           // 60s per test
  workers: 1,               // Sequential execution
  retries: 0,               // No retries locally
  use: {
    baseURL: 'https://localhost:3000',
    ignoreHTTPSErrors: true,  // 자체 서명 인증서 허용
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  }
}
```

## CI/CD Integration

For GitHub Actions or Azure DevOps:

```yaml
- name: Install dependencies
  run: npm ci

- name: Install Playwright
  run: npm run playwright:install

- name: Start dev server
  run: npm run dev-server &

- name: Wait for server
  run: npx wait-on https://localhost:3000 --httpTimeout 60000

- name: Run E2E tests
  run: npm run test:e2e

- name: Upload test results
  if: always()
  uses: actions/upload-artifact@v3
  with:
    name: playwright-report
    path: test-results/
```

## Best Practices

1. **Always run dev-server first** before running tests
2. **Use UI mode** (`npm run test:e2e:ui`) for development
3. **Check reports** after test failures
4. **Run tests before committing** to catch issues early
5. **Use small memory sizes** (1-10MB) for faster tests

## Next Steps

1. Review the full documentation: `e2e/README.md`
2. Explore test code: `e2e/tc6-memory-stress.spec.ts`
3. Customize tests for your needs
4. Integrate into your CI/CD pipeline
5. Add more test cases as needed

## Support

For detailed information:
- Full testing guide: `e2e/README.md`
- Playwright docs: https://playwright.dev
- Test configuration: `playwright.config.ts`
- Test implementation: `e2e/tc6-memory-stress.spec.ts`

## Example Output

Successful test run:

```
Running 31 tests using 1 worker

  ✓ TC-6: Memory Stress Test › 1. Page Load and Initial State › should load the page successfully (2.5s)
  ✓ TC-6: Memory Stress Test › 1. Page Load and Initial State › should display platform information (1.8s)
  ✓ TC-6: Memory Stress Test › 2. UI Interaction Tests › should increase size by 10MB (1.2s)
  ...

  31 passed (45s)

To open last HTML report run:
  npm run test:e2e:report
```

## Troubleshooting Commands

```bash
# Check Playwright installation
npx playwright --version

# List installed browsers
npx playwright install --dry-run

# Generate test code (codegen)
npx playwright codegen https://localhost:3000/testcases/tc6-memory-stress.html

# Show trace viewer
npx playwright show-trace test-results/artifacts/trace.zip
```

---

Happy Testing! 🎭
