import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { EVENTS } from './constants';

// What the addon's manager entry does when the server answers a save. The
// manager API and the panel are replaced by fakes.
const { register, api, channel } = vi.hoisted(() => {
	const handlers = new Map<string, (data: unknown) => void>();
	return {
		register: vi.fn(),
		api: {
			getCurrentStoryData: vi.fn(),
			resetStoryArgs: vi.fn(),
			selectStory: vi.fn(),
			getChannel: () => ({
				on: (event: string, handler: (data: unknown) => void) =>
					handlers.set(event, handler),
			}),
		},
		channel: {
			emit: (event: string, data: unknown) => handlers.get(event)?.(data),
		},
	};
});

vi.mock('storybook/manager-api', () => ({
	addons: { register, add: vi.fn() },
	types: { PANEL: 'panel' },
}));
vi.mock('storybook/internal/components', () => ({}));
vi.mock('./InteractionRecorder', () => ({}));
vi.mock('./state', () => ({}));

const testEntry = {
	id: 'examples-factory-form--default:shows-the-form',
	type: 'story',
	subtype: 'test',
	parent: 'examples-factory-form--default',
};

beforeAll(async () => {
	await import('./manager');
	const [, init] = register.mock.calls[0];
	init(api);
});

beforeEach(() => {
	vi.clearAllMocks();
	api.getCurrentStoryData.mockReturnValue(testEntry);
});

describe('the save response', () => {
	test('resets the args of the selected entry', () => {
		channel.emit(EVENTS.SAVE_NEW_STORY_RESPONSE, {
			success: true,
			payload: { newStoryId: 'examples-factory-form--default' },
		});
		expect(api.resetStoryArgs).toHaveBeenCalledWith(testEntry);
	});

	// `SaveStoryButton` decides what to select; selecting the server's story
	// here would move a test entry to its parent after an in-place update.
	test('leaves selecting a story to the panel', () => {
		channel.emit(EVENTS.SAVE_NEW_STORY_RESPONSE, {
			success: true,
			payload: { newStoryId: 'examples-factory-form--default' },
		});
		expect(api.selectStory).not.toHaveBeenCalled();
	});
});
