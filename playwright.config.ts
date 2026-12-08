import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	testDir: './e2e',
	// These need a dev server: `playwright.dev.config.ts` runs them.
	testIgnore: '**/dev-server/**',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: 0,
	reporter: [['html', { outputFolder: './playwright-report' }]],
	use: {
		baseURL: 'http://localhost:6006',
		trace: 'on-first-retry',
		screenshot: 'only-on-failure',
	},
	projects: [
		{
			name: 'chromium',
			use: { ...devices['Desktop Chrome'] },
		},
	],
});
