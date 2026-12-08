// The save steps on the Babel csf-tools of Storybook 10 (and of 11
// prereleases without storybookjs/storybook#36613), which hand out Babel
// nodes and print with recast. #36613 removes `storybook/internal/babel`;
// `save-story-estree.ts` does the same there. This file can go when the
// addon drops Storybook 10.
//
// Copied from storybook package, except for: "updatePlayInCsfFile" and
// "updateImportsInCsfFile"; "updateArgsInCsfFile", rewritten to set the
// changed args as top-level keys of the story's args, as the ESTree saver
// does; and "duplicateStoryWithNewName", which also copies CSF Factories
// stories ("factoryStoryCall", "ensureFactoryConfig") and keeps the story's
// args, removing only its top-level name, where Storybook's copy removes both
// at any depth

import { parser, types as t, traverse } from 'storybook/internal/babel';
import { type CsfFile, printCsf } from 'storybook/internal/csf-tools';
import type { StorySaver } from './story-saver';

class SaveStoryError extends Error {}

// biome-ignore lint/suspicious/noExplicitAny:
export function valueToAST<T>(literal: T): any {
	if (literal === null) {
		return t.nullLiteral();
	}
	switch (typeof literal) {
		case 'function':
			return parser.parse(literal.toString(), {
				allowReturnOutsideFunction: true,
				allowSuperOutsideMethod: true,
				// @ts-expect-error (it's the contents of the function, it's an expression, trust me)
			}).program.body[0]?.expression;

		case 'number':
			return t.numericLiteral(literal);
		case 'string':
			return t.stringLiteral(literal);
		case 'boolean':
			return t.booleanLiteral(literal);
		case 'undefined':
			return t.identifier('undefined');
		default:
			if (Array.isArray(literal)) {
				return t.arrayExpression(literal.map(valueToAST));
			}
			return t.objectExpression(
				Object.keys(literal)
					.filter((k) => {
						// @ts-expect-error (it's a completely unknown object)
						const value = literal[k];
						return typeof value !== 'undefined';
					})
					.map((k) => {
						// @ts-expect-error (it's a completely unknown object)
						const value = literal[k];
						return t.objectProperty(t.stringLiteral(k), valueToAST(value));
					}),
			);
	}
}

/** The name of an object property's key, `label` or `'label'`, if static. */
const keyName = (property: t.Node) =>
	t.isObjectProperty(property) && !property.computed
		? t.isIdentifier(property.key)
			? property.key.name
			: t.isStringLiteral(property.key)
				? property.key.value
				: undefined
		: undefined;

/** A key for `name`: `label`, or `'aria-label'` when it is no identifier. */
const keyNode = (name: string) =>
	t.isValidIdentifier(name) ? t.identifier(name) : t.stringLiteral(name);

/**
 * Sets the args the controls panel changed on a story, each as a top-level
 * key of the story's `args` (matched written plain or quoted, through a type
 * assertion), as the ESTree saver does. A story whose `args` is a variable gets
 * `args: { ...variable }`; one without `args` that spreads another story gets
 * `args: { ...Other.args }` after the spread, so the changed args win.
 */
export const updateArgsInCsfFile = async (
	node: t.Node,
	// biome-ignore lint/suspicious/noExplicitAny:
	input: Record<string, any>,
) => {
	// detect CSF2 and throw
	if (t.isArrowFunctionExpression(node) || t.isCallExpression(node)) {
		throw new SaveStoryError('Updating a CSF2 story is not supported');
	}

	const changed = Object.entries(input);
	if (changed.length === 0) {
		return;
	}

	// The story's config: the node itself, or the first object in it.
	let config = t.isObjectExpression(node) ? node : undefined;
	if (!config) {
		traverse(node, {
			ObjectExpression(path) {
				config ??= path.node;
				path.stop();
			},
			noScope: true,
		});
	}
	if (!config) {
		return;
	}

	const argsProperty = config.properties.find(
		(property): property is t.ObjectProperty => keyName(property) === 'args',
	);
	let args: t.ObjectExpression;
	if (argsProperty) {
		const value = unwrap(argsProperty.value);
		if (t.isObjectExpression(value)) {
			args = value;
		} else {
			args = t.objectExpression([
				t.spreadElement(argsProperty.value as t.Expression),
			]);
			argsProperty.value = args;
			argsProperty.shorthand = false;
		}
	} else {
		const spreads = config.properties.filter(
			(property): property is t.SpreadElement =>
				t.isSpreadElement(property) &&
				(t.isIdentifier(property.argument) ||
					t.isMemberExpression(property.argument)),
		);
		args = t.objectExpression(
			spreads.map((spread) =>
				t.spreadElement(
					t.memberExpression(t.cloneNode(spread.argument), t.identifier('args')),
				),
			),
		);
		const property = t.objectProperty(t.identifier('args'), args);
		if (spreads.length > 0) {
			config.properties.push(property);
		} else {
			config.properties.unshift(property);
		}
	}

	for (const [name, value] of changed) {
		const existing = args.properties.find(
			(property): property is t.ObjectProperty => keyName(property) === name,
		);
		if (existing) {
			existing.value = valueToAST(value);
			// `{ label }` would print as `{ "Go" }`.
			existing.shorthand = false;
		} else {
			args.properties.push(t.objectProperty(keyNode(name), valueToAST(value)));
		}
	}
};

