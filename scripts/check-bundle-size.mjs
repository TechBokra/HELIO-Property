#!/usr/bin/env node
/**
 * First-load budget: what a visitor downloads before the first screen (the entry script,
 * every chunk index.html preloads, and the CSS), measured gzip-compressed from dist/.
 * Fails (exit 1) when a budget is exceeded, or when a chunk that must stay on demand
 * (PDF export, charts, the auth client) is pulled into the first load.
 *
 * Run after `vite build`:  npm run check:size
 */
import { readFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const BUDGET_KB = { js: 175, css: 25 };
const MUST_STAY_LAZY = ['pdf-export', 'charts', 'neonAuthClient'];

const dist = 'dist';
const htmlPath = join(dist, 'index.html');
if (!existsSync(htmlPath)) {
    console.error('dist/index.html not found: run `vite build` first.');
    process.exit(1);
}
const html = readFileSync(htmlPath, 'utf8');
const assets = (pattern) => [...html.matchAll(pattern)].map((m) => m[1]).filter((p) => p.startsWith('/assets/'));
const js = [...new Set([...assets(/<script[^>]+src="([^"]+)"/g), ...assets(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g)])];
const css = [...new Set(assets(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g))];

const gz = (p) => gzipSync(readFileSync(join(dist, p))).length / 1024;
const rows = [...js.map((p) => ['js', p, gz(p)]), ...css.map((p) => ['css', p, gz(p)])];
const total = (kind) => rows.filter((r) => r[0] === kind).reduce((s, r) => s + r[2], 0);

console.log('First load (gzip):');
for (const [kind, p, kb] of rows) console.log(`  ${kind.padEnd(3)} ${kb.toFixed(1).padStart(6)} KB  ${p}`);

const failures = [];
for (const kind of ['js', 'css']) {
    const kb = total(kind);
    const line = `${kind.toUpperCase()} ${kb.toFixed(1)} KB / budget ${BUDGET_KB[kind]} KB`;
    console.log(`  ${line}`);
    if (kb > BUDGET_KB[kind]) failures.push(`${line} — over budget`);
}
for (const name of MUST_STAY_LAZY) {
    if (js.some((p) => p.includes(`/${name}-`))) failures.push(`${name} is in the first load; it must stay lazy`);
}

if (failures.length) {
    console.error('\nFirst-load check failed:\n  - ' + failures.join('\n  - '));
    process.exit(1);
}
console.log('First-load check passed.');
