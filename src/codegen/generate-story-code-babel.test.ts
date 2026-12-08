import { loadCsf } from 'storybook/internal/csf-tools';
import { expect, test } from 'vitest';
import { sourceStoryId } from '../data';
import { describeFor } from './csf-tools-generation';
import { generateStoryCode } from './generate-story-code';
import type { GeneratedCode } from './interactions-to-code';
import { loadStorySaver } from './story-saver';

const TEST_CASES = [
	[
		'New story and new imports',
		{
			story: `import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const Default: Story = {};`,
			code: {
				imports: [{ text: "import { userEvent, within } from 'storybook/test';" }],
				play: [
					{ text: 'play: async ({ canvasElement }) => {' },
					{ text: '\tconst canvas = within(canvasElement.ownerDocument.body);' },
					{ text: "\tawait userEvent.click(await canvas.findByRole('button'));" },
					{ text: '}' },
				],
			},
			result: `import { userEvent, within } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const Default: Story = {};

export const NewStory: Story = {
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement.ownerDocument.body);
        await userEvent.click(await canvas.findByRole('button'));
    }
};`,
			newStoryId: 'form--new-story',
		},
	],

	[
		'New story with spaces in name and some existing imports',
		{
			story: `import { userEvent } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const Default: Story = {};`,
			code: {
				imports: [{ text: "import { userEvent, within } from 'storybook/test';" }],
				play: [
					{ text: 'play: async ({ canvasElement }) => {' },
					{ text: '\tconst canvas = within(canvasElement.ownerDocument.body);' },
					{ text: "\tawait userEvent.click(await canvas.findByRole('button'));" },
					{ text: '}' },
				],
			},
			result: `import { userEvent, within } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const Default: Story = {};

export const NewStory: Story = {
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement.ownerDocument.body);
        await userEvent.click(await canvas.findByRole('button'));
    }
};`,
			newStoryId: 'form--new-story',
		},
	],

	[
		'New story and all existing imports',
		{
			story: `import { userEvent, within } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const Default: Story = {};`,
			code: {
				imports: [{ text: "import { userEvent, within } from 'storybook/test';" }],
				play: [
					{ text: 'play: async ({ canvasElement }) => {' },
					{ text: '\tconst canvas = within(canvasElement.ownerDocument.body);' },
					{ text: "\tawait userEvent.click(await canvas.findByRole('button'));" },
					{ text: '}' },
				],
			},
			result: `import { userEvent, within } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const Default: Story = {};

export const NewStory: Story = {
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement.ownerDocument.body);
        await userEvent.click(await canvas.findByRole('button'));
    }
};`,
			newStoryId: 'form--new-story',
		},
	],

	[
		'Existing story',
		{
			storyName: 'Default',
			story: `import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const Default: Story = {};`,
			code: {
				imports: [{ text: "import { userEvent, within } from 'storybook/test';" }],
				play: [
					{ text: 'play: async ({ canvasElement }) => {' },
					{ text: '\tconst canvas = within(canvasElement.ownerDocument.body);' },
					{ text: "\tawait userEvent.click(await canvas.findByRole('button'));" },
					{ text: '}' },
				],
			},
			result: `import { userEvent, within } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const Default: Story = {
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement.ownerDocument.body);
        await userEvent.click(await canvas.findByRole('button'));
    }
};`,
			newStoryId: 'form--default',
		},
	],

	[
		'Pure javascript',
		{
			storyName: '!@#$%^&*() New Story1 2!@#$%^&*()',
			story: `import { Component } from './Component';

export default {
    component: Component
};

export const Default = {};`,
			code: {
				imports: [{ text: "import { userEvent, within } from 'storybook/test';" }],
				play: [
					{ text: 'play: async ({ canvasElement }) => {' },
					{ text: '\tconst canvas = within(canvasElement.ownerDocument.body);' },
					{ text: "\tawait userEvent.click(await canvas.findByRole('button'));" },
					{ text: '}' },
				],
			},
			result: `import { userEvent, within } from 'storybook/test';
import { Component } from './Component';

export default {
    component: Component
};

export const Default = {};

export const NewStory12 = {
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement.ownerDocument.body);
        await userEvent.click(await canvas.findByRole('button'));
    }
};`,
			newStoryId: 'form--new-story-12',
		},
	],

	[
		'New story with args',
		{
			storyName: 'NewStory',
			args: JSON.stringify({
				hello: {
					world: {
						foo: 'bar',
						baz: [1, 2, { boo: 'bee' }],
					},
				},
			}),
			story: `import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const Default: Story = {};`,
			code: {
				imports: [{ text: "import { userEvent, within } from 'storybook/test';" }],
				play: [
					{ text: 'play: async ({ canvasElement }) => {' },
					{ text: '\tconst canvas = within(canvasElement.ownerDocument.body);' },
					{ text: "\tawait userEvent.click(await canvas.findByRole('button'));" },
					{ text: '}' },
				],
			},
			result: `import { userEvent, within } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const Default: Story = {};

export const NewStory: Story = {
    args: {
        hello: {
            "world": {
                "foo": "bar",

                "baz": [1, 2, {
                    "boo": "bee"
                }]
            }
        }
    },

    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement.ownerDocument.body);
        await userEvent.click(await canvas.findByRole('button'));
    }
};`,
			newStoryId: 'form--new-story',
		},
	],

	[
		'Existing story with args',
		{
			storyName: 'Default',
			args: JSON.stringify({
				hello: {
					world: {
						foo: 'bar',
						baz: [1, 2, { boo: 'bee' }],
					},
				},
			}),
			story: `import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const Default: Story = {
    args: {
        existing: "existing value",
		someFunction: () => 42
    }
};`,
			code: {
				imports: [{ text: "import { userEvent, within } from 'storybook/test';" }],
				play: [
					{ text: 'play: async ({ canvasElement }) => {' },
					{ text: '\tconst canvas = within(canvasElement.ownerDocument.body);' },
					{ text: "\tawait userEvent.click(await canvas.findByRole('button'));" },
					{ text: '}' },
				],
			},
			result: `import { userEvent, within } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const Default: Story = {
    args: {
        existing: "existing value",
        someFunction: () => 42,

        hello: {
            "world": {
                "foo": "bar",

                "baz": [1, 2, {
                    "boo": "bee"
                }]
            }
        }
    },

    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement.ownerDocument.body);
        await userEvent.click(await canvas.findByRole('button'));
    }
};`,
			newStoryId: 'form--default',
		},
	],
	[
		'New story without copying name',
		{
			storyName: 'NewStory',
			story: `import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const Default: Story = {
    name: "Default"
};`,
			code: {
				imports: [{ text: "import { userEvent, within } from 'storybook/test';" }],
				play: [
					{ text: 'play: async ({ canvasElement }) => {' },
					{ text: '\tconst canvas = within(canvasElement.ownerDocument.body);' },
					{ text: "\tawait userEvent.click(await canvas.findByRole('button'));" },
					{ text: '}' },
				],
			},
			result: `import { userEvent, within } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const Default: Story = {
    name: "Default"
};

export const NewStory: Story = {
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement.ownerDocument.body);
        await userEvent.click(await canvas.findByRole('button'));
    }
};`,
			newStoryId: 'form--new-story',
		},
	],
	[
		'Existing story with custom name',
		{
			storyName: 'My cool name',
			csfId: 'form--custom-name',
			story: `import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const CustomName: Story = {
    name: "My cool name"
};`,
			code: {
				imports: [{ text: "import { userEvent, within } from 'storybook/test';" }],
				play: [
					{ text: 'play: async ({ canvasElement }) => {' },
					{ text: '\tconst canvas = within(canvasElement.ownerDocument.body);' },
					{ text: "\tawait userEvent.click(await canvas.findByRole('button'));" },
					{ text: '}' },
				],
			},
			result: `import { userEvent, within } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Component } from './Component';

const meta: Meta<typeof Component> = {
    component: Component
};
export default meta;
type Story = StoryObj<typeof Component>;

export const CustomName: Story = {
    name: "My cool name",

    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement.ownerDocument.body);
        await userEvent.click(await canvas.findByRole('button'));
    }
};`,
			newStoryId: 'form--custom-name',
		},
	],
] satisfies [
	string,
	{
		storyName?: string;
		args?: string;
		story: string;
		code: GeneratedCode;
		result: string;
		newStoryId: string;
		csfId?: string;
	},
][];