/**
 * A parsed CsfFile of the Babel csf-tools: they keep the file's AST in `_ast`
 * and hand out Babel nodes, where the Storybook 11 types say ESTree.
 */
type In = Omit<ReturnType<CsfFile['parse']>, '_storyExports'> & {
	_ast: t.File;
	_storyExports: Record<string, t.VariableDeclarator | t.FunctionDeclaration>;
	/** Set when the meta is a CSF Factories `preview.meta(...)`. */
	_metaIsFactory?: boolean;
	/** The variable the factory meta is assigned to, e.g. `meta`. */
	_metaVariableName?: string;
};

/** `node` without the type assertions and parentheses around it. */
const unwrap = (node: t.Node | null | undefined) => {
	let inner = node;
	while (
		t.isTSAsExpression(inner) ||
		t.isTSSatisfiesExpression(inner) ||
		t.isTSNonNullExpression(inner) ||
		t.isTypeCastExpression(inner) ||
		t.isParenthesizedExpression(inner)
	) {
		inner = inner.expression;
	}
	return inner;
};

/**
 * The call that makes `init` a CSF Factories story: `meta.story(...)` on the
 * file's meta, or `Story.extend(...)` on another story. Any other call
 * (`Template.bind({})`) is a CSF2 story.
 */
const factoryStoryCall = (csfFile: In, init: t.Node | null | undefined) => {
	const call = unwrap(init);
	if (
		!csfFile._metaIsFactory ||
		!t.isCallExpression(call) ||
		!t.isMemberExpression(call.callee) ||
		!t.isIdentifier(call.callee.object) ||
		!t.isIdentifier(call.callee.property)
	) {
		return undefined;
	}
	const { object, property } = call.callee;
	return (property.name === 'story' &&
		object.name === csfFile._metaVariableName) ||
		property.name === 'extend'
		? call
		: undefined;
};

/**
 * The edits find a story's first object expression, which for a CSF
 * Factories story is its config, `meta.story({ ... })`. Gives a story without
 * a config an empty one, so the edits have somewhere to go, and refuses a
 * config that is not an object literal, which they cannot edit.
 */
const ensureFactoryConfig = (csfFile: In, exportName: string, node: t.Node) => {
	const call = t.isVariableDeclarator(node)
		? factoryStoryCall(csfFile, node.init)
		: undefined;
	if (!call) {
		return;
	}
	const config = unwrap(call.arguments[0]);
	if (!config) {
		call.arguments.push(t.objectExpression([]));
	} else if (!t.isObjectExpression(config)) {
		throw new SaveStoryError(
			`Cannot edit the story ${exportName}: its config is not an object literal`,
		);
	}
};

export const duplicateStoryWithNewName = (
	csfFile: In,
	originalStoryName: string,
	newStoryName: string,
) => {
	const node = csfFile._storyExports[originalStoryName];
	const cloned = t.cloneNode(node) as t.VariableDeclarator;

	if (!cloned) {
		throw new SaveStoryError('cannot clone Node');
	}

	let found = false;
	traverse(cloned, {
		Identifier(path) {
			if (found) {
				return;
			}

			if (path.node.name === originalStoryName) {
				found = true;
				path.node.name = newStoryName;
			}
		},

		noScope: true,
	});

	// detect CSF2 and throw
	const init = unwrap(cloned.init);
	const factoryCall = factoryStoryCall(csfFile, init);
	if (
		t.isArrowFunctionExpression(init) ||
		(t.isCallExpression(init) && !factoryCall)
	) {
		throw new SaveStoryError(
			'Creating a new story based on a CSF2 story is not supported',
		);
	}

	// Remove the story's own name, as the ESTree saver does: only the config's
	// top-level one, not e.g. an `argTypes` entry's `name`. The copy keeps the
	// story's args; the args the controls panel changed are set on top.
	const config = factoryCall ? unwrap(factoryCall.arguments[0]) : init;
	if (t.isObjectExpression(config)) {
		config.properties = config.properties.filter(
			(property) =>
				!(
					t.isObjectProperty(property) &&
					!property.computed &&
					(t.isIdentifier(property.key)
						? property.key.name
						: t.isStringLiteral(property.key)
							? property.key.value
							: '') === 'name'
				),
		);
	}

	traverse(csfFile._ast, {
		Program(path) {
			// `export const Form` next to `import { Form }` would not parse.
			if (path.scope.hasOwnBinding(newStoryName)) {
				throw new SaveStoryError(
					`Cannot create the story ${newStoryName}: the file already declares ${newStoryName}`,
				);
			}
			path.pushContainer(
				'body',
				t.exportNamedDeclaration(t.variableDeclaration('const', [cloned])),
			);
		},
	});

	return cloned;
};

// biome-ignore lint/suspicious/noExplicitAny:
export const parseArgs = (args: string): Record<string, any> =>
	JSON.parse(args, (_, value) => {
		if (value === '__sb_empty_function_arg__') {
			return () => {};
		}
		return value;
	});

