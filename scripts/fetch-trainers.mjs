/**
 * fetch-trainers.mjs — build-time asset pipeline (Phase 4).
 *
 * Downloads trainer battle portraits from the pret/pokefirered decompilation
 * (authentic FireRed/LeafGreen assets, graphics/trainers/front_pics/) into
 * public/trainers/frlg/.
 *
 * The PNGs are self-contained (indexed color with embedded palette), so the
 * browser renders them directly — no conversion step needed.
 *
 * Output layout (served at /trainers/frlg/… by Vite):
 *   public/trainers/frlg/{classKey}.png
 *
 * Existing files are skipped, so re-runs are cheap. The app resolves class
 * keys via src/data/trainerSprites.js (local-first, remote fallback).
 *
 * Usage: node scripts/fetch-trainers.mjs
 */

import { mkdir, writeFile, access } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = resolve(ROOT, 'public/trainers/frlg');
const BASE =
  'https://raw.githubusercontent.com/pret/pokefirered/master/graphics/trainers/front_pics';

/**
 * Trainer classes used by the shipped gym configs, mapped to their FRLG
 * source file. Keys match the `sprite` fields in src/data/gyms/*.json.
 * Add new entries here when a future gym needs a new class.
 */
export const TRAINER_CLASSES = {
  youngster: 'youngster_front_pic.png',
  lass: 'lass_front_pic.png',
  picnicker: 'picnicker_front_pic.png',
  schoolkid: 'school_kid_m_front_pic.png',
  cooltrainerf: 'cool_trainer_f_front_pic.png',
  brock: 'leader_brock_front_pic.png',
};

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
  await mkdir(OUT_DIR, { recursive: true });

  let ok = 0;
  let skipped = 0;
  for (const [classKey, file] of Object.entries(TRAINER_CLASSES)) {
    const result = await download(`${BASE}/${file}`, resolve(OUT_DIR, `${classKey}.png`));
    result === 'ok' ? ok++ : skipped++;
    console.log(`  ${classKey}: ${result} (${file})`);
  }
  console.log(`Done. downloaded: ${ok}, already present: ${skipped}`);
}

// Only run when executed directly (tests import TRAINER_CLASSES).
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}