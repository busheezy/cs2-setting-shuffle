import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';
import ts from 'typescript-eslint';
import svelteConfig from './svelte.config.js';

export default ts.config(
	{ ignores: ['.svelte-kit/', 'build/', 'output/'] },
	js.configs.recommended,
	...ts.configs.strictTypeChecked.map((config) => ({
		...config,
		files: ['**/*.ts', '**/*.svelte']
	})),
	...svelte.configs.recommended,
	{ languageOptions: { globals: { ...globals.browser, ...globals.node } } },
	{
		files: ['**/*.ts', '**/*.svelte'],
		languageOptions: { parserOptions: { projectService: true } }
	},
	{
		files: ['**/*.svelte'],
		languageOptions: {
			parserOptions: { parser: ts.parser, extraFileExtensions: ['.svelte'], svelteConfig }
		}
	},
	{
		files: ['src/**/*.{ts,svelte}'],
		rules: { complexity: ['error', 10], 'max-depth': ['error', 3] }
	},
	prettier,
	...svelte.configs.prettier,
	{ rules: { curly: ['error', 'all'], 'no-ternary': 'error' } }
);
