/**
 * fetch-gen3-moves.mjs — build-time data pipeline (Phase 2).
 *
 * Builds the historical Generation III move dataset used by the battle engine.
 *
 * Sources (battle-mechanics authority, cached under scripts/cache/):
 * - Pokémon Showdown base move table  (data/moves.ts, master branch)
 * - Pokémon Showdown Gen 3 mod        (data/mods/gen3/moves.ts, master branch)
 *   The Gen 3 mod is an OVERRIDE layer on the base table, so both are merged
 *   with Gen 3 values winning.
 * - PokéAPI learnsets for the Gen I–III roster (species #1–#386) to determine
 *   Gen III membership: a move is in the Gen III dataset if any Gen I–III
 *   Pokémon can learn it in a Ruby/Sapphire/Emerald/FireRed/LeafGreen version
 *   group, or if the Gen 3 mod defines Gen III behavior for it.
 *   NOTE: the national move index is NOT chronological (e.g. Water Spout holds
 *   an early number despite being a Gen IV move), so move numbers are recorded
 *   for reference only and never used for membership.
 *
 * Gen III physical/special classification is BY TYPE (spec §4.2):
 *   Physical: Normal, Fighting, Flying, Poison, Ground, Rock, Bug, Ghost, Steel
 *   Special:  Fire, Water, Grass, Electric, Psychic, Ice, Dragon, Dark
 * The modern per-move `category` field in the source data is deliberately NOT
 * used.
 *
 * NOTE: secondary effects are captured as a summary here. Phase 3 curates and
 * validates the full effect table for moves that become selectable — nothing
 * unvalidated is silently approximated (spec §4.2).
 *
 * Usage: node scripts/fetch-gen3-moves.mjs
 */

import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_FILE = resolve(ROOT, 'src/data/gen3/gen3-moves.json');
const CACHE_DIR = resolve(ROOT, 'scripts/cache');

const PS_BASE = 'https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/moves.ts';
const PS_GEN3 =
  'https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/mods/gen3/moves.ts';

const POKEMON_API = 'https://pokeapi.co/api/v2';
const GEN3_SPECIES_MAX = 386; // original roster + Gen III additions (through Celebi deformations)
const GEN3_VERSION_RE = /^(ruby|sapphire|emerald|firered|leafgreen)/;

/** Moves retyped by later generations; Gen III type wins (spec: no Fairy). */
const GEN3_TYPE_OVERRIDES = {
  charm: 'Normal',
  moonlight: 'Normal',
  sweetkiss: 'Normal',
};

/**
 * Verified Generation III numeric corrections.
 *
 * The PS base table (data/moves.ts) holds CURRENT-generation values, and the
 * Gen 3 mod only overrides what it needs to — so moves whose power/accuracy
 * changed after Gen III silently leak modern numbers into this dataset.
 * The entries below were verified against the Gen III learnset tables on
 * Bulbapedia and the Serebii Generation III AttackDex:
 *   - Tackle:      35 power / 95 accuracy in Gen III (modern: 40 / 100)
 *   - Bubble:      20 power in Gen III (modern: 40); Speed-lower 10% kept
 *   - Vine Whip:   35 power in Gen III (modern: 45); PP 10 kept (gen3 mod)
 *   - Thunder:     120 power in Gen III (modern: 110)
 *   - Flamethrower: 95 power in Gen III (modern: 90)
 *   - Ice Beam:    95 power in Gen III (modern: 90)
 *   - Surf:        95 power in Gen III (modern: 90)
 *   - Lick:        20 power in Gen III (modern: 30)
 * The five Gen VI/IV rebalance entries above were cross-verified against the
 * pret/pokeruby decomp `battle_moves.c` table, the Serebii Generation III
 * AttackDex, and PokémonDatabase's per-generation change notes.
 */
const GEN3_VALUE_OVERRIDES = {
  tackle: { basePower: 35, accuracy: 95 },
  bubble: { basePower: 20 },
  vinewhip: { basePower: 35 },
  thunder: { basePower: 120 },
  flamethrower: { basePower: 95 },
  icebeam: { basePower: 95 },
  surf: { basePower: 95 },
  lick: { basePower: 20 },
};

/** Gen III physical/special split (spec §4.2). */
export const GEN3_PHYSICAL_TYPES = new Set([
  'Normal', 'Fighting', 'Flying', 'Poison', 'Ground', 'Rock', 'Bug', 'Ghost', 'Steel',
]);

