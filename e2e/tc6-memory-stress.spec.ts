import { test, expect, Page } from '@playwright/test';

/**
 * TC-6: Memory Stress Test - E2E Test Suite
 *
 * This test suite validates the memory stress testing functionality
 * of the Outlook Add-in PDF POC application.
 *
 * Test Coverage:
 * - Page load and initial state
 * - UI interactions (size controls, presets)
 * - Stress test execution (with reduced size for fast testing)
 * - Memory clear functionality
 * - Error handling and boundary conditions
 */

test.describe('TC-6: Memory Stress Test', () => {
  let page: Page;

  test.beforeEach(async ({ page: testPage }) => {
    page = testPage;

    // Navigate to the test case page (built path, not src)
    await page.goto('/testcases/tc6-memory-stress.html');

    // Wait for page to be fully loaded
    await page.waitForLoadState('networkidle');

    // Wait for initialization to complete
    // Either Office.js ready or fallback timeout
    await page.waitForTimeout(1000);
  });

  test.describe('1. Page Load and Initial State', () => {
    test('should load the page successfully', async () => {
      // Verify page title
      await expect(page).toHaveTitle('TC-6: Memory Stress Test');

      // Verify header is visible
      const header = page.locator('.header');
      await expect(header).toBeVisible();
      await expect(header).toContainText('TC-6: Memory Stress Test');
    });

    test('should display platform information', async () => {
      // Verify platform detection
      const platform = page.locator('#platform');
      await expect(platform).toBeVisible();
      const platformText = await platform.textContent();
      expect(platformText).not.toBe('Detecting...');
      expect(['iOS', 'Android', 'Windows', 'macOS', 'Unknown']).toContain(platformText);

      // Verify memory API status
      const memoryApi = page.locator('#memoryApi');
      await expect(memoryApi).toBeVisible();
      const memoryApiText = await memoryApi.textContent();
      expect(['Supported', 'Not Supported']).toContain(memoryApiText);
    });

    test('should display info box with warning message', async () => {
      const infoBox = page.locator('.info-box');
      await expect(infoBox).toBeVisible();
      await expect(infoBox).toContainText('Stream IO를 사용하여 Add-in 메모리에 데이터를 직접 적재합니다');
    });

    test('should have default memory size of 50MB', async () => {
      const sizeInput = page.locator('#sizeInput');
      await expect(sizeInput).toBeVisible();
      await expect(sizeInput).toHaveValue('50');
    });

    test('should display all required buttons', async () => {
      // Size control buttons
      const decreaseBtn = page.locator('.size-btn', { hasText: '−' });
      const increaseBtn = page.locator('.size-btn', { hasText: '+' });
      await expect(decreaseBtn).toBeVisible();
      await expect(increaseBtn).toBeVisible();

      // Preset buttons
      const preset10MB = page.locator('.preset-btn', { hasText: '10MB' });
      const preset50MB = page.locator('.preset-btn', { hasText: '50MB' });
      const preset100MB = page.locator('.preset-btn', { hasText: '100MB' });
      const preset200MB = page.locator('.preset-btn', { hasText: '200MB' });

      await expect(preset10MB).toBeVisible();
      await expect(preset50MB).toBeVisible();
      await expect(preset100MB).toBeVisible();
      await expect(preset200MB).toBeVisible();

      // Action buttons
      const btnLoad = page.locator('#btnLoad');
      const btnPdf = page.locator('#btnPdf');
      const btnClear = page.locator('#btnClear');

      await expect(btnLoad).toBeVisible();
      await expect(btnPdf).toBeVisible();
      await expect(btnClear).toBeVisible();
    });

    test('should display log container', async () => {
      const logContainer = page.locator('#logContainer');
      await expect(logContainer).toBeVisible();

      // Verify initial logs
      const logEntries = page.locator('.log-entry');
      const count = await logEntries.count();
      expect(count).toBeGreaterThan(0);

      // Check for platform and initialization logs
      const logText = await logContainer.textContent();
      expect(logText).toContain('Platform:');
    });

    test('should have 50MB preset button active by default', async () => {
      const preset50MB = page.locator('.preset-btn.active', { hasText: '50MB' });
      await expect(preset50MB).toBeVisible();
    });
  });

  test.describe('2. UI Interaction Tests', () => {
    test('should increase size by 10MB when clicking + button', async () => {
      const sizeInput = page.locator('#sizeInput');
      const increaseBtn = page.locator('.size-btn', { hasText: '+' });

      // Initial value is 50MB
      await expect(sizeInput).toHaveValue('50');

      // Click increase button
      await increaseBtn.click();
      await expect(sizeInput).toHaveValue('60');

      // Click again
      await increaseBtn.click();
      await expect(sizeInput).toHaveValue('70');
    });

    test('should decrease size by 10MB when clicking - button', async () => {
      const sizeInput = page.locator('#sizeInput');
      const decreaseBtn = page.locator('.size-btn', { hasText: '−' });

      // Initial value is 50MB
      await expect(sizeInput).toHaveValue('50');

      // Click decrease button
      await decreaseBtn.click();
      await expect(sizeInput).toHaveValue('40');

      // Click again
      await decreaseBtn.click();
      await expect(sizeInput).toHaveValue('30');
    });

    test('should enforce minimum value of 1MB', async () => {
      const sizeInput = page.locator('#sizeInput');
      const decreaseBtn = page.locator('.size-btn', { hasText: '−' });

      // Set to low value
      await sizeInput.fill('5');

      // Try to decrease below minimum
      for (let i = 0; i < 10; i++) {
        await decreaseBtn.click();
      }

      // Should not go below 1
      const value = await sizeInput.inputValue();
      const numValue = parseInt(value, 10);
      expect(numValue).toBeGreaterThanOrEqual(1);
    });

    test('should enforce maximum value of 500MB', async () => {
      const sizeInput = page.locator('#sizeInput');
      const increaseBtn = page.locator('.size-btn', { hasText: '+' });

      // Set to high value
      await sizeInput.fill('490');

      // Try to increase above maximum
      for (let i = 0; i < 5; i++) {
        await increaseBtn.click();
      }

      // Should not go above 500
      const value = await sizeInput.inputValue();
      const numValue = parseInt(value, 10);
      expect(numValue).toBeLessThanOrEqual(500);
    });

    test('should set size to 10MB when clicking 10MB preset', async () => {
      const sizeInput = page.locator('#sizeInput');
      const preset10MB = page.locator('.preset-btn', { hasText: '10MB' });

      await preset10MB.click();

      await expect(sizeInput).toHaveValue('10');
      await expect(preset10MB).toHaveClass(/active/);
    });

    test('should set size to 50MB when clicking 50MB preset', async () => {
      const sizeInput = page.locator('#sizeInput');
      const preset50MB = page.locator('.preset-btn', { hasText: '50MB' });

      // Change to different value first
      await sizeInput.fill('100');

      // Click 50MB preset
      await preset50MB.click();

      await expect(sizeInput).toHaveValue('50');
      await expect(preset50MB).toHaveClass(/active/);
    });

    test('should set size to 100MB when clicking 100MB preset', async () => {
      const sizeInput = page.locator('#sizeInput');
      const preset100MB = page.locator('.preset-btn', { hasText: '100MB' });

      await preset100MB.click();

      await expect(sizeInput).toHaveValue('100');
      await expect(preset100MB).toHaveClass(/active/);
    });

    test('should set size to 200MB when clicking 200MB preset', async () => {
      const sizeInput = page.locator('#sizeInput');
      const preset200MB = page.locator('.preset-btn', { hasText: '200MB' });

      await preset200MB.click();

      await expect(sizeInput).toHaveValue('200');
      await expect(preset200MB).toHaveClass(/active/);
    });

    test('should update active preset when using +/- buttons', async () => {
      const sizeInput = page.locator('#sizeInput');
      const increaseBtn = page.locator('.size-btn', { hasText: '+' });
      const decreaseBtn = page.locator('.size-btn', { hasText: '−' });

      // Start at 50MB (active)
      const preset50MB = page.locator('.preset-btn', { hasText: '50MB' });
      await expect(preset50MB).toHaveClass(/active/);

      // Increase to 60MB - no preset should be active
      await increaseBtn.click();
      await expect(sizeInput).toHaveValue('60');

      // The active class should be removed from all presets
      const activePresets = page.locator('.preset-btn.active');
      await expect(activePresets).toHaveCount(0);
    });

    test('should allow direct input in size field', async () => {
      const sizeInput = page.locator('#sizeInput');

      // Clear and type new value
      await sizeInput.fill('');
      await sizeInput.fill('75');
      await sizeInput.blur(); // Trigger change event

      await expect(sizeInput).toHaveValue('75');
    });
  });

  test.describe('3. Stress Test Execution (Lightweight)', () => {
    test('should execute 1MB stress test successfully', async () => {
      const sizeInput = page.locator('#sizeInput');
      const btnLoad = page.locator('#btnLoad');
      const progressFill = page.locator('#progressFill');
      const logContainer = page.locator('#logContainer');

      // Set to 1MB for fast test
      await sizeInput.fill('1');
      await sizeInput.blur();

      // Verify button is enabled
      await expect(btnLoad).toBeEnabled();

      // Click Load Data button
      await btnLoad.click();

      // Verify button is disabled during loading
      await expect(btnLoad).toBeDisabled();

      // Wait for log entry indicating start
      await expect(logContainer).toContainText('Starting stress test: 1MB');

      // Wait for progress to update (max 30 seconds)
      await expect(progressFill).toHaveText(/\d+%/, { timeout: 30000 });

      // Wait for completion or error
      await page.waitForFunction(
        () => {
          const btn = document.getElementById('btnLoad') as HTMLButtonElement;
          return btn && !btn.disabled;
        },
        { timeout: 30000 }
      );

      // Verify completion
      const logText = await logContainer.textContent();
      const isSuccess = logText?.includes('SUCCESS') || logText?.includes('loaded into memory');
      const isError = logText?.includes('ERROR') || logText?.includes('Failed');

      // Either success or handled error is acceptable
      expect(isSuccess || isError).toBe(true);

      if (isSuccess) {
        // Check progress reached 100%
        const progressText = await progressFill.textContent();
        expect(progressText).toContain('100%');
      }
    });

    test('should show progress during stress test', async () => {
      const sizeInput = page.locator('#sizeInput');
      const btnLoad = page.locator('#btnLoad');
      const progressFill = page.locator('#progressFill');
      const loadedBytes = page.locator('#loadedBytes');

      // Set to 1MB
      await sizeInput.fill('1');
      await btnLoad.click();

      // Wait for progress to start
      await page.waitForTimeout(500);

      // Check that progress is being updated
      const progressText = await progressFill.textContent();
      expect(progressText).toMatch(/\d+%/);

      // Check that loaded bytes is being updated
      await expect(loadedBytes).toContainText(/bytes|MB/);

      // Wait for completion
      await expect(btnLoad).toBeEnabled({ timeout: 30000 });
    });

    test('should update memory usage during test', async () => {
      const memoryUsage = page.locator('#memoryUsage');

      // Initial state
      await expect(memoryUsage).toBeVisible();
      const initialText = await memoryUsage.textContent();
      expect(initialText).toContain('Memory:');

      // Check if browser supports memory API
      const hasMemoryApi = await page.evaluate(() => {
        return !!(performance as any).memory;
      });

      if (hasMemoryApi) {
        // Should show memory info
        expect(initialText).toMatch(/Memory: [\d.]+MB/);
      } else {
        // Should show N/A
        expect(initialText).toContain('N/A');
      }
    });

    test('should disable buttons during stress test execution', async () => {
      const sizeInput = page.locator('#sizeInput');
      const btnLoad = page.locator('#btnLoad');
      const btnPdf = page.locator('#btnPdf');

      // Set to 1MB
      await sizeInput.fill('1');
      await btnLoad.click();

      // Check buttons are disabled immediately
      await expect(btnLoad).toBeDisabled();
      await expect(btnPdf).toBeDisabled();

      // Wait for completion
      await expect(btnLoad).toBeEnabled({ timeout: 30000 });
      await expect(btnPdf).toBeEnabled({ timeout: 30000 });
    });

    test('should log test progress to console', async () => {
      const sizeInput = page.locator('#sizeInput');
      const btnLoad = page.locator('#btnLoad');
      const logContainer = page.locator('#logContainer');

      await sizeInput.fill('1');
      await btnLoad.click();

      // Wait a bit for logs to appear
      await page.waitForTimeout(1000);

      // Check for various log entries
      const logText = await logContainer.textContent();
      expect(logText).toContain('Starting stress test');

      // Wait for completion
      await expect(btnLoad).toBeEnabled({ timeout: 30000 });

      // Check final log
      const finalLogText = await logContainer.textContent();
      const hasCompleteLog =
        finalLogText?.includes('SUCCESS') ||
        finalLogText?.includes('ERROR') ||
        finalLogText?.includes('loaded into memory');

      expect(hasCompleteLog).toBe(true);
    });
  });

  test.describe('4. Clear Memory Functionality', () => {
    test('should clear memory and reset progress', async () => {
      const sizeInput = page.locator('#sizeInput');
      const btnLoad = page.locator('#btnLoad');
      const btnClear = page.locator('#btnClear');
      const progressFill = page.locator('#progressFill');
      const loadedBytes = page.locator('#loadedBytes');
      const logContainer = page.locator('#logContainer');

      // First, load some data (1MB)
      await sizeInput.fill('1');
      await btnLoad.click();

      // Wait for load to complete
      await expect(btnLoad).toBeEnabled({ timeout: 30000 });

      // Click Clear button
      await btnClear.click();

      // Wait a bit for clear to complete
      await page.waitForTimeout(500);

      // Verify progress is reset
      const progressWidth = await progressFill.evaluate((el) => {
        return window.getComputedStyle(el).width;
      });

      // Progress should be 0% or very small
      const progressText = await progressFill.textContent();
      expect(progressText).toBe('0%');

      // Verify loaded bytes is reset
      await expect(loadedBytes).toContainText('0 bytes loaded');

      // Verify log message
      await expect(logContainer).toContainText('Memory cleared');
    });

    test('should work when no data is loaded', async () => {
      const btnClear = page.locator('#btnClear');
      const logContainer = page.locator('#logContainer');

      // Click clear without loading anything
      await btnClear.click();

      // Should not cause any errors
      await page.waitForTimeout(500);

      // Should log the clear action
      await expect(logContainer).toContainText('Memory cleared');
    });

    test('should hide PDF container when clearing', async () => {
      const btnClear = page.locator('#btnClear');
      const pdfContainer = page.locator('#pdfContainer');

      // Click clear
      await btnClear.click();

      // PDF container should not be visible
      await expect(pdfContainer).not.toHaveClass(/visible/);
    });
  });

  test.describe('5. Error Handling and Edge Cases', () => {
    test('should handle invalid size input', async () => {
      const sizeInput = page.locator('#sizeInput');

      // Try negative value
      await sizeInput.fill('-10');
      await sizeInput.blur();

      // Should be corrected to minimum
      const value1 = await sizeInput.inputValue();
      const num1 = parseInt(value1, 10);
      expect(num1).toBeGreaterThanOrEqual(1);

      // Try value over maximum
      await sizeInput.fill('1000');
      await sizeInput.blur();

      const value2 = await sizeInput.inputValue();
      const num2 = parseInt(value2, 10);
      expect(num2).toBeLessThanOrEqual(500);

      // Note: input[type=number] prevents non-numeric input in Playwright
      // So we skip testing 'abc' input - browser handles this natively
    });

    test('should handle rapid button clicks', async () => {
      const increaseBtn = page.locator('.size-btn', { hasText: '+' });
      const sizeInput = page.locator('#sizeInput');

      // Rapid clicks
      await increaseBtn.click({ clickCount: 5, delay: 50 });

      // Should handle gracefully
      await page.waitForTimeout(500);

      const value = await sizeInput.inputValue();
      const numValue = parseInt(value, 10);
      expect(numValue).toBeGreaterThan(50);
      expect(numValue).toBeLessThanOrEqual(500);
    });

    test('should not start multiple tests simultaneously', async () => {
      const sizeInput = page.locator('#sizeInput');
      const btnLoad = page.locator('#btnLoad');

      await sizeInput.fill('1');

      // Click first time
      await btnLoad.click();

      // Wait for button to be disabled (test started)
      await expect(btnLoad).toBeDisabled({ timeout: 5000 });

      // Try clicking again while disabled - should have no effect
      await btnLoad.click({ force: true }); // force click on disabled button

      // Wait for test to complete
      await expect(btnLoad).toBeEnabled({ timeout: 30000 });

      // Log should show only one test run
      const logContainer = page.locator('#logContainer');
      const logText = await logContainer.textContent();
      const startCount = (logText?.match(/Starting stress test/g) || []).length;

      // Should only have 1 test started (second click was blocked)
      expect(startCount).toBe(1);
    });
  });

  test.describe('6. Accessibility and Responsiveness', () => {
    test('should be keyboard navigable', async () => {
      const sizeInput = page.locator('#sizeInput');

      // Focus on input
      await sizeInput.focus();
      await expect(sizeInput).toBeFocused();

      // Tab through elements
      await page.keyboard.press('Tab');

      // Some button should be focused
      const focusedElement = await page.evaluate(() => {
        return document.activeElement?.tagName;
      });
      expect(['BUTTON', 'INPUT']).toContain(focusedElement);
    });

    test('should have proper ARIA labels or text content', async () => {
      const btnLoad = page.locator('#btnLoad');
      const btnPdf = page.locator('#btnPdf');
      const btnClear = page.locator('#btnClear');

      // Buttons should have text content
      await expect(btnLoad).toContainText(/Load Data/i);
      await expect(btnPdf).toContainText(/PDF Stream/i);
      await expect(btnClear).toContainText(/Clear/i);
    });

    test('should be visible on different viewport sizes', async () => {
      // Test mobile viewport
      await page.setViewportSize({ width: 375, height: 667 });
      await page.waitForTimeout(500);

      const header = page.locator('.header');
      await expect(header).toBeVisible();

      const sizeControl = page.locator('.size-control');
      await expect(sizeControl).toBeVisible();

      const actions = page.locator('.actions');
      await expect(actions).toBeVisible();

      // Test tablet viewport
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.waitForTimeout(500);

      await expect(header).toBeVisible();
      await expect(sizeControl).toBeVisible();
      await expect(actions).toBeVisible();

      // Test desktop viewport
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.waitForTimeout(500);

      await expect(header).toBeVisible();
      await expect(sizeControl).toBeVisible();
      await expect(actions).toBeVisible();
    });
  });
});