// Removes extra newlines between story properties. See https://github.com/benjamn/recast/issues/242
// Only updates the part of the code for the story with the given name.
export const removeExtraNewlines = (code: string, name: string) => {
	const anything = '([\\s\\S])'; // Multiline match for any character.
	const newline = '(\\r\\n|\\r|\\n)'; // Either newlines or carriage returns may be used in the file.
	const closing = `${newline}};${newline}`; // Marks the end of the story definition.
	const regex = new RegExp(
		// Looks for an export by the given name, considers the first closing brace on its own line
		// to be the end of the story definition.
		`^(?<before>${anything}*)(?<story>export const ${name} =${anything}+?${closing})(?<after>${anything}*)$`,
	);
	const { before, story, after } = code.match(regex)?.groups || {};
	return story
		? before +
				story.replaceAll(
					/(\r\n|\r|\n)(\r\n|\r|\n)([ \t]*[a-z0-9_]+): /gi,
					'$2$3:',
				) +
				after
		: code;
};

/** `play` holds the body's lines, as `generateStoryCode` prepares them. */
export const updatePlayInCsfFile = async (node: t.Node, play: string[]) => {
	let found = false;

	// detect CSF2 and throw
	if (t.isArrowFunctionExpression(node) || t.isCallExpression(node)) {
		throw new SaveStoryError('Updating a CSF2 story is not supported');
	}

	traverse(node, {
		ObjectExpression(path) {
			if (found) {
				return;
			}

			found = true;
			const properties = path.get('properties');
			const playProperty = properties.find((property) => {
				if (property.isObjectProperty()) {
					const key = property.get('key');
					return key.isIdentifier() && key.node.name === 'play';
				}
				return false;
			});

			const playExpression = t.arrowFunctionExpression(
				[t.identifier('async ({ canvasElement })')],
				t.blockStatement(
					play.map((line) => t.expressionStatement(t.identifier(line))),
				),
			);

			if (playProperty) {
				if (playProperty.isObjectProperty()) {
					playProperty.get('value').replaceWith(playExpression);
				}
			} else {
				path.pushContainer(
					'properties',
					t.objectProperty(t.identifier('play'), playExpression),
				);
			}
		},

		noScope: true,
	});
};

export const updateImportsInCsfFile = async (
	node: t.Node,
	imports: string[],
) => {
	let found = false;

	// detect CSF2 and throw an error
	if (t.isArrowFunctionExpression(node) || t.isCallExpression(node)) {
		throw new SaveStoryError('Updating a CSF2 story is not supported');
	}

	traverse(node, {
		Program(path) {
			if (found) {
				return;
			}

			found = true;

			// Storybook's own Babel parser. This used to require `@babel/parser`,
			// a dev dependency the build had to bundle into the preset.
			const packagesToImport = imports.map((importString) => {
				const importStatement = parser.parse(importString, {
					sourceType: 'module',
				});

				return {
					importNode: importStatement.program.body[0] as t.ImportDeclaration,
					importString,
				};
			});

			const importNodesBySource = new Map<string, t.ImportDeclaration>();
			for (const { node } of path.get('body')) {
				if (t.isImportDeclaration(node)) {
					importNodesBySource.set(node.source.value, node);
				}
			}

			for (const { importNode, importString } of packagesToImport) {
				const source = importNode.source.value;
				const existingImport = importNodesBySource.get(source);

				if (existingImport) {
					const specifiers = importNode.specifiers;
					const existingSpecifiers = existingImport.specifiers;

					const existingSpecifierNames = new Set(
						existingSpecifiers.map((s) => s.local.name),
					);

					for (const specifier of specifiers) {
						if (!existingSpecifierNames.has(specifier.local.name)) {
							existingSpecifiers.push(specifier);
						}
					}
				} else {
					if (t.isFile(node)) {
						node.program.body.unshift(
							t.expressionStatement(
								t.identifier(
									importString.endsWith(';') ? importString.slice(0, -1) : importString,
								),
							),
						);
					}
				}
			}
		},

		noScope: true,
	});
};

export const babelStorySaver: StorySaver = {
	edit(parsed) {
		const csf = parsed as In;
		// The copies a save made, which `csf._storyExports` does not list.
		const copies = new Map<string, t.VariableDeclarator>();
		const storyNode = (exportName: string): t.Node => {
			const node = copies.get(exportName) ?? csf._storyExports[exportName];
			ensureFactoryConfig(csf, exportName, node);
			return node;
		};

		return {
			duplicateStory(originalExportName, newExportName) {
				copies.set(
					newExportName,
					duplicateStoryWithNewName(csf, originalExportName, newExportName),
				);
			},
			setArgs: (exportName, args) =>
				updateArgsInCsfFile(storyNode(exportName), args ? parseArgs(args) : {}),
			setPlay: (exportName, play) =>
				updatePlayInCsfFile(storyNode(exportName), play),
			addImports: (imports) => updateImportsInCsfFile(csf._ast, imports),
			print: (newStoryName) =>
				removeExtraNewlines(printCsf(parsed).code, newStoryName),
		};
	},
};