const MOVE_KEY_RE = /^\t"?([a-z0-9]+)"?: \{$/;

/** Normalize move identifiers across sources (PS slugs vs PokéAPI hyphenated names). */
function normalizeSlug(s) {
  return String(s).replace(/[-\s']/g, '').toLowerCase();
}

/** Extract top-level move blocks from a PS data file (line-based). */
function parseMoveBlocks(source) {
  const lines = source.split('\n');
  const blocks = new Map();
  let currentKey = null;
  let currentLines = [];

  for (const line of lines) {
    const m = line.match(MOVE_KEY_RE);
    if (m && currentKey === null) {
      currentKey = m[1];
      currentLines = [line];
      continue;
    }
    if (currentKey !== null) {
      currentLines.push(line);
      if (/^\t\},?$/.test(line)) {
        blocks.set(currentKey, currentLines.join('\n'));
        currentKey = null;
        currentLines = [];
      }
    }
  }
  return blocks;
}

function extractScalar(block, field) {
  const m = block.match(
    new RegExp(`\\b${field}:\\s*(?:"([^"]+)"|'([^']+)'|([\\w ?'-]+))`),
  );
  if (!m) return undefined;
  return m[1] ?? m[2] ?? m[3];
}

function extractNumber(block, field) {
  const m = block.match(new RegExp(`\\b${field}:\\s*(-?[\\d.]+)`));
  return m ? Number(m[1]) : undefined;
}

function extractAccuracy(block) {
  const m = block.match(/\baccuracy:\s*(true|false|-?[\d.]+)/);
  if (!m) return undefined;
  return m[1] === 'true' ? 'always' : m[1] === 'false' ? 'never' : Number(m[1]);
}

function extractFlagKeys(block) {
  const m = block.match(/\bflags:\s*\{([^}]*)\}/);
  if (!m) return [];
  return [...m[1].matchAll(/(\w+):\s*1/g)].map((x) => x[1]).sort();
}

/** Find a balanced brace region starting at `start` (index of '{'). */
function braceRegion(text, start) {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}') {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/** Summarize a move's `secondary` effect block (chance/status/boosts). */
function extractSecondary(block) {
  const keyIdx = block.search(/\bsecondary:\s*\{/);
  if (keyIdx === -1) return null;
  const region = braceRegion(block, block.indexOf('{', keyIdx));
  if (!region) return null;

  const summary = {};
  const chance = region.match(/\bchance:\s*(\d+)/);
  if (chance) summary.chance = Number(chance[1]);
  const status = region.match(/\bstatus:\s*(?:'(\w+)'|"(\w+)")/);
  if (status) summary.status = status[1] ?? status[2];
  const boosts = region.match(/\bboosts:\s*\{([^}]*)\}/);
  if (boosts) {
    summary.boosts = Object.fromEntries(
      [...boosts[1].matchAll(/(\w+):\s*(-?\d+)/g)].map((b) => [b[1], Number(b[2])]),
    );
  }
  // Complex/behavioral secondary effects (functions, nested conditions) are
  // flagged so Phase 3 knows they need hand-curated implementation notes.
  if (/\b(effect|onHit|statusEffect|volatileStatus)\b/.test(region)) summary.complex = true;
  return summary;
}

function summarize(block) {
  const basePowerRaw = extractScalar(block, 'basePower');
  const damageRaw = extractScalar(block, 'damage');

  // Special damage rules (e.g. Seismic Toss damage:'level', Dragon Rage damage:40)
  // take precedence over the placeholder basePower: 0 in the source data.
  let basePower;
  let fixedDamage = false;
  if (basePowerRaw !== undefined) {
    basePower = /^\d+$/.test(basePowerRaw) ? Number(basePowerRaw) : basePowerRaw;
  }
  if (damageRaw !== undefined) {
    if (damageRaw === 'level') {
      basePower = 'level';
    } else if (/^\d+$/.test(damageRaw)) {
      basePower = Number(damageRaw);
      fixedDamage = true;
    }
  }

  return {
    num: extractNumber(block, 'num'),
    name: extractScalar(block, 'name'),
    type: extractScalar(block, 'type'),
    basePower,
    fixedDamage: fixedDamage || undefined,
    accuracy: extractAccuracy(block),
    pp: extractNumber(block, 'pp'),
    priority: extractNumber(block, 'priority') ?? 0,
    multihit: extractScalar(block, 'multihit'),
    flags: extractFlagKeys(block),
    secondary: extractSecondary(block),
    // Recorded for audit only — Gen III derives category from type.
    modernCategory: extractScalar(block, 'category'),
  };
}

function gen3Category(type) {
  if (!type) return undefined;
  const t = type[0].toUpperCase() + type.slice(1).toLowerCase();
  if (GEN3_PHYSICAL_TYPES.has(t)) return 'Physical';
  return 'Special';
}

async function loadSource(cachedPath, url) {
  try {
    return await readFile(cachedPath, 'utf8');
  } catch {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const text = await res.text();
    await mkdir(dirname(cachedPath), { recursive: true });
    await writeFile(cachedPath, text, 'utf8');
    return text;
  }
}

/**
 * Collect moves learnable by any Gen I–III Pokémon in Gen III version groups
 * (PokéAPI). Cached to scripts/cache/gen3-learnable-moves.json.
 */
async function collectGen3LearnableMoves() {
  const cacheFile = resolve(CACHE_DIR, 'gen3-learnable-moves.json');
  try {
    return new Set(JSON.parse(await readFile(cacheFile, 'utf8')));
  } catch {
    // fall through to fetch
  }

  const learnable = new Set();
  let next = 1;

  async function worker() {
    while (next <= GEN3_SPECIES_MAX) {
      const id = next++;
      const res = await fetch(`${POKEMON_API}/pokemon/${id}`);
      if (!res.ok) throw new Error(`HTTP ${res.status} for pokemon/${id}`);
      const data = await res.json();
      for (const move of data.moves ?? []) {
        for (const detail of move.version_group_details ?? []) {
          if (GEN3_VERSION_RE.test(detail.version_group?.name ?? '')) {
            learnable.add(normalizeSlug(move.move.name));
            break;
          }
        }
      }
      if (id % 50 === 0) console.log(`  … learnsets ${id}/${GEN3_SPECIES_MAX}`);
    }
  }

  await Promise.all(Array.from({ length: 6 }, worker));
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(cacheFile, JSON.stringify([...learnable].sort()), 'utf8');
  return new Set(learnable);
}

async function main() {
  console.log('Loading Pokémon Showdown move data (cached)…');
  const [baseSrc, gen3Src] = await Promise.all([
    loadSource(resolve(CACHE_DIR, 'base-moves.ts'), PS_BASE),
    loadSource(resolve(CACHE_DIR, 'gen3-moves.ts'), PS_GEN3),
  ]);

  const baseBlocks = parseMoveBlocks(baseSrc);
  const gen3Blocks = parseMoveBlocks(gen3Src);
  console.log(`Parsed ${baseBlocks.size} base moves, ${gen3Blocks.size} Gen III overrides.`);

  if (baseBlocks.size < 800) throw new Error('Base move table looks too small — parser may be broken');
  // The Gen 3 mod is an override layer; ~70 top-level overrides is expected.
  if (gen3Blocks.size < 40) throw new Error('Gen 3 mod looks too small — parser may be broken');

  const learnableGen3 = new Set([...(await collectGen3LearnableMoves())].map(normalizeSlug));
  console.log(`Gen III-learnable moves per PokéAPI: ${learnableGen3.size}`);

  const moves = [];
  for (const [slug, baseBlock] of baseBlocks) {
    const merged = { ...summarize(baseBlock) };
    const gen3Override = gen3Blocks.get(slug);
    let hasOverride = false;
    if (gen3Override) {
      const override = summarize(gen3Override);
      for (const [k, v] of Object.entries(override)) {
        if (v !== undefined) {
          merged[k] = v;
          hasOverride = true;
        }
      }
    }

    // Historical type corrections (no Fairy type in Gen III).
    if (GEN3_TYPE_OVERRIDES[slug]) merged.type = GEN3_TYPE_OVERRIDES[slug];

    // Verified Gen III numeric corrections (see table comment for sources).
    if (GEN3_VALUE_OVERRIDES[slug]) Object.assign(merged, GEN3_VALUE_OVERRIDES[slug]);

    // Gen III membership: learnable by a Gen I–III Pokémon in Gen III games,
    // or behaviorally defined by the Gen 3 mod.
    const inGen3 = learnableGen3.has(normalizeSlug(slug)) || hasOverride;

    moves.push({
      slug,
      inGen3,
      gen3Override: hasOverride,
      category: inGen3 ? gen3Category(merged.type) : undefined,
      ...merged,
    });
  }

  const gen3Moves = moves.filter((m) => m.inGen3);

  // Integrity checks.
  const GEN3_TYPES = new Set([
    'Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison',
    'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel',
  ]);
  let problems = 0;
  for (const m of gen3Moves) {
    if (!m.type || !GEN3_TYPES.has(m.type)) {
      console.warn(`  warn: ${m.slug} has unusual type: ${m.type}`);
      problems++;
    }
    if (m.pp === undefined && m.type !== '???') {
      console.warn(`  warn: ${m.slug} missing pp`);
      problems++;
    }
  }
  if (problems > 20) throw new Error('Too many data problems — aborting');

  const output = {
    meta: {
      generatedAt: new Date().toISOString(),
      source: 'Pokémon Showdown data (master branch): data/moves.ts + data/mods/gen3/moves.ts; learnsets from PokéAPI',
      membershipRule:
        'learnable by a Gen I–III Pokémon in RSE/FRLG/E version groups, or overridden by the PS Gen 3 mod',
      categoryRule: 'Gen III physical/special split is by move type',
      physicalTypes: [...GEN3_PHYSICAL_TYPES],
      note:
        'Secondary effects are summaries. Phase 3 must hand-curate and validate effects for moves that become selectable; unvalidated mechanics are excluded, not approximated.',
    },
    count: gen3Moves.length,
    moves: gen3Moves.sort((a, b) => a.num - b.num),
  };

  await mkdir(dirname(OUT_FILE), { recursive: true });
  await writeFile(OUT_FILE, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`Wrote ${gen3Moves.length} Gen III moves to ${OUT_FILE}`);
  console.log(`Sample:`, JSON.stringify(gen3Moves.find((m) => m.slug === 'flamethrower'), null, 1));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});