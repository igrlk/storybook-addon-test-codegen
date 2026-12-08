// biome-ignore lint/correctness/noUnusedImports: Must be here for the classic JSX transform
import React, { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { ThemeProvider, convert, themes } from 'storybook/theming';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { SaveStoryButton, trySelectNewStory } from './SaveStory';
import { EVENTS } from './constants';

// What `SaveStoryButton` does with the manager API: the request it sends and
// what it does with the answer. The manager API is replaced by a fake.
const { api, requestResponse, turnOffRecording } = vi.hoisted(() => ({
	api: {
		getCurrentStoryData: vi.fn(),
		getChannel: vi.fn(() => ({})),
		selectStory: vi.fn(),
		addNotification: vi.fn(),
	},
	requestResponse: vi.fn(),
	turnOffRecording: vi.fn(),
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
	// A test can make it throw, as for a story Storybook hasn't indexed yet.
	api.selectStory.mockReset();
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

const renderButton = (isRecording = false) =>
	act(async () =>
		root.render(
			<ThemeProvider theme={convert(themes.light)}>
				<SaveStoryButton
					code={{ imports: [], play: [] }}
					turnOffRecording={turnOffRecording}
					isRecording={isRecording}
				/>
			</ThemeProvider>,
		),
	);

/** Clicks "Save to story", then "Save" under the pre-filled name. */
const clickSave = async () => {
	await act(async () => buttonNamed('Save to story').click());
	await act(async () => buttonNamed('Save').click());
};

/** Renders the button with `entry` selected, saves under its pre-filled name, and returns the request. */
const saveFrom = async (entry: object, newStoryId: string, created = true) => {
	api.getCurrentStoryData.mockReturnValue(entry);
	requestResponse.mockResolvedValue({ newStoryId, created });
	await renderButton(true);
	await clickSave();
	expect(requestResponse).toHaveBeenCalledTimes(1);
	const [, requestEvent, , payload] = requestResponse.mock.calls[0];
	expect(requestEvent).toBe(EVENTS.SAVE_NEW_STORY_REQUEST);
	return payload;
};

/** Makes `selectStory` throw, as Storybook does for a story it hasn't indexed yet. */
const notIndexedYet = () =>
	api.selectStory.mockImplementation((id: string) => {
		throw new Error(`Unknown id or title: '${id}'`);
	});

const wait = (ms: number) =>
	act(() => new Promise((resolve) => setTimeout(resolve, ms)));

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

	test('stops opening the new story once the user opened another', async () => {
		notIndexedYet();
		await saveFrom(storyEntry, 'examples-factory-form--new');
		expect(api.selectStory).toHaveBeenCalledTimes(1);
		// The save worked: recording is off while the panel waits to open it.
		expect(turnOffRecording).toHaveBeenCalled();

		api.getCurrentStoryData.mockReturnValue({
			...storyEntry,
			id: 'examples-factory-form--other',
		});
		await wait(1_500);
		expect(api.selectStory).toHaveBeenCalledTimes(1);
	});

	test('stops opening the new story once the user records again', async () => {
		notIndexedYet();
		await saveFrom(storyEntry, 'examples-factory-form--new');
		await renderButton(false);
		await renderButton(true);
		const calls = api.selectStory.mock.calls.length;
		await wait(1_500);
		expect(api.selectStory).toHaveBeenCalledTimes(calls);
	});

	test('stops opening the new story once the user saves again', async () => {
		notIndexedYet();
		await saveFrom(storyEntry, 'examples-factory-form--new');
		requestResponse.mockResolvedValue({
			newStoryId: 'examples-factory-form--newer',
			created: true,
		});
		await clickSave();
		await wait(1_500);
		const opened = api.selectStory.mock.calls.map(([id]) => id);
		expect(opened.lastIndexOf('examples-factory-form--new')).toBeLessThan(
			opened.indexOf('examples-factory-form--newer'),
		);
	});

	test('stops opening the new story once the user reset the recording', async () => {
		notIndexedYet();
		await saveFrom(storyEntry, 'examples-factory-form--new');
		// Reset clears the recording, and the panel then drops this button.
		await act(async () => root.render(<div />));
		const calls = api.selectStory.mock.calls.length;
		await wait(1_500);
		expect(api.selectStory).toHaveBeenCalledTimes(calls);
	});

	test('says the story was saved when it cannot open it', async () => {
		vi.useFakeTimers();
		try {
			notIndexedYet();
			await saveFrom(storyEntry, 'examples-factory-form--new');
			// The panel gives up right after its 40th attempt, 39 waits later.
			await act(() => vi.advanceTimersByTimeAsync(39 * 500));
			expect(api.addNotification).toHaveBeenLastCalledWith(
				expect.objectContaining({
					content: {
						headline: 'Story saved',
						subHeadline: 'Open Default from the sidebar',
					},
				}),
			);
			// Never the failure that a save which worked used to report.
			expect(api.addNotification).not.toHaveBeenCalledWith(
				expect.objectContaining({ id: 'create-new-story-file-error' }),
			);
			expect(container.textContent).not.toContain('Failed to save');
		} finally {
			vi.useRealTimers();
		}
	});

	test('says the save failed when the server could not save', async () => {
		api.getCurrentStoryData.mockReturnValue(storyEntry);
		requestResponse.mockRejectedValue(new Error('Source story not found.'));
		await renderButton(true);
		await clickSave();
		expect(api.addNotification).toHaveBeenCalledWith(
			expect.objectContaining({
				content: {
					headline: 'Failed to save story',
					subHeadline: 'Please try again',
				},
			}),
		);
		expect(container.textContent).toContain('Failed to save');
		expect(api.selectStory).not.toHaveBeenCalled();
		expect(turnOffRecording).toHaveBeenCalled();
	});

	test('stays on a test entry whose parent story it updated', async () => {
		await saveFrom(testEntry, 'examples-factory-form--default', false);
		expect(api.addNotification).not.toHaveBeenCalled();
		expect(api.selectStory).toHaveBeenCalledWith(testEntry.id);
		expect(container.textContent).toContain('Saved');
	});
});

describe('trySelectNewStory', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	/** A `selectStory` that throws, as for a story not indexed yet, `failures` times. */
	const selectAfter = (failures: number) => {
		let calls = 0;
		return vi.fn(() => {
			calls += 1;
			if (calls <= failures) {
				throw new Error("Unknown id or title: 'story'");
			}
		});
	};

	// A cold dev server can take longer than the 5 s the panel used to allow.
	test('keeps trying while Storybook indexes the story for 15 s', async () => {
		const selectStory = selectAfter(30);
		const selected = trySelectNewStory(selectStory, 'story');
		await vi.advanceTimersByTimeAsync(15_000);
		await expect(selected).resolves.toBe('selected');
		expect(selectStory).toHaveBeenCalledTimes(31);
	});

	test('stops once the selection is no longer wanted', async () => {
		const selectStory = selectAfter(Number.POSITIVE_INFINITY);
		let wanted = true;
		const selected = trySelectNewStory(selectStory, 'story', () => wanted);
		await vi.advanceTimersByTimeAsync(2_000);
		wanted = false;
		await vi.advanceTimersByTimeAsync(1_000);
		await expect(selected).resolves.toBe('stopped');
		const calls = selectStory.mock.calls.length;
		await vi.advanceTimersByTimeAsync(20_000);
		expect(selectStory).toHaveBeenCalledTimes(calls);
	});

	// No wait after the last attempt: it would only delay saying so.
	test('gives up right after its 40th attempt, in under 20 s', async () => {
		const selectStory = selectAfter(Number.POSITIVE_INFINITY);
		const selected = trySelectNewStory(selectStory, 'story');
		await vi.advanceTimersByTimeAsync(39 * 500);
		await expect(selected).resolves.toBe('gave-up');
		expect(selectStory).toHaveBeenCalledTimes(40);
	});
});
