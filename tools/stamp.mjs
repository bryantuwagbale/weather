// Run before each push: node tools/stamp.mjs
// Writes the list of files and a version into sw.js, so that phones pick up the change.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname, SKIP = /^(\.|tools|splash|README|CLAUDE|LICENSE|sw\.js|vendor)|LICENSE/;   // the map library is cached when the radar opens
const walk = dir => readdirSync(dir).flatMap(name => { const path = join(dir, name), rel = relative(root, path); return SKIP.test(rel) ? [] : statSync(path).isDirectory() ? walk(path) : [rel]; });
const files = walk(root).sort(), hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(join(root, f)));
const version = hash.digest('hex').slice(0, 10), sw = join(root, 'sw.js');
writeFileSync(sw, readFileSync(sw, 'utf8').replace(/const VERSION = .*/, `const VERSION = '${version}', FILES = ${JSON.stringify(['./', ...files])};`));
console.log(version, files.length, 'files');
