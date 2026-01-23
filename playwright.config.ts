import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright Configuration for TC-6 Memory Stress Test E2E Testing
 *
 * This configuration sets up E2E testing for the Outlook Add-in PDF POC project
 * with focus on memory stress testing scenarios.
 */
export default defineConfig({
  // Test directory
  testDir: './e2e',

  // Maximum time one test can run
  timeout: 60000, // 60 seconds for memory-intensive tests

  // Test execution settings
  fullyParallel: false, // Run tests sequentially to avoid memory conflicts
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : 1, // Single worker to avoid memory issues

  // Reporter configuration
  reporter: [
    ['html', { outputFolder: 'test-results/playwright-report' }],
    ['json', { outputFile: 'test-results/e2e-results.json' }],
    ['list'],
  ],

  // Shared settings for all projects
  use: {
    // Base URL for the development server (HTTPS)
    baseURL: process.env.BASE_URL || 'https://localhost:3000',

    // Ignore HTTPS errors for self-signed certificates
    ignoreHTTPSErrors: true,

    // Trace settings
    trace: 'on-first-retry',

    // Screenshot settings
    screenshot: 'only-on-failure',

    // Video settings
    video: 'retain-on-failure',

    // Navigation timeout
    navigationTimeout: 30000,

    // Action timeout
    actionTimeout: 10000,
  },

  // Configure projects for different browsers
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Enable memory monitoring in Chrome
        launchOptions: {
          args: [
            '--enable-precise-memory-info',
            '--disable-dev-shm-usage',
            '--disable-blink-features=AutomationControlled'
          ]
        }
      },
    },

    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },

    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },

    // Mobile browsers for mobile-specific testing
    {
      name: 'Mobile Chrome',
      use: {
        ...devices['Pixel 5'],
        // Mobile-specific settings
        isMobile: true,
        hasTouch: true,
      },
    },

    {
      name: 'Mobile Safari',
      use: {
        ...devices['iPhone 12'],
        isMobile: true,
        hasTouch: true,
      },
    },
  ],

  // Web server configuration
  webServer: {
    command: 'npm run dev-server',
    port: 3000,
    timeout: 120000,
    reuseExistingServer: !process.env.CI,
    stdout: 'pipe',
    stderr: 'pipe',
  },

  // Output directory for test artifacts
  outputDir: 'test-results/artifacts',
});
