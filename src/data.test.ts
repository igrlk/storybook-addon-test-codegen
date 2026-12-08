import { describe, expect, test } from 'vitest';
import { afterSave, sourceStoryId } from './data';

// Sidebar entries as the manager hands them out: a story's `parent` is its
// component, a test's `parent` is its story.
const storyEntry = {
	id: 'examples-factory-form--default',
	type: 'story',
	subtype: 'story',
	parent: 'examples-factory-form',
};
const testEntry = {
	id: 'examples-factory-form--default:shows-the-form',
	type: 'story',
	subtype: 'test',
	parent: 'examples-factory-form--default',
};

describe('sourceStoryId', () => {
	test('is the story itself for a story entry', () => {
		expect(sourceStoryId(storyEntry)).toBe('examples-factory-form--default');
	});

	test('is the parent story for a test entry', () => {
		expect(sourceStoryId(testEntry)).toBe('examples-factory-form--default');
	});
});

describe('afterSave', () => {
	test('stays on a story entry that was updated in place', () => {
		expect(afterSave(storyEntry, 'examples-factory-form--default')).toEqual({
			updatedInPlace: true,
			select: 'examples-factory-form--default',
		});
	});

	test('opens the new story saved from a story entry', () => {
		expect(afterSave(storyEntry, 'examples-factory-form--new-story')).toEqual({
			updatedInPlace: false,
			select: 'examples-factory-form--new-story',
		});
	});

	test('stays on a test entry whose parent story was updated in place', () => {
		expect(afterSave(testEntry, 'examples-factory-form--default')).toEqual({
			updatedInPlace: true,
			select: 'examples-factory-form--default:shows-the-form',
		});
	});

	test('opens the new story saved from a test entry', () => {
		expect(afterSave(testEntry, 'examples-factory-form--shows-the-form')).toEqual(
			{
				updatedInPlace: false,
				select: 'examples-factory-form--shows-the-form',
			},
		);
	});
});
