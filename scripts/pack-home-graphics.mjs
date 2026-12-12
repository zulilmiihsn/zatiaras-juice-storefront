import { readFile, writeFile } from 'node:fs/promises';
import { gunzipSync, gzipSync } from 'node:zlib';

for (const name of ['cup.glb', 'studio.hdr']) {
	const source = new URL(`../static/home/${name}`, import.meta.url);
	const output = new URL(`${source.href}.gz`);
	const original = await readFile(source);
	if (process.argv.includes('--check')) {
		const packed = await readFile(output);
		if (!gunzipSync(packed).equals(original)) {
			throw new Error(
				`Packed ${name} differs from source. Run: node scripts/pack-home-graphics.mjs`
			);
		}
		console.log(`${name} is byte-identical (${original.length} → ${packed.length} bytes).`);
	} else {
		await writeFile(output, gzipSync(original, { level: 9 }));
	}
}
