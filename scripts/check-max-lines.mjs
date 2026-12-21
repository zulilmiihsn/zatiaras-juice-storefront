import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const MAX_LINES = 300;
const ROOTS = ['src', 'worker'];
const EXTS = new Set(['.ts', '.js', '.svelte', '.css']);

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
for (const root of ROOTS) {
	for (const file of walk(root)) {
		const lines = readFileSync(file, 'utf8').split(/\r?\n/).length;
		if (lines > MAX_LINES) violations.push({ file, lines });
	}
}

violations.sort((a, b) => b.lines - a.lines);
if (violations.length) {
	console.error(`Max ${MAX_LINES} lines exceeded in ${violations.length} file(s):`);
	for (const v of violations) console.error(`  ${String(v.lines).padStart(4)}  ${v.file}`);
	process.exit(1);
}
console.log(`All source files <= ${MAX_LINES} lines.`);
