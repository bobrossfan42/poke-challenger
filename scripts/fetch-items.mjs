/**
 * fetch-items.mjs — build-time asset pipeline (Phase 4.3).
 *
 * Downloads recovery-item icons from the PokeAPI/sprites repository
 * (sprites/items/, the same icons PokéAPI itself serves) into public/items/.
 *
 * Output layout (served at /items/… by Vite):
 *   public/items/{slug}.png   e.g. public/items/potion.png
 *
 * The slug → source-file mapping lives with the item definitions in
 * src/engine/items.js (`spriteFile`), so adding an item to the catalog
 * automatically extends the pipeline.
 *
 * Existing files are skipped, so re-runs are cheap. The app resolves icons
 * via src/data/items.js (local-first, remote fallback) — same pattern as
 * scripts/fetch-trainers.mjs.
 *
 * Usage: npm run data:items
 */

import { mkdir, writeFile, access } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = resolve(ROOT, 'public/items');
const BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items';

async function download(url, dest) {
  try {
    await access(dest);
    return 'skip';
  } catch {
    // not present — download
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 100) throw new Error(`Suspiciously small file from ${url}`);
  await writeFile(dest, buf);
  return 'ok';
}

async function main() {
  // Import the catalog so the pipeline and the engine never drift apart.
  const { ITEM_CATALOG } = await import('../src/engine/items.js');

  await mkdir(OUT_DIR, { recursive: true });

  let ok = 0;
  let skipped = 0;
  for (const item of Object.values(ITEM_CATALOG)) {
    if (!item.spriteFile) {
      console.warn(`  ${item.slug}: no spriteFile declared — skipping`);
      continue;
    }
    const result = await download(
      `${BASE}/${item.spriteFile}`,
      resolve(OUT_DIR, `${item.slug}.png`),
    );
    result === 'ok' ? ok++ : skipped++;
    console.log(`  ${item.slug}: ${result} (${item.spriteFile})`);
  }
  console.log(`Done. downloaded: ${ok}, already present: ${skipped}`);
}

// Only run when executed directly (tests import nothing from here).
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}