import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const MAX_LINES = 300;
const ROOTS = [
	['src', MAX_LINES],
	['worker', MAX_LINES],
	['scripts', 500]
];
const EXTS = new Set(['.ts', '.js', '.svelte', '.css', '.mjs']);

function walk(dir, out = []) {
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		const st = statSync(full);
		if (st.isDirectory()) walk(full, out);
		else if (EXTS.has(extname(entry))) out.push(full);
	}
	return out;
}

const violations = [];
for (const [root, limit] of ROOTS) {
	for (const file of walk(root)) {
		const lines = readFileSync(file, 'utf8').split(/\r?\n/).length;
		if (lines > limit) violations.push({ file, lines, limit });
	}
}

violations.sort((a, b) => b.lines - a.lines);
if (violations.length) {
	console.error(`Line limit exceeded in ${violations.length} file(s):`);
	for (const v of violations)
		console.error(`  ${String(v.lines).padStart(4)}  ${v.file} (limit ${v.limit})`);
	process.exit(1);
}
console.log(`All application files <= ${MAX_LINES} lines and scripts <= 500 lines.`);
