import { createServer } from 'node:net';
import { defineConfig, devices } from '@playwright/test';

// The e2e tests that need a Storybook dev server: saving writes the story
// file, which a static build cannot do. `playwright.config.ts` runs the rest,
// on a static build. Build the addon (`pnpm build`) and its CSS
// (`pnpm tailwind`) first.

/** A port nothing listens on, so a Storybook another checkout runs is left alone. */
const freePort = () =>
	new Promise<number>((resolve, reject) => {
		const server = createServer();
		server.unref();
		server.on('error', reject);
		server.listen(0, () => {
			const address = server.address();
			server.close(() =>
				typeof address === 'object' && address
					? resolve(address.port)
					: reject(new Error('No free port')),
			);
		});
	});

// Playwright loads this file again in each worker; they inherit the port.
process.env.TCG_DEV_PORT ??= String(await freePort());
const port = Number(process.env.TCG_DEV_PORT);

export default defineConfig({
	testDir: './e2e/dev-server',
	// The tests save into the same story file, one at a time.
	fullyParallel: false,
	workers: 1,
	forbidOnly: !!process.env.CI,
	retries: 0,
	timeout: 120_000,
	reporter: [['html', { outputFolder: './playwright-report/dev-server' }]],
	use: {
		baseURL: `http://localhost:${port}`,
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure',
	},
	webServer: {
		command: `storybook dev -p ${port} --no-open --ci`,
		url: `http://localhost:${port}/index.json`,
		reuseExistingServer: false,
		timeout: 180_000,
		env: { STORYBOOK_DISABLE_TELEMETRY: '1' },
	},
	projects: [
		{
			name: 'chromium',
			use: {
				...devices['Desktop Chrome'],
				viewport: { width: 1440, height: 900 },
			},
		},
	],
});
