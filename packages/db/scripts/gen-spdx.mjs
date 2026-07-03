// Regenerates src/data/spdx-licenses.json from the canonical SPDX license list.
// Run with: node packages/db/scripts/gen-spdx.mjs
// Committed so the seed is fully offline/deterministic (no runtime dependency).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const SRC = 'https://raw.githubusercontent.com/spdx/license-list-data/main/json/licenses.json';
const out = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'src',
  'data',
  'spdx-licenses.json',
);

const res = await fetch(SRC);
if (!res.ok) throw new Error(`Failed to fetch SPDX list: ${res.status}`);
const data = await res.json();

const licenses = data.licenses
  .filter((l) => l.licenseId && l.name)
  .map((l) => ({ id: l.licenseId, name: l.name }))
  .sort((a, b) => a.id.localeCompare(b.id));

writeFileSync(
  out,
  JSON.stringify({ licenseListVersion: data.licenseListVersion, licenses }, null, 2) + '\n',
);
console.log(`Wrote ${licenses.length} licenses (SPDX ${data.licenseListVersion}) → ${out}`);
