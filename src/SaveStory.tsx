import { CheckIcon } from '@storybook/icons';
import { dequal as deepEqual } from 'dequal';
// biome-ignore lint/correctness/noUnusedImports: Must be here for react@19 and non-react projects support
import React from 'react';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import type { Args } from 'storybook/internal/types';
import {
	experimental_requestResponse,
	useStorybookApi,
} from 'storybook/manager-api';
import type { GeneratedCode } from './codegen/interactions-to-code';
import { EVENTS } from './constants';
import {
	type SaveNewStoryRequestPayload,
	type SaveNewStoryResponsePayload,
	afterSave,
	sourceStoryId,
} from './data';
import {
	DisabledButton,
	ErrorButton,
	ErrorIcon,
	RotatingIcon,
	SaveContainer,
	SaveIconColorful,
	SaveInput,
	SavedButton,
	StyledButton,
	StyledCheckIcon,
} from './styles';

const stringifyArgs = (args: Record<string, unknown>) =>
	JSON.stringify(args, (_, value) => {
		if (typeof value === 'function') {
			return '__sb_empty_function_arg__';
		}
		return value;
	});

export type SaveStoryState =
	| 'button'
	| 'input'
	| 'creating'
	| 'success'
	| 'error';

/**
 * Presentational "Save to story" control. Renders every save state from props so
 * it can be driven directly (in tests and stories) without the manager API.
 */
export const SaveStoryView = ({
	state,
	isDevelopment,
	name,
	onNameChange,
	onStartInput,
	onSave,
}: {
	state: SaveStoryState;
	isDevelopment: boolean;
	name: string;
	onNameChange: (name: string) => void;
	onStartInput: () => void;
	onSave: () => void;
}) => (
	<SaveContainer>
		{state === 'button' && isDevelopment && (
			<StyledButton ariaLabel={false} onClick={onStartInput} variant="outline">
				<SaveIconColorful size={16} /> Save to story
			</StyledButton>
		)}

		{state === 'button' && !isDevelopment && (
			<DisabledButton
				ariaLabel={false}
				tooltip="Only available in development mode"
				variant="outline"
				type="button"
			>
				<SaveIconColorful size={16} /> Save to story
			</DisabledButton>
		)}

		{state === 'input' && (
			<>
				<SaveInput
					placeholder="Type story name"
					required
					autoFocus
					value={name}
					onChange={(e: ChangeEvent<HTMLInputElement>) =>
						onNameChange(e.target.value)
					}
				/>
				<StyledButton
					ariaLabel={false}
					onClick={onSave}
					type="submit"
					variant="outline"
				>
					Save
				</StyledButton>
			</>
		)}

		{state === 'creating' && (
			<StyledButton ariaLabel={false} onClick={onStartInput} variant="outline">
				<RotatingIcon /> Saving
			</StyledButton>
		)}

		{state === 'success' && (
			<SavedButton ariaLabel={false} variant="solid" type="button">
				<StyledCheckIcon /> Saved
			</SavedButton>
		)}

		{state === 'error' && (
			<ErrorButton ariaLabel={false} variant="ghost" type="button">
				<ErrorIcon /> Failed to save
			</ErrorButton>
		)}
	</SaveContainer>
);