describeFor('babel', 'generateStoryCode', () => {
	test.each(TEST_CASES)('%s', async (_, params) => {
		const { storyCode, newStoryId } = await generateStoryCode({
			saver: await loadStorySaver(),
			code: params.code,
			name: 'storyName' in params ? params.storyName : 'NewStory',
			args: 'args' in params ? params.args : '{}',
			csfId: 'csfId' in params ? params.csfId : 'form--default',
			csf: loadCsf(params.story, { makeTitle: () => 'story' }),
		});
		expect(storyCode).toBe(params.result);
		expect(newStoryId).toBe(params.newStoryId);
	});
});

describeFor('babel', 'generateStoryCode refuses', () => {
	test('a new story from a CSF2 story', async () => {
		await expect(
			generateStoryCode({
				saver: await loadStorySaver(),
				code: {
					imports: [],
					play: ['play: async () => {', '}'].map((text) => ({ text })),
				},
				name: 'NewStory',
				args: '{}',
				csfId: 'form--primary',
				csf: loadCsf(
					`export default { title: 'Button' };

const Template = (args) => null;
export const Primary = Template.bind({});`,
					{ makeTitle: () => 'story' },
				),
			}),
		).rejects.toThrow(
			'Creating a new story based on a CSF2 story is not supported',
		);
	});
});

