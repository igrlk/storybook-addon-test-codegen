// `storybook/internal/babel` exists on Storybook 10 only; Storybook 11
// (storybookjs/storybook#36613) removed it. `save-story-babel.ts` imports it
// and is loaded on Storybook 10 only (see `loadStorySaver`), but it is
// type-checked against the Storybook 11 dev dependency, so the module is
// declared here with the types of the Babel 7 packages Storybook 10 bundles.
// The Babel packages are dev dependencies for these types only and are not
// bundled. This file goes with `save-story-babel.ts`.
declare module 'storybook/internal/babel' {
	export * as types from '@babel/types';
	export * as parser from '@babel/parser';
	export { default as traverse } from '@babel/traverse';
}
