// biome-ignore lint/correctness/noUnusedImports: Must be here for the classic JSX transform
import React, { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { ThemeProvider, convert, themes } from 'storybook/theming';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { InteractionRecorder } from './InteractionRecorder';

// What `InteractionRecorder` hands the save button. The addon state, the
// manager API and the button itself are replaced by fakes.
const { recording, saveButtonProps } = vi.hoisted(() => ({
	recording: { value: false },
	saveButtonProps: [] as { isRecording: boolean }[],
}));

// See SaveStory.test.tsx: Storybook 11's Node build of `storybook/theming` has no `styled`.
vi.mock('storybook/theming', async (importOriginal) => {
	const theming = await importOriginal<Record<string, unknown>>();
	if (theming.styled) {
		return theming;
	}
	const browserBuild = 'storybook/theming/emotion';
	return import(/* @vite-ignore */ browserBuild);
});

vi.mock('storybook/manager-api', () => ({
	useChannel: () => {},
	useStorybookApi: () => ({
		getCurrentStoryData: () => ({
			id: 'examples-form--default',
			importPath: './Form.stories.tsx',
		}),
	}),
}));

vi.mock('./state', () => ({
	useInteractions: () => ['[]', vi.fn()],
	useIsRecording: () => [recording.value, vi.fn()],
	useIsAsserting: () => [false, vi.fn()],
}));

// A recording to save, so the panel shows the save button.
vi.mock('./codegen/interactions-to-code', () => ({
	convertInteractionsToCode: () => ({
		imports: [],
		play: [{ text: 'play: async () => {' }, { text: '}' }],
	}),
}));

vi.mock('./CodeBlock', () => ({ CodeBlock: () => null }));

vi.mock('./SaveStory', () => ({
	SaveStoryButton: (props: { isRecording: boolean }) => {
		saveButtonProps.push(props);
		return null;
	},
}));

(
	globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
	saveButtonProps.length = 0;
	container = document.createElement('div');
	document.body.append(container);
	root = createRoot(container);
});

afterEach(() => {
	act(() => root.unmount());
	container.remove();
});

const render = () =>
	act(async () =>
		root.render(
			<ThemeProvider theme={convert(themes.light)}>
				<InteractionRecorder />
			</ThemeProvider>,
		),
	);

// The save button stops opening a saved story once the user records again.
test.each([true, false])(
	'tells the save button whether it is recording (%s)',
	async (isRecording) => {
		recording.value = isRecording;
		await render();
		expect(saveButtonProps.at(-1)?.isRecording).toBe(isRecording);
	},
);
