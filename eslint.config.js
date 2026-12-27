import prettier from 'eslint-config-prettier';
import path from 'node:path';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	// Non-app sources: skill packs, scratch experiments, frozen planning pack.
	// Mirrors .prettierignore so `bun run lint` only gates application code.
	{
		ignores: [
			'.claude/**',
			'.opencode/**',
			'.superpowers/**',
			'.taste-skill/**',
			'docs/superpowers/**',
			'scratch/**',
			'scripts/**',
			'worker-configuration.d.ts',
			'ZATIARAS_WEB_V1_SOURCE_OF_TRUTH_2026-09-15/**'
		]
	},
	js.configs.recommended,
	ts.configs.recommended,
	svelte.configs.recommended,
	prettier,
	svelte.configs.prettier,
	{
		languageOptions: { globals: { ...globals.browser, ...globals.node } },
		rules: {
			// typescript-eslint strongly recommend that you do not use the no-undef lint rule on TypeScript projects.
			// see: https://typescript-eslint.io/troubleshooting/faqs/eslint/#i-get-errors-from-the-no-undef-rule-about-global-variables-not-being-defined-even-though-there-are-no-typescript-errors
			'no-undef': 'off'
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: ['.svelte'],
				parser: ts.parser
			}
		}
	},
	{
		rules: {
			// All {@html} usages are locally-generated JSON-LD structured data
			// (Organization / JuiceBar / Product / BreadcrumbList). No user input
			// ever reaches {@html}, so the XSS vector this rule guards is absent.
			'svelte/no-at-html-tags': 'off',
			// Absolute in-app hrefs/goto() with no `base` path configured.
			// resolve() would add noise without benefit; revisit if a base path
			// is ever introduced (see svelte.config / kit.paths).
			'svelte/no-navigation-without-resolve': 'off',
			// `{' '}` word-spacing inside inline text markup.
			'svelte/no-useless-mustaches': 'off',
			'svelte/button-has-type': 'error',
			'svelte/require-each-key': 'error'
		}
	}
);
