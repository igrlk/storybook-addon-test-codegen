import type { Meta, StoryObj } from '@storybook/react-vite';
// biome-ignore lint/correctness/noUnusedImports: Must be here for react@19 and non-react projects support
import React from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { CodeBlock } from './CodeBlock';
import {
	contentFrame,
	simpleCode,
	themeModes,
	warningCode,
} from './story-helpers';

const meta: Meta<typeof CodeBlock> = {
	title: 'Addon UI/Code Block',
	component: CodeBlock,
	decorators: [contentFrame({ width: 480, padding: 48 })],
	parameters: {
		layout: 'centered',
		uiVerify: { modes: themeModes },
	},
};
export default meta;

type Story = StoryObj<typeof CodeBlock>;

export const Imports: Story = {
	args: { name: 'Imports', codeLines: simpleCode.imports },
};

export const PlayFunction: Story = {
	args: { name: 'Play Function', codeLines: simpleCode.play, isSticky: true },
};

/** Every quality warning the addon flags, shown inline against the code. */
export const WithWarnings: Story = {
	args: { name: 'Play Function', codeLines: warningCode.play, isSticky: true },
};

// Storybook's tooltips open on hover only once the pointer has moved, and
// hover() enters the element before it moves, so these move over the canvas first.

/** Hovering the copy button names it. */
export const CopyTooltip: Story = {
	args: { name: 'Imports', codeLines: simpleCode.imports },
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await userEvent.hover(canvasElement);
		await userEvent.hover(await canvas.findByRole('button', { name: 'Copy' }));

		const body = within(canvasElement.ownerDocument.body);
		await waitFor(() =>
			expect(body.getByRole('tooltip')).toHaveTextContent('Copy'),
		);
	},
};

/** Hovering a warning opens its explanation. */
export const WarningTooltip: Story = {
	args: { name: 'Play Function', codeLines: warningCode.play, isSticky: true },
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await userEvent.hover(canvasElement);
		await userEvent.hover(
			await canvas.findByRole('button', { name: 'Role without name' }),
		);

		const body = within(canvasElement.ownerDocument.body);
		await waitFor(() =>
			expect(body.getByRole('tooltip')).toHaveTextContent(
				'getByRole without name can match any button',
			),
		);
	},
};
