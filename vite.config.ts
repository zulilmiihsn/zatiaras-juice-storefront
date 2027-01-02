import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
	environments: {
		client: {
			build: {
				rolldownOptions: {
					output: {
						// Bundle the root layout's static imports together so tiny preloads don't queue ahead of LCP images.
						codeSplitting: {
							groups: [{ name: 'layout', test: /[/\\]src[/\\]routes[/\\]\+layout\.svelte$/ }]
						}
					}
				}
			}
		}
	},
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			csp: {
				mode: 'auto',
				directives: {
					'script-src': ['self']
				}
			}
		})
	],
	test: {
		expect: { requireAssertions: true },
		coverage: {
			provider: 'v8',
			reporter: ['text', 'json-summary'],
			exclude: [
				'.svelte-kit/**',
				'**/*.{test,spec}.{js,ts}',
				'**/*.d.ts',
				'src/lib/server/d1-fixture.ts'
			],
			thresholds: {
				statements: 70,
				branches: 70,
				functions: 75,
				lines: 72
			}
		},
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}', 'worker/**/*.test.ts'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
