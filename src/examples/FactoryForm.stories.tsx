import { expect } from 'storybook/test';
import preview from '../../.storybook/preview';
import { Form } from './Form';

// A CSF Factories story with a test, for the save tests in `e2e/dev-server`,
// which record on these entries, save, and restore this file afterwards.
const meta = preview.meta({
	title: 'Examples/Factory Form',
	component: Form,
	// Example/demo story — not part of the addon UI, so keep it out of visual capture.
	parameters: { uiVerify: { disableSnapshot: true } },
});

// `fixture` tells a copy of this story apart from a copy of `Other`.
export const Default = meta.story({ parameters: { fixture: 'default' } });

Default.test('shows the form', async ({ canvas }) => {
	await expect(canvas.getAllByRole('textbox')[0]).toBeVisible();
});

export const Other = meta.story({});
