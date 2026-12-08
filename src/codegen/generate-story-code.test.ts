import { loadCsf } from 'storybook/internal/csf-tools';
import { describe, expect, test } from 'vitest';
import { generateStoryCode } from './generate-story-code';
import { loadStorySaver } from './story-saver';

// What `generateStoryCode` decides itself, on whichever csf-tools are
// installed: which story it edits and the id it reports. The exact output
// of each csf-tools generation is in `generate-story-code-babel.test.ts`
// and `generate-story-code-estree.test.ts`.

const story = `import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const Default: Story = {};

export const CustomName: Story = {
    name: 'My cool name',
};
`;

const save = async (name: string, csfId = 'form--default') =>
	generateStoryCode({
		saver: await loadStorySaver(),
		csf: loadCsf(story, { makeTitle: () => 'story' }),
		csfId,
		name,
		args: '{"label":"Go"}',
		code: {
			imports: [{ text: "import { userEvent } from 'storybook/test';" }],
			play: [
				{ text: 'play: async ({ canvasElement }) => {' },
				{ text: '\tawait userEvent.click(canvasElement);' },
				{ text: '}' },
			],
		},
	});

const exportsOf = (code: string) =>
	[...code.matchAll(/^export const (\w+)/gm)].map((match) => match[1]);