export const SaveStoryButton = ({
	code,
	turnOffRecording,
	isRecording,
}: {
	code: GeneratedCode;
	turnOffRecording: () => void;
	isRecording: boolean;
}) => {
	const api = useStorybookApi();

	// Opening a saved story can wait on Storybook for a while; these tell it
	// the user has moved on: saved again, started recording again, or reset
	// the recording, which unmounts this button.
	const mounted = useRef(true);
	const latestSave = useRef(0);
	const recordingStarts = useRef(0);
	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
		};
	}, []);
	useEffect(() => {
		if (isRecording) {
			recordingStarts.current += 1;
		}
	}, [isRecording]);

	const [name, setName] = useState('');
	const [state, setState] = useState<
		'button' | 'input' | 'creating' | 'success' | 'error'
	>('button');

	const storyData = api.getCurrentStoryData();
	useEffect(() => {
		setName(storyData?.name);
		setState('button');
	}, [storyData?.name]);

	const saveStory = async () => {
		setState('creating');
		latestSave.current += 1;
		const save = latestSave.current;
		const recordingStartsAtSave = recordingStarts.current;

		const payload: SaveNewStoryRequestPayload = {
			code,
			// A test entry saves to its parent story.
			csfId: sourceStoryId(storyData),
			importPath: storyData.importPath,
			args: stringifyArgs(
				'args' in storyData
					? Object.entries(storyData.args || {}).reduce<Args>(
							(acc, [key, value]) => {
								if (!deepEqual(value, storyData.initialArgs?.[key])) {
									acc[key] = value;
								}
								return acc;
							},
							{},
						)
					: {},
			),
			name,
		};

		const channel = api.getChannel();
		if (!channel) {
			return;
		}

		// The story to open once the save is done.
		let saved: string | undefined;
		try {
			const { newStoryId, created } = await experimental_requestResponse<
				SaveNewStoryRequestPayload,
				SaveNewStoryResponsePayload
			>(
				// biome-ignore lint/suspicious/noExplicitAny: Should be fixed with new package version
				channel as any,
				EVENTS.SAVE_NEW_STORY_REQUEST,
				EVENTS.SAVE_NEW_STORY_RESPONSE,
				payload,
			);

			const { updatedInPlace, select } = afterSave(storyData, newStoryId);
			saved = select;
			if (updatedInPlace) {
				setState('success');

				setTimeout(() => {
					setState('button');
				}, 2000);
			} else {
				setState('button');

				api.addNotification({
					id: 'create-new-story-file-success',
					// Saving under another story's name updates that story.
					content: created
						? {
								headline: 'Story file created',
								subHeadline: `${name} was created`,
							}
						: { headline: 'Story updated', subHeadline: `${name} was updated` },
					duration: 8_000,
					icon: <CheckIcon />,
				});
			}
		} catch (ex) {
			console.error(ex);

			api.addNotification({
				id: 'create-new-story-file-error',
				content: {
					headline: 'Failed to save story',
					subHeadline: 'Please try again',
				},
				duration: 8_000,
				icon: <CheckIcon />,
			});

			setState('error');

			setTimeout(() => {
				setState('button');
			}, 2000);
		} finally {
			turnOffRecording();
		}

		if (saved === undefined) {
			return;
		}
		// The save is done whatever happens here: opening the story only waits
		// for Storybook to index it, unless the user has moved on meanwhile.
		const opened = await trySelectNewStory(
			api.selectStory,
			saved,
			() =>
				mounted.current &&
				latestSave.current === save &&
				recordingStarts.current === recordingStartsAtSave &&
				api.getCurrentStoryData()?.id === storyData.id,
		);
		if (opened === 'gave-up') {
			api.addNotification({
				id: 'open-saved-story',
				content: {
					headline: 'Story saved',
					subHeadline: `Open ${name} from the sidebar`,
				},
				duration: 8_000,
				icon: <CheckIcon />,
			});
		}
	};

	const isDevelopment =
		// biome-ignore lint/suspicious/noExplicitAny:
		(global as any as { CONFIG_TYPE: string }).CONFIG_TYPE === 'DEVELOPMENT';

	return (
		<SaveStoryView
			state={state}
			isDevelopment={isDevelopment}
			name={name}
			onNameChange={setName}
			onStartInput={() => setState('input')}
			onSave={saveStory}
		/>
	);
};

/**
 * How long the panel keeps trying to select a saved story. `selectStory`
 * throws until Storybook has indexed the story the save wrote, which takes
 * longer on a cold dev server or a busy machine; giving up early reported
 * "Failed to save story" for a save that worked.
 */
const SELECT_STORY_ATTEMPTS = 40;
const SELECT_STORY_RETRY_MS = 500;

/**
 * Selects `storyId` once Storybook has indexed it, and says how that went:
 * `selected`; `stopped` without selecting once `stillWanted` turned false,
 * e.g. the user opened another story while waiting, so a late retry doesn't
 * take them away from it; or `gave-up` when Storybook never had it.
 */
export async function trySelectNewStory(
	selectStory: (id: string) => Promise<void> | void,
	storyId: string,
	stillWanted: () => boolean = () => true,
): Promise<'selected' | 'stopped' | 'gave-up'> {
	for (let attempt = 1; attempt <= SELECT_STORY_ATTEMPTS; attempt++) {
		if (!stillWanted()) {
			return 'stopped';
		}
		try {
			await selectStory(storyId);
			return 'selected';
		} catch {
			if (attempt < SELECT_STORY_ATTEMPTS) {
				await new Promise((resolve) => setTimeout(resolve, SELECT_STORY_RETRY_MS));
			}
		}
	}
	return 'gave-up';
}
