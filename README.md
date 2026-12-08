# Storybook Addon Test Codegen

[![NPM version](https://img.shields.io/npm/v/storybook-addon-test-codegen)](https://www.npmjs.com/package/storybook-addon-test-codegen)
[![NPM downloads](https://img.shields.io/npm/dt/storybook-addon-test-codegen)](https://www.npmjs.com/package/storybook-addon-test-codegen)
[![NPM downloads](https://img.shields.io/npm/dw/storybook-addon-test-codegen)](https://www.npmjs.com/package/storybook-addon-test-codegen)
[![GitHub license](https://img.shields.io/github/license/igrlk/storybook-addon-test-codegen)](https://github.com/igrlk/storybook-addon-test-codegen/blob/main/LICENSE)

Interact with your Storybook and get test code generated for
you. To see this live, check out the [demo](https://main--01a08f2e-809f-7f94-8377-0f4b7e79edb0.storybook.uiverify.ai).

![Alt Text](/assets/addon.gif)

## Visual testing with UI Verify

Shipping UI with AI agents? [UI Verify](https://uiverify.ai/?utm_source=github&utm_medium=readme&utm_campaign=storybook-addon-test-codegen), a new project by
the author of this addon, catches visual bugs before they reach production. It
screenshots your Storybook on every pull request, shows exactly what changed, and
lets your agent see and fix it over MCP.

This addon uses it too: every PR is checked against light and dark baselines of
the Interaction Recorder, save-to-story UI, and selector warnings.

[Browse our visual test builds](https://uiverify.ai/dashboard/teams/storybook-addon-test-codegen/projects/storybook-addon-test-codegen?utm_source=github&utm_medium=readme&utm_campaign=storybook-addon-test-codegen)
· [See our CI setup](.github/workflows/uiverify.yml)
· [Add visual testing to your Storybook](https://uiverify.ai/docs/quickstart-storybook?utm_source=github&utm_medium=readme&utm_campaign=storybook-addon-test-codegen)

<a href="https://uiverify.ai/?utm_source=github&utm_medium=readme&utm_campaign=storybook-addon-test-codegen">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="/assets/uiverify-dark.png" />
    <img src="/assets/uiverify-light.png" width="200" alt="UI Verify" />
  </picture>
</a>

## Installation

First, install the package using Storybook's commands:

```sh
npx storybook add storybook-addon-test-codegen
```

### Storybook version compatibility

This addon supports Storybook **10.1+** and **11**.

For older versions of Storybook, use npm directly to install the following addon versions:

| Storybook Version | Addon Version |
|-------------------|---------------|
| 10.0.*            | 3.0.4         |
| 9.*               | 2.0.1         |
| 8.3.*             | 1.3.4         |
| 8.2.*             | 1.0.3         |

## Manual installation

The `npx storybook add` command should automatically do everything that is necessary to set up this addon. If for any reason you need to do the steps manually, here's what you have to do.

Install the addon:
```sh
npm install --save-dev storybook-addon-test-codegen
```

Once installed, register it as an addon in `.storybook/main.ts`.

```js
// .storybook/main.ts

// Replace your-framework with the framework you are using (e.g., react-webpack5, vue3-vite)
import type {StorybookConfig} from '@storybook/your-framework';

const config: StorybookConfig = {
  // ...rest of config
  addons: [
    'storybook-addon-test-codegen', // 👈 register the addon here
  ],
};

export default config;
```

## Usage

Enable recording in the Interaction Recorder tab in the Storybook UI. Interact with your components as you normally
would, and the addon will generate test code for you. Click "Add assertion" to add assertions like
`expect().toBeVisible()` to the generated code.

Click on "Save to story" to save the generated code to the story file. Done 🎉

Alternatively, copy both imports and the generated code to your test file like so:

```jsx
// MyComponent.stories.tsx

// 👇 Add the generated imports here
import {userEvent, waitFor, within, expect} from "storybook/test";

export const MyComponent = {
  // ...rest of the story

  // 👇 Add the generated test code here
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement.ownerDocument.body);
    await userEvent.click(await canvas.findByRole('textbox', {name: 'Name'}));
    await userEvent.type(await canvas.findByRole('textbox', {name: 'Name'}), 'John Doe');
}
}
```

### Usage with CSF Next

If you're using CSF Next syntax with `definePreview` and `defineMain`, you'll need to register the addon in two places. **This is done automatically by the Storybook add command**. If you need to do it manually, change the following files:

1. The `.storybook/main.ts` file:
```tsx
// Replace your-framework with the framework you are using (e.g., react-webpack5, vue3-vite)
import {defineMain} from '@storybook/your-framework/node';
export default defineMain({
	// ...
	addons: ['storybook-addon-test-codegen'],
});
```

2. The `.storybook/preview.ts` file:
```tsx
import addonCodegen from 'storybook-addon-test-codegen';
// Replace your-framework with the framework you are using (e.g., react-webpack5, vue3-vite)
import {definePreview} from '@storybook/your-framework';

export default definePreview({
	// ...
	addons: [addonCodegen()],
});
```

#### Recording on a test

Tests added with `story.test()` (which Storybook turns on with `features: { experimentalTestSyntax: true }` in `.storybook/main.ts`) show up in the sidebar under their story, and you can record on them too. "Save to story" from a test saves to its parent story. By default, it saves a new story named after the test, copied from the parent (if a story with that name already exists, that story is updated instead). Type the parent's name to update the parent instead: its `play`, and its `args` if you changed any controls. Its tests run that `play` with those `args` before their own body. The addon never writes or changes `.test()` calls. A recording made on a test starts after the test body has run with the test's own settings, such as its `args`. The saved `play` includes neither.

### Warnings

The addon helps you write better tests by showing warnings when it detects potential improvements in your selectors. It
highlights cases where:

- Roles are used without names (which can make tests fragile)
- Query selectors are used (which can break when HTML structure changes)
- Test IDs are used (which don't reflect how users interact with your app)

For each warning, you'll get suggestions on how to improve your selectors to make tests more reliable and maintainable.

![Warnings in action](/assets/warnings.png)

## API

### Custom test-id selector

To set a custom data-test attribute to use for generating `findByTestId` queries, add the following to your
`preview.ts`:

```ts
import {configure} from 'storybook/test';

configure({
  testIdAttribute: 'my-custom-attribute',
});
```

## Contributing

Any contributions are welcome. Feel free to open an issue or a pull request.

### Development Workflow

When developing this addon locally, there are two different workflows you can use:

#### Recommended: Separate watch and serve (saving to file works)

Run these two commands in separate terminals:

```sh
pnpm start        # Watch addon files and rebuild on changes
pnpm storybook    # Run Storybook (not in watch mode)
```

**Note:** With this setup, the "Save to story" feature works correctly. However, when you make changes to the addon itself, you'll need to manually restart `pnpm storybook` to pick up the new addon files.

#### Alternative: Full watch mode (saving to file doesn't work)

```sh
pnpm start:storybook  # Runs both addon and Storybook in watch mode
```

This command runs both the addon build (tsup) and Storybook in watch mode, so changes to the addon are automatically picked up by Storybook without manual restarts. However, the "Save to story" feature has historically not worked with this setup and we haven't been able to resolve this issue yet.

### Tests

```sh
pnpm test          # Unit tests (Vitest)
pnpm pr:check      # Everything CI runs: lint, unit tests, builds, and both e2e suites
```

There are two Playwright e2e suites. `pnpm pr:check:e2e` serves a static Storybook build on port 6006 and runs `e2e/`. `pnpm test:e2e:dev` runs `e2e/dev-server/`: it starts a Storybook dev server on a free port and drives "Save to story" end to end, from recording to the file the server writes. It saves into `src/examples/FactoryForm.stories.tsx` and restores the file after each test. Both need the addon and its CSS built first (`pnpm build && pnpm tailwind`), and the static suite also needs `pnpm build-storybook`.
