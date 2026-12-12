// Keep the original outside static/. Publish a silent, all-keyframe scroll asset.
// Usage: node scripts/encode-fruit-story.mjs <source.mp4> <ffmpeg executable>
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';

const [source, ffmpeg = 'ffmpeg'] = process.argv.slice(2);
assert.ok(source, 'Supply the original strawberry video.');
const output = 'static/videos/fruit-story';
mkdirSync(output, { recursive: true });
const run = (args) =>
	execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
		stdio: 'inherit'
	});
run([
	'-i',
	source,
	'-map',
	'0:v:0',
	'-an',
	'-c:v',
	'libx264',
	'-preset',
	'slow',
	'-crf',
	'20',
	'-g',
	'1',
	'-bf',
	'0',
	'-pix_fmt',
	'yuv420p',
	'-movflags',
	'+faststart',
	`${output}/strawberry.mp4`
]);
assert.ok(
	statSync(`${output}/strawberry.mp4`).size < 25 * 1024 ** 2,
	'Cloudflare asset limit exceeded.'
);
run(['-ss', '0', '-i', source, '-frames:v', '1', '-q:v', '2', `${output}/poster.jpg`]);
console.log(
	`Published ${output}; ${(statSync(`${output}/strawberry.mp4`).size / 1024 ** 2).toFixed(1)} MiB`
);