// A CSF Factories story with a `.test()`. Its test is its own sidebar entry,
// `form--default:shows-the-form`, and a save from there goes to `Default`.
const FACTORY_STORY_WITH_TEST = `import preview from '../.storybook/preview';
import { expect } from 'storybook/test';
import { Form } from './Form';

const meta = preview.meta({ component: Form });

export const Default = meta.story({ args: { label: 'Go' } });

Default.test('shows the form', async ({ canvas }) => {
    await expect(canvas.getByRole('textbox')).toBeVisible();
});
`;

const TEST_ENTRY = {
	id: 'form--default:shows-the-form',
	type: 'story',
	subtype: 'test',
	parent: 'form--default',
};

const FROM_TEST_ENTRY_CASES = [
	[
		"Under the test's name, a copy of its parent story, with its args, without the test",
		{
			storyName: 'shows the form',
			result: `import preview from '../.storybook/preview';
import { expect, userEvent, within } from 'storybook/test';
import { Form } from './Form';

const meta = preview.meta({ component: Form });

export const Default = meta.story({ args: { label: 'Go' } });

Default.test('shows the form', async ({ canvas }) => {
    await expect(canvas.getByRole('textbox')).toBeVisible();
});

export const showsTheForm = meta.story({
    args: {
        label: "Go"
    },

    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement.ownerDocument.body);
        await userEvent.click(await canvas.findByRole('button'));
    }
});
`,
			newStoryId: 'form--shows-the-form',
		},
	],
	[
		"Under the parent story's name, the parent updated and its test kept",
		{
			storyName: 'Default',
			result: `import preview from '../.storybook/preview';
import { expect, userEvent, within } from 'storybook/test';
import { Form } from './Form';

const meta = preview.meta({ component: Form });

export const Default = meta.story({
    args: { label: 'Go' },

    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement.ownerDocument.body);
        await userEvent.click(await canvas.findByRole('button'));
    }
});

Default.test('shows the form', async ({ canvas }) => {
    await expect(canvas.getByRole('textbox')).toBeVisible();
});
`,
			newStoryId: 'form--default',
		},
	],
] satisfies [
	string,
	{ storyName: string; result: string; newStoryId: string },
][];

describeFor('babel', 'generateStoryCode from a test entry', () => {
	test.each(FROM_TEST_ENTRY_CASES)('%s', async (_, params) => {
		const { storyCode, newStoryId } = await generateStoryCode({
			saver: await loadStorySaver(),
			code: {
				imports: [{ text: "import { userEvent, within } from 'storybook/test';" }],
				play: [
					{ text: 'play: async ({ canvasElement }) => {' },
					{ text: '\tconst canvas = within(canvasElement.ownerDocument.body);' },
					{ text: "\tawait userEvent.click(await canvas.findByRole('button'));" },
					{ text: '}' },
				],
			},
			name: params.storyName,
			args: '{}',
			// The story a save from the test entry goes to; `SaveStory.test.tsx`
			// checks the panel sends this.
			csfId: sourceStoryId(TEST_ENTRY),
			csf: loadCsf(FACTORY_STORY_WITH_TEST, { makeTitle: () => 'story' }),
		});
		expect(storyCode).toBe(params.result);
		expect(newStoryId).toBe(params.newStoryId);
	});
});

const FACTORY_META = `import preview from '../.storybook/preview';
import { Form } from './Form';

const meta = preview.meta({ component: Form });
`;

