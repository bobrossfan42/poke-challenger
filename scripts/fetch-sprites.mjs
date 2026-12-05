/**
 * fetch-sprites.mjs — build-time asset pipeline (Phase 2).
 *
 * Downloads Gen V Black/White animated front and back sprites for the
 * original 151 from the PokeAPI/sprites repository into public/sprites/bw/.
 *
 * Output layout (served at /sprites/bw/… by Vite):
 *   public/sprites/bw/front/{id}.gif
 *   public/sprites/bw/back/{id}.gif
 *
 * Existing files are skipped, so re-runs are cheap. The app falls back to
 * the remote repository if a local sprite is missing (see src/data/sprites.js).
 *
 * Usage: node scripts/fetch-sprites.mjs [--front-only]
 */

import { mkdir, writeFile, access } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = resolve(ROOT, 'public/sprites/bw');
const BASE =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated';
const ROSTER_SIZE = 151;
const CONCURRENCY = 8;

const frontOnly = process.argv.includes('--front-only');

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
  await mkdir(resolve(OUT_DIR, 'front'), { recursive: true });
  if (!frontOnly) await mkdir(resolve(OUT_DIR, 'back'), { recursive: true });

  let ok = 0;
  let skipped = 0;
  let next = 1;

  async function worker() {
    while (next <= ROSTER_SIZE) {
      const id = next++;
      const jobs = [
        download(`${BASE}/${id}.gif`, resolve(OUT_DIR, 'front', `${id}.gif`)),
      ];
      if (!frontOnly) {
        jobs.push(download(`${BASE}/back/${id}.gif`, resolve(OUT_DIR, 'back', `${id}.gif`)));
      }
      for (const r of await Promise.all(jobs)) r === 'ok' ? ok++ : skipped++;
      if (id % 30 === 0) console.log(`  … ${id}/${ROSTER_SIZE}`);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log(`Done. downloaded: ${ok}, already present: ${skipped}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});