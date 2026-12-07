import { expect, test } from '@playwright/test';

// The panel's tooltips come from Storybook's components, which change between
// Storybook 10 and 11. Each story's play function hovers its trigger; the
// tooltip must then be open, on every Storybook the CI runs.
// On CI, Storybook 11 once left one of these tooltips closed (1 run in 6)
// without reproducing locally; real hover was not affected. Retries record a
// trace (trace: 'on-first-retry'), and the report marks the test as flaky.
test.describe.configure({ retries: 2 });

const stories = [
	{ id: 'addon-ui-code-block--copy-tooltip', text: 'Copy' },
	{
		id: 'addon-ui-code-block--warning-tooltip',
		text: 'getByRole without name can match any button',
	},
	{
		id: 'addon-ui-save-to-story--disabled-in-production',
		text: 'Only available in development mode',
	},
];

for (const { id, text } of stories) {
	test(`tooltip opens: ${id}`, async ({ page }) => {
		await page.goto(`/iframe.html?id=${id}&viewMode=story`);
		await expect(page.getByRole('tooltip')).toContainText(text, {
			timeout: 15_000,
		});
	});
}
