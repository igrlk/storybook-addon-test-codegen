// biome-ignore lint/correctness/noUnusedImports: Must be here for react@19 and non-react projects support
import React from 'react';
import { addons, types } from 'storybook/manager-api';

import { AddonPanel, Badge, Spaced } from 'storybook/internal/components';
import type { ResponseData } from 'storybook/internal/core-events';
import { InteractionRecorder } from './InteractionRecorder';
import { ADDON_ID, EVENTS, PANEL_ID } from './constants';
import type { SaveNewStoryResponsePayload } from './data';
import { useInteractions, useIsRecording } from './state';

function Title() {
	const [interactions] = useInteractions();
	const [isRecording] = useIsRecording();

	return (
		<div>
			<Spaced col={1}>
				<span style={{ display: 'inline-block', verticalAlign: 'middle' }}>
					Interaction Recorder
				</span>
				{isRecording && (
					<Badge status="neutral">{JSON.parse(interactions).length}</Badge>
				)}
			</Spaced>
		</div>
	);
}

addons.register(ADDON_ID, (api) => {
	const channel = api.getChannel();

	channel?.on(
		EVENTS.SAVE_NEW_STORY_RESPONSE,
		(data: ResponseData<SaveNewStoryResponsePayload>) => {
			if (!data.success) {
				return;
			}
			const story = api.getCurrentStoryData();

			if (story.type !== 'story') {
				return;
			}

			// `SaveStoryButton` selects the saved story: the new one, or the entry
			// the user is on after an in-place update, which for a test is not the
			// story the server saved.
			api.resetStoryArgs(story);
		},
	);

	addons.add(PANEL_ID, {
		type: types.PANEL,
		title: Title,
		match: ({ viewMode }) => viewMode === 'story',
		render: ({ active }) => (
			<AddonPanel active={active ?? false}>
				<InteractionRecorder />
			</AddonPanel>
		),
	});
});