const FACTORY_CASES = [
	[
		'New story from a story without a config',
		{
			storyName: 'NewStory',
			csfId: 'form--default',
			story: `${FACTORY_META}
export const Default = meta.story();
`,
			result: `import { userEvent, within } from 'storybook/test';
${FACTORY_META}
export const Default = meta.story();

export const NewStory = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body);
    await userEvent.click(await canvas.findByRole('button'));
  }
});
`,
			newStoryId: 'form--new-story',
		},
	],
	[
		'Existing story without a config',
		{
			storyName: 'Default',
			csfId: 'form--default',
			story: `${FACTORY_META}
export const Default = meta.story();
`,
			result: `import { userEvent, within } from 'storybook/test';
${FACTORY_META}
export const Default = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body);
    await userEvent.click(await canvas.findByRole('button'));
  }
});
`,
			newStoryId: 'form--default',
		},
	],
	[
		'New story from a story that extends another',
		{
			storyName: 'NewStory',
			csfId: 'form--disabled',
			story: `${FACTORY_META}
export const Default = meta.story({ args: { label: 'Go' } });

export const Disabled = Default.extend({ args: { disabled: true } });
`,
			result: `import { userEvent, within } from 'storybook/test';
${FACTORY_META}
export const Default = meta.story({ args: { label: 'Go' } });

export const Disabled = Default.extend({ args: { disabled: true } });

export const NewStory = Default.extend({
  args: {
    disabled: true
  },

  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body);
    await userEvent.click(await canvas.findByRole('button'));
  }
});
`,
			newStoryId: 'form--new-story',
		},
	],
	[
		'New story from a story that extends another without a config',
		{
			storyName: 'NewStory',
			csfId: 'form--again',
			story: `${FACTORY_META}
export const Default = meta.story({ args: { label: 'Go' } });

export const Again = Default.extend();
`,
			result: `import { userEvent, within } from 'storybook/test';
${FACTORY_META}
export const Default = meta.story({ args: { label: 'Go' } });

export const Again = Default.extend();

export const NewStory = Default.extend({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body);
    await userEvent.click(await canvas.findByRole('button'));
  }
});
`,
			newStoryId: 'form--new-story',
		},
	],
	[
		'Existing story that extends another without a config',
		{
			storyName: 'Again',
			csfId: 'form--again',
			story: `${FACTORY_META}
export const Default = meta.story({ args: { label: 'Go' } });

export const Again = Default.extend();
`,
			result: `import { userEvent, within } from 'storybook/test';
${FACTORY_META}
export const Default = meta.story({ args: { label: 'Go' } });

export const Again = Default.extend({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body);
    await userEvent.click(await canvas.findByRole('button'));
  }
});
`,
			newStoryId: 'form--again',
		},
	],
	[
		'New story from a story that extends one the file does not export',
		{
			storyName: 'NewStory',
			csfId: 'form--disabled',
			story: `${FACTORY_META}
const Base = meta.story({ args: { label: 'Go' } });

export const Disabled = Base.extend({ args: { disabled: true } });
`,
			result: `import { userEvent, within } from 'storybook/test';
${FACTORY_META}
const Base = meta.story({ args: { label: 'Go' } });

export const Disabled = Base.extend({ args: { disabled: true } });

export const NewStory = Base.extend({
  args: {
    disabled: true
  },

  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body);
    await userEvent.click(await canvas.findByRole('button'));
  }
});
`,
			newStoryId: 'form--new-story',
		},
	],
	[
		'Existing story that extends one the file does not export, without a config',
		{
			storyName: 'Disabled',
			csfId: 'form--disabled',
			story: `${FACTORY_META}
const Base = meta.story();

export const Disabled = Base.extend();
`,
			result: `import { userEvent, within } from 'storybook/test';
${FACTORY_META}
const Base = meta.story();

export const Disabled = Base.extend({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body);
    await userEvent.click(await canvas.findByRole('button'));
  }
});
`,
			newStoryId: 'form--disabled',
		},
	],
	[
		'New story from a story whose config has a type assertion and quoted keys',
		{
			storyName: 'NewStory',
			csfId: 'form--default',
			story: `${FACTORY_META}
export const Default = meta.story({ 'name': 'First', args: { label: 'Go' } } as Story);
`,
			result: `import { userEvent, within } from 'storybook/test';
${FACTORY_META}
export const Default = meta.story({ 'name': 'First', args: { label: 'Go' } } as Story);

export const NewStory = meta.story({
  args: {
    label: "Go"
  },

  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body);
    await userEvent.click(await canvas.findByRole('button'));
  }
} as Story);
`,
			newStoryId: 'form--new-story',
		},
	],
	[
		'Existing story without a config, with a type assertion',
		{
			storyName: 'Default',
			csfId: 'form--default',
			story: `${FACTORY_META}
export const Default = meta.story() as Story;
`,
			result: `import { userEvent, within } from 'storybook/test';
${FACTORY_META}
export const Default = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body);
    await userEvent.click(await canvas.findByRole('button'));
  }
}) as Story;
`,
			newStoryId: 'form--default',
		},
	],
	[
		'New story keeps its args and the name nested in its config',
		{
			storyName: 'NewStory',
			csfId: 'form--default',
			story: `${FACTORY_META}
export const Default = meta.story({
    args: { label: 'Go' },
    argTypes: { label: { name: 'Label', control: 'text' } },
});
`,
			result: `import { userEvent, within } from 'storybook/test';
${FACTORY_META}
export const Default = meta.story({
    args: { label: 'Go' },
    argTypes: { label: { name: 'Label', control: 'text' } },
});

export const NewStory = meta.story({
    args: {
        label: "Go"
    },

    argTypes: {
        label: {
            name: "Label",
            control: "text"
        }
    },

    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement.ownerDocument.body);
        await userEvent.click(await canvas.findByRole('button'));
    }
});
`,
			newStoryId: 'form--new-story',
		},
	],
] satisfies [
	string,
	{
		storyName: string;
		csfId: string;
		story: string;
		result: string;
		newStoryId: string;
	},
][];

