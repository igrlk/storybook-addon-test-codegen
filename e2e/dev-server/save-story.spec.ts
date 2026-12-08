import { spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { type Page, expect, test } from '@playwright/test';

// "Save to story" end to end, on a Storybook dev server: record on an entry,
// save, and check the story file the server wrote and what the panel did.
// Every test saves into the fixture file and restores it afterwards.

const FIXTURE = 'src/examples/FactoryForm.stories.tsx';
const STORY = 'examples-factory-form--default';
const TEST_ENTRY = `${STORY}:shows-the-form`;
const OTHER = 'examples-factory-form--other';
const RECORDED = 'recorded by e2e';
// What the recording above writes into a story's play function.
const RECORDED_PLAY = `'textbox', { name: 'Email Address' }), '${RECORDED}')`;
// What a copy of `Default` keeps and a copy of `Other` lacks.
const DEFAULT_MARKER = /fixture: ["']default["']/;
const TEST_CALL = `Default.test('shows the form', async ({ canvas }) => {
	await expect(canvas.getAllByRole('textbox')[0]).toBeVisible();
});`;

let original: string;

test.beforeAll(async () => {
	// The tests restore the fixture to what it is now, so it has to be the
	// committed one: a run that was killed can leave it saved into.
	const diff = spawnSync('git', ['diff', '--quiet', 'HEAD', '--', FIXTURE]);
	if (diff.status === 1) {
		throw new Error(
			`${FIXTURE} has uncommitted changes. Restore it (git checkout -- ${FIXTURE}) and run again.`,
		);
	}
	if (diff.status !== 0) {
		console.warn(`Could not check ${FIXTURE} with git; using it as it is.`);
	}
	original = await readFile(FIXTURE, 'utf8');
});

const factoryFormIds = async (page: Page) => {
	const response = await page.request.get('/index.json');
	const { entries } = (await response.json()) as {
		entries: Record<string, unknown>;
	};
	return Object.keys(entries)
		.filter((id) => id.startsWith('examples-factory-form--'))
		.sort();
};

test.afterEach(async ({ page }) => {
	if ((await readFile(FIXTURE, 'utf8')) === original) {
		return;
	}
	await writeFile(FIXTURE, original);
	// Wait for Storybook to index the restored file before the next test.
	await expect
		.poll(() => factoryFormIds(page), { timeout: 30_000 })
		.toEqual([STORY, TEST_ENTRY, OTHER]);
});

const preview = (page: Page) =>
	page.locator('iframe[title="storybook-preview-iframe"]').contentFrame();

/** Opens `entryId`, records typing into its email field, and opens the save input. */
const record = async (page: Page, entryId: string) => {
	await page.goto(`/?path=/story/${entryId}`);
	await page.getByRole('tab', { name: 'Interaction Recorder' }).click();

	// Recording can't start until Storybook has loaded the story.
	await expect(async () => {
		await page
			.getByRole('button', { name: 'Start recording Stop recording' })
			.click();
		await expect(page.getByText('Recording is in progress...')).toBeVisible({
			timeout: 1_000,
		});
	}).toPass({ timeout: 60_000 });

	// The preview turns recording on a moment after the panel does; type again
	// until the panel shows the recorded line.
	const email = preview(page).getByRole('textbox', { name: 'Email Address' });
	await expect(async () => {
		await email.click();
		await email.fill(RECORDED);
		await expect(page.getByText(RECORDED_PLAY)).toBeVisible({
			timeout: 2_000,
		});
	}).toPass({ timeout: 30_000 });

	await page.getByRole('button', { name: 'Save to story', exact: true }).click();
};

// The server answers a save after writing the file and waiting up to 3 s for
// the story to render again, and only then does the panel say how it went.
const RESPONSE = { timeout: 15_000 };
// After that the panel selects the saved story, retrying for up to 20 s while
// Storybook indexes it (`trySelectNewStory`); allow for all of that.
const NAVIGATION = { timeout: 30_000 };

const save = async (page: Page, name: string) => {
	await page.getByPlaceholder('Type story name').fill(name);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
};

const fixture = () => readFile(FIXTURE, 'utf8');

/**
 * The statement exporting `exportName`: from its `export` line to the first
 * unindented line that ends it (`});`, or the same line). Throws when the
 * file has no such story, so a `not` check can't pass on a missing one.
 */
const storySource = async (exportName: string) => {
	const lines = (await fixture()).split('\n');
	const first = lines.findIndex((line) =>
		line.startsWith(`export const ${exportName} =`),
	);
	if (first === -1) {
		throw new Error(`${FIXTURE} has no story ${exportName}`);
	}
	const last = lines.findIndex(
		(line, index) => index >= first && /^\S.*;$/.test(line),
	);
	return lines.slice(first, last + 1).join('\n');
};

test.describe('from a test entry', () => {
	test("under the test's name, saves a new story copied from the parent", async ({
		page,
	}) => {
		await record(page, TEST_ENTRY);
		await expect(page.getByPlaceholder('Type story name')).toHaveValue(
			'shows the form',
		);
		await save(page, 'shows the form');

		await expect(page.getByText('Story file created')).toBeVisible(RESPONSE);
		await expect(page).toHaveURL(
			/path=\/story\/examples-factory-form--shows-the-form$/,
			NAVIGATION,
		);
		await expect.poll(() => storySource('showsTheForm')).toContain(RECORDED_PLAY);
		expect(await storySource('showsTheForm')).toMatch(DEFAULT_MARKER);
		expect(await fixture()).toContain(TEST_CALL);
		expect(await storySource('Default')).not.toContain(RECORDED_PLAY);
		// The new story loads and its play function types what was recorded.
		await expect(
			preview(page).getByRole('textbox', { name: 'Email Address' }),
		).toHaveValue(RECORDED, { timeout: 30_000 });
	});

	test("under the parent's name, updates the parent and stays on the test", async ({
		page,
	}) => {
		await record(page, TEST_ENTRY);
		await save(page, 'Default');

		await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible(
			RESPONSE,
		);
		await expect(page).toHaveURL(new RegExp(`path=/story/${TEST_ENTRY}$`));
		await expect.poll(() => storySource('Default')).toContain(RECORDED_PLAY);
		expect(await storySource('Default')).toMatch(DEFAULT_MARKER);
		expect(await fixture()).toContain(TEST_CALL);

		// The test now runs the parent's new play, then its own check, and passes.
		await page.reload();
		await page.getByRole('tab', { name: /^Interactions/ }).click();
		await expect(page.getByText(/^pass$/i)).toBeVisible({ timeout: 30_000 });
		await expect(
			preview(page).getByRole('textbox', { name: 'Email Address' }),
		).toHaveValue(RECORDED);
	});

	test("under another story's name, updates that story and opens it", async ({
		page,
	}) => {
		await record(page, TEST_ENTRY);
		await save(page, 'Other');

		await expect(page.getByText('Story updated')).toBeVisible(RESPONSE);
		await expect(page).toHaveURL(new RegExp(`path=/story/${OTHER}$`), NAVIGATION);
		await expect.poll(() => storySource('Other')).toContain(RECORDED_PLAY);
		expect(await storySource('Default')).not.toContain(RECORDED_PLAY);
		expect(await fixture()).toContain(TEST_CALL);
	});
});

test.describe('from a story entry', () => {
	test('under a new name, saves a new story and opens it', async ({ page }) => {
		await record(page, OTHER);
		await save(page, 'From Story');

		await expect(page.getByText('Story file created')).toBeVisible(RESPONSE);
		await expect(page).toHaveURL(
			/path=\/story\/examples-factory-form--from-story$/,
			NAVIGATION,
		);
		await expect.poll(() => storySource('FromStory')).toContain(RECORDED_PLAY);
		expect(await storySource('FromStory')).not.toMatch(DEFAULT_MARKER);
		expect(await storySource('Other')).toBe(
			'export const Other = meta.story({});',
		);
	});

	test('under its own name, updates it and stays on it', async ({ page }) => {
		await record(page, OTHER);
		await expect(page.getByPlaceholder('Type story name')).toHaveValue('Other');
		await save(page, 'Other');

		await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible(
			RESPONSE,
		);
		await expect(page).toHaveURL(new RegExp(`path=/story/${OTHER}$`), NAVIGATION);
		await expect.poll(() => storySource('Other')).toContain(RECORDED_PLAY);
	});
});