describe('generateStoryCode', () => {
	test('copies the story under a name made from the given one', async () => {
		const { storyCode, newStoryId, created } = await save('New fancy-story');
		expect(newStoryId).toBe('form--new-fancy-story');
		expect(created).toBe(true);
		expect(exportsOf(storyCode)).toEqual([
			'Default',
			'CustomName',
			'NewFancyStory',
		]);
		expect(storyCode).toContain('userEvent.click(canvasElement)');
	});

	// As Storybook's own "Save as new story" does: the copy renders like the
	// story it was recorded on, with the controls the user changed.
	test("keeps the source story's args in the copy, with the changed ones", async () => {
		const { storyCode } = await generateStoryCode({
			saver: await loadStorySaver(),
			csf: loadCsf(
				`import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';

const meta: Meta<typeof Button> = { component: Button };
export default meta;
type Story = StoryObj<typeof Button>;

export const Primary: Story = {
    args: { primary: true, label: 'Button', onClick: fn() },
};
`,
				{ makeTitle: () => 'story' },
			),
			csfId: 'button--primary',
			name: 'Primary copy',
			args: '{"label":"Go"}',
			code: {
				imports: [],
				play: ['play: async () => {', '}'].map((text) => ({ text })),
			},
		});
		const copy = storyCode.slice(storyCode.indexOf('export const PrimaryCopy'));
		expect(copy).toMatch(/primary: true/);
		expect(copy).toMatch(/onClick: fn\(\)/);
		expect(copy).toMatch(/label: ['"]Go['"]/);
		expect(copy).not.toMatch(/['"]Button['"]/);
	});

	test.each([
		['args: baseArgs', 'baseArgs'],
		['args', 'args'],
	])(
		'copies a story with `%s` into args the changed ones can be set on',
		async (property, variable) => {
			const { storyCode } = await generateStoryCode({
				saver: await loadStorySaver(),
				csf: loadCsf(
					`import { Button } from './Button';

export default { component: Button };

const ${variable} = { label: 'Button' };

export const Primary = { ${property} };
`,
					{ makeTitle: () => 'story' },
				),
				csfId: 'button--primary',
				name: 'Copy',
				args: '{"label":"Go"}',
				code: {
					imports: [],
					play: ['play: async () => {', '}'].map((text) => ({ text })),
				},
			});
			const copy = storyCode.slice(storyCode.indexOf('export const Copy'));
			expect(copy).toMatch(
				new RegExp(`args: \\{\\s*\\.\\.\\.${variable},\\s*label: ['"]Go['"]`),
			);
		},
	);

	test.each([
		"args: { label: 'Button' } as Args",
		"args: { label: 'Button' } satisfies Args",
		"'args': { label: 'Button' }",
	])('copies a story with `%s` with the changed args', async (property) => {
		const { storyCode } = await generateStoryCode({
			saver: await loadStorySaver(),
			csf: loadCsf(
				`import { Button } from './Button';

export default { component: Button };

export const Primary = { ${property} };
`,
				{ makeTitle: () => 'story' },
			),
			csfId: 'button--primary',
			name: 'Copy',
			args: '{"label":"Go"}',
			code: {
				imports: [],
				play: ['play: async () => {', '}'].map((text) => ({ text })),
			},
		});
		const copy = storyCode.slice(storyCode.indexOf('export const Copy'));
		expect(copy).toMatch(/label: ['"]Go['"]/);
		expect(copy).not.toMatch(/['"]Button['"]/);
		expect(copy.match(/args['"]?:/g)).toHaveLength(1);
	});

	/** Saves `story` (the source, exported as `Primary`) as a copy with the given changed args. */
	const copyOf = async (story: string, args: Record<string, unknown>) => {
		const { storyCode } = await generateStoryCode({
			saver: await loadStorySaver(),
			csf: loadCsf(
				`import { Button } from './Button';

export default { component: Button };

${story}
`,
				{ makeTitle: () => 'story' },
			),
			csfId: 'button--primary',
			name: 'Copy',
			args: JSON.stringify(args),
			code: {
				imports: [],
				play: ['play: async () => {', '}'].map((text) => ({ text })),
			},
		});
		// The whole file still parses.
		loadCsf(storyCode, { makeTitle: () => 'story' }).parse();
		return storyCode.slice(storyCode.indexOf('export const Copy'));
	};

	test('sets a changed arg at the top of args, not on a nested key of that name', async () => {
		const copy = await copyOf(
			"export const Primary = { args: { user: { label: 'Nested' }, label: 'Button' } };",
			{ label: 'Go' },
		);
		expect(copy).toMatch(/user: \{\s*label:\s*['"]Nested['"]\s*\}/);
		// The top-level `label`, after the `user` object, not inside it.
		expect(copy).toMatch(/\}\s*,\s*label:\s*['"]Go['"]/);
		expect(copy).not.toMatch(/['"]Button['"]/);
	});

	test.each([
		["'label': 'Button'", 'label', /['"]?label['"]?:\s*['"]Go['"]/],
		["'aria-label': 'Button'", 'aria-label', /['"]aria-label['"]:\s*['"]Go['"]/],
	])('sets a changed arg written as %s in place', async (arg, name, set) => {
		const copy = await copyOf(`export const Primary = { args: { ${arg} } };`, {
			[name]: 'Go',
		});
		expect(copy).toMatch(set);
		expect(copy).not.toMatch(/['"]Button['"]/);
	});

	test('sets changed args after the args of a story the source spreads', async () => {
		const copy = await copyOf(
			`const Base = { args: { label: 'B' } };

export const Primary = { ...Base };`,
			{ label: 'Go' },
		);
		const spread = copy.indexOf('...Base');
		const args = copy.search(
			/args:\s*\{\s*\.\.\.Base\.args,\s*label:\s*['"]Go['"]/,
		);
		expect(spread).toBeGreaterThan(-1);
		expect(args).toBeGreaterThan(spread);
	});

	/** Saves `story` (the source, exported as `Primary`) in place with the given changed args. */
	const saveInPlace = async (story: string, args: Record<string, unknown>) => {
		const { storyCode } = await generateStoryCode({
			saver: await loadStorySaver(),
			csf: loadCsf(
				`import { Button } from './Button';

export default { component: Button };

${story}
`,
				{ makeTitle: () => 'story' },
			),
			csfId: 'button--primary',
			name: 'Primary',
			args: JSON.stringify(args),
			code: {
				imports: [],
				play: ['play: async () => {', '}'].map((text) => ({ text })),
			},
		});
		loadCsf(storyCode, { makeTitle: () => 'story' }).parse();
		return storyCode.slice(storyCode.indexOf('export const Primary'));
	};

	test.each([
		["const label = 'Button';\n\nexport const Primary = { args: { label } };"],
		["export const Primary = { 'args': { 'label': 'Button' } };"],
		["export const Primary = { args: { label: 'Button' } as Args };"],
	])('updates a changed arg in place in `%s`', async (story) => {
		const saved = await saveInPlace(story, { label: 'Go' });
		expect(saved).toMatch(/['"]?label['"]?:\s*['"]Go['"]/);
		expect(saved.match(/['"]?label['"]?:/g)).toHaveLength(1);
	});

	test('sets changed args after the args of a story the source spreads from an object', async () => {
		const copy = await copyOf(
			`const stories = { Base: { args: { label: 'B' } } };

export const Primary = { ...stories.Base };`,
			{ label: 'Go' },
		);
		const spread = copy.indexOf('...stories.Base');
		const args = copy.search(
			/args:\s*\{\s*\.\.\.stories\.Base\.args,\s*label:\s*['"]Go['"]/,
		);
		expect(spread).toBeGreaterThan(-1);
		expect(args).toBeGreaterThan(spread);
	});

	test('updates the story whose name property matches', async () => {
		const { storyCode, newStoryId } = await save(
			'My cool name',
			'form--custom-name',
		);
		expect(newStoryId).toBe('form--custom-name');
		expect(exportsOf(storyCode)).toEqual(['Default', 'CustomName']);
		expect(storyCode).toContain('userEvent.click(canvasElement)');
	});

	test('updates the story whose export name matches', async () => {
		const { storyCode, newStoryId } = await save('Default');
		expect(newStoryId).toBe('form--default');
		expect(exportsOf(storyCode)).toEqual(['Default', 'CustomName']);
	});

	test.each(['показывает форму', 'показать 2', 'delete', 'new', 'to -'])(
		'rejects "%s", which leaves no export name, for a new story',
		async (name) => {
			await expect(save(name)).rejects.toThrow(`Cannot name a story "${name}"`);
		},
	);

	test.each([
		['customName', 'form--custom-name'],
		['default', 'form--default'],
	])('updates the story whose id "%s" would take', async (name, storyId) => {
		const { storyCode, newStoryId, created } = await save(
			name,
			'form--custom-name',
		);
		expect(newStoryId).toBe(storyId);
		expect(created).toBe(false);
		expect(exportsOf(storyCode)).toEqual(['Default', 'CustomName']);
	});

	test('ignores spaces around the name', async () => {
		const { storyCode, newStoryId } = await save(' New story ');
		expect(newStoryId).toBe('form--new-story');
		expect(exportsOf(storyCode)).toEqual(['Default', 'CustomName', 'NewStory']);
	});

	test('reports the story it updated when that is not the source story', async () => {
		const { storyCode, newStoryId } = await save('My cool name');
		expect(newStoryId).toBe('form--custom-name');
		expect(exportsOf(storyCode)).toEqual(['Default', 'CustomName']);
		expect(storyCode).toContain('userEvent.click(canvasElement)');
	});

	test('rejects a source story the file does not have', async () => {
		await expect(save('NewStory', 'form--missing')).rejects.toThrow(
			'Source story not found.',
		);
	});
});
