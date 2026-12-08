// biome-ignore lint/correctness/noUnusedImports: Must be here for the classic JSX transform
import React, { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { ThemeProvider, convert, themes } from 'storybook/theming';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { SaveStoryButton } from './SaveStory';
import { EVENTS } from './constants';

// What `SaveStoryButton` does with the manager API: the request it sends and
// what it does with the answer. The manager API is replaced by a fake.
const { api, requestResponse } = vi.hoisted(() => ({
	api: {
		getCurrentStoryData: vi.fn(),
		getChannel: vi.fn(() => ({})),
		selectStory: vi.fn(),
		addNotification: vi.fn(),
	},
	requestResponse: vi.fn(),
}));

// On Storybook 11, `storybook/theming` resolves to its Node build here, which
// has no `styled`; the panel gets the browser build, `storybook/theming/emotion`.
// Storybook 10 has `styled` in its only build and no `emotion` entry.
vi.mock('storybook/theming', async (importOriginal) => {
	const theming = await importOriginal<Record<string, unknown>>();
	if (theming.styled) {
		return theming;
	}
	const browserBuild = 'storybook/theming/emotion';
	return import(/* @vite-ignore */ browserBuild);
});

vi.mock('storybook/manager-api', () => ({
	useStorybookApi: () => api,
	experimental_requestResponse: requestResponse,
}));

const storyEntry = {
	id: 'examples-factory-form--default',
	type: 'story',
	subtype: 'story',
	parent: 'examples-factory-form',
	name: 'Default',
	importPath: './src/examples/FactoryForm.stories.tsx',
};
const testEntry = {
	id: 'examples-factory-form--default:shows-the-form',
	type: 'story',
	subtype: 'test',
	parent: 'examples-factory-form--default',
	name: 'shows the form',
	importPath: './src/examples/FactoryForm.stories.tsx',
};

// Tells React the renders below are wrapped in `act`.
(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
	vi.clearAllMocks();
	(globalThis as unknown as { CONFIG_TYPE: string }).CONFIG_TYPE = 'DEVELOPMENT';
	container = document.createElement('div');
	document.body.append(container);
	root = createRoot(container);
});

afterEach(() => {
	act(() => root.unmount());
	container.remove();
});

const buttonNamed = (name: string) => {
	const button = [...container.querySelectorAll('button')].find(
		(element) => element.textContent?.trim() === name,
	);
	if (!button) {
		throw new Error(`No "${name}" button in: ${container.textContent}`);
	}
	return button;
};

/** Renders the button with `entry` selected, saves under its pre-filled name, and returns the request. */
const saveFrom = async (entry: object, newStoryId: string, created = true) => {
	api.getCurrentStoryData.mockReturnValue(entry);
	requestResponse.mockResolvedValue({ newStoryId, created });
	await act(async () =>
		root.render(
			<ThemeProvider theme={convert(themes.light)}>
				<SaveStoryButton
					code={{ imports: [], play: [] }}
					turnOffRecording={() => {}}
				/>
			</ThemeProvider>,
		),
	);
	await act(async () => buttonNamed('Save to story').click());
	await act(async () => buttonNamed('Save').click());
	expect(requestResponse).toHaveBeenCalledTimes(1);
	const [, requestEvent, , payload] = requestResponse.mock.calls[0];
	expect(requestEvent).toBe(EVENTS.SAVE_NEW_STORY_REQUEST);
	return payload;
};

describe('SaveStoryButton', () => {
	test('saves a story entry to itself and stays on it', async () => {
		const payload = await saveFrom(storyEntry, storyEntry.id, false);
		expect(payload).toMatchObject({ csfId: storyEntry.id, name: 'Default' });
		expect(api.selectStory).toHaveBeenCalledWith(storyEntry.id);
		expect(container.textContent).toContain('Saved');
	});

	test('saves a test entry to its parent story', async () => {
		const payload = await saveFrom(
			testEntry,
			'examples-factory-form--shows-the-form',
		);
		expect(payload).toMatchObject({
			csfId: 'examples-factory-form--default',
			name: 'shows the form',
		});
	});

	test('opens the new story saved from a test entry', async () => {
		await saveFrom(testEntry, 'examples-factory-form--shows-the-form');
		expect(api.addNotification).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'create-new-story-file-success' }),
		);
		expect(api.selectStory).toHaveBeenCalledWith(
			'examples-factory-form--shows-the-form',
		);
	});

	test('opens another story it updated, saying it was updated', async () => {
		await saveFrom(testEntry, 'examples-factory-form--disabled', false);
		expect(api.addNotification).toHaveBeenCalledWith(
			expect.objectContaining({
				content: {
					headline: 'Story updated',
					subHeadline: 'shows the form was updated',
				},
			}),
		);
		expect(api.selectStory).toHaveBeenCalledWith(
			'examples-factory-form--disabled',
		);
	});

	test('stays on a test entry whose parent story it updated', async () => {
		await saveFrom(testEntry, 'examples-factory-form--default', false);
		expect(api.addNotification).not.toHaveBeenCalled();
		expect(api.selectStory).toHaveBeenCalledWith(testEntry.id);
		expect(container.textContent).toContain('Saved');
	});
});