const RECORDED_CODE: GeneratedCode = {
	imports: [{ text: "import { userEvent, within } from 'storybook/test';" }],
	play: [
		{ text: 'play: async ({ canvasElement }) => {' },
		{ text: '\tconst canvas = within(canvasElement.ownerDocument.body);' },
		{ text: "\tawait userEvent.click(await canvas.findByRole('button'));" },
		{ text: '}' },
	],
};

describeFor('babel', 'generateStoryCode on CSF Factories stories', () => {
	test.each(FACTORY_CASES)('%s', async (_, params) => {
		const { storyCode, newStoryId } = await generateStoryCode({
			saver: await loadStorySaver(),
			code: RECORDED_CODE,
			name: params.storyName,
			args: '{}',
			csfId: params.csfId,
			csf: loadCsf(params.story, { makeTitle: () => 'story' }),
		});
		expect(storyCode).toBe(params.result);
		expect(newStoryId).toBe(params.newStoryId);
	});

	test('refuses a new story named like a binding the file already has', async () => {
		await expect(
			generateStoryCode({
				saver: await loadStorySaver(),
				code: RECORDED_CODE,
				name: 'Form',
				args: '{}',
				csfId: 'form--default',
				csf: loadCsf(
					`${FACTORY_META}
export const Default = meta.story();
`,
					{ makeTitle: () => 'story' },
				),
			}),
		).rejects.toThrow('the file already declares Form');
	});

	test('creates a new story named like a built-in global', async () => {
		const { storyCode, newStoryId } = await generateStoryCode({
			saver: await loadStorySaver(),
			code: RECORDED_CODE,
			name: 'Error',
			args: '{}',
			csfId: 'form--default',
			csf: loadCsf(
				`${FACTORY_META}
export const Default = meta.story();
`,
				{ makeTitle: () => 'story' },
			),
		});
		expect(newStoryId).toBe('form--error');
		expect(storyCode).toContain('export const Error = meta.story({');
	});

	// Its config is a variable, which the edits cannot reach: refuse rather
	// than report a save that wrote nothing.
	test.each(['Default', 'NewStory'])(
		'refuses %s from a story whose config is not an object literal',
		async (name) => {
			await expect(
				generateStoryCode({
					saver: await loadStorySaver(),
					code: RECORDED_CODE,
					name,
					args: '{}',
					csfId: 'form--default',
					csf: loadCsf(
						`${FACTORY_META}
const config = { args: { label: 'Go' } };

export const Default = meta.story(config);
`,
						{ makeTitle: () => 'story' },
					),
				}),
			).rejects.toThrow('its config is not an object literal');
		},
	);
});

describeFor('babel', 'generateStoryCode on CSF3 stories', () => {
	test('a new story keeps its args and the name nested in the story', async () => {
		const { storyCode, newStoryId } = await generateStoryCode({
			saver: await loadStorySaver(),
			code: RECORDED_CODE,
			name: 'NewStory',
			args: '{}',
			csfId: 'form--default',
			csf: loadCsf(
				`import { Form } from './Form';

export default { component: Form };

export const Default = {
    name: 'The default',
    args: { label: 'Go' },
    argTypes: { label: { name: 'Label' } },
};`,
				{ makeTitle: () => 'story' },
			),
		});
		expect(storyCode).toBe(`import { userEvent, within } from 'storybook/test';
import { Form } from './Form';

export default { component: Form };

export const Default = {
    name: 'The default',
    args: { label: 'Go' },
    argTypes: { label: { name: 'Label' } },
};

export const NewStory = {
    args: {
        label: "Go"
    },

    argTypes: {
        label: {
            name: "Label"
        }
    },

    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement.ownerDocument.body);
        await userEvent.click(await canvas.findByRole('button'));
    }
};`);
		expect(newStoryId).toBe('form--new-story');
	});
});
