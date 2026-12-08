import type { GeneratedCode } from './codegen/interactions-to-code';

export type SaveNewStoryRequestPayload = {
	code: GeneratedCode;
	csfId: string;
	importPath: string;
	args: string;
	name: string;
};

export type SaveNewStoryResponsePayload = {
	newStoryId: string;
	/** Whether the save made a new story, rather than updating one. */
	created: boolean;
};

/** The parts of a sidebar entry (`api.getCurrentStoryData()`) a save reads. */
type SaveEntry = {
	id: string;
	type: string;
	subtype?: string;
	parent?: string;
};

/**
 * The story a save copies or updates. A test entry (a CSF Factories
 * `story.test()`, `subtype: 'test'`) saves as if its parent story were
 * selected. A story entry's own `parent` is its component, so `parent` is
 * only read for tests.
 */
export const sourceStoryId = (entry: SaveEntry) =>
	entry.type === 'story' && entry.subtype === 'test' && entry.parent
		? entry.parent
		: entry.id;

/**
 * What the panel does with the server's answer: whether the save updated
 * the source story in place, and which entry to select afterwards. After an
 * in-place update the panel stays on the entry the user is on.
 */
export const afterSave = (entry: SaveEntry, newStoryId: string) =>
	newStoryId === sourceStoryId(entry)
		? { updatedInPlace: true, select: entry.id }
		: { updatedInPlace: false, select: newStoryId };
