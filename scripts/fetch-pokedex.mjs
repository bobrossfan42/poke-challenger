/**
 * fetch-pokedex.mjs — build-time data pipeline (Phase 2).
 *
 * Fetches the original 151 Pokémon from PokéAPI and writes a normalized,
 * battle-independent Pokédex dataset to src/data/pokedex/pokedex-151.json.
 *
 * Notes:
 * - Base stats of the original 151 are identical between Gen III and modern
 *   games, so PokéAPI base stats are used as-is for Gen III purposes.
 * - Flavor text prefers FireRed/LeafGreen entries for historical fidelity,
 *   falling back to the newest English entry otherwise.
 * - This script runs ONLY at build time. The battle engine never calls it.
 *
 * Usage: node scripts/fetch-pokedex.mjs
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_FILE = resolve(ROOT, 'src/data/pokedex/pokedex-151.json');
const API = 'https://pokeapi.co/api/v2';
const ROSTER_SIZE = 151;
const CONCURRENCY = 6;

const STAT_KEYS = ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed'];

/**
 * Species retyped by later generations; Gen III types win (spec: no Fairy).
 * Gen VI retyped these to Fairy; in Gen III they were Normal/Psychic only.
 */
const GEN3_TYPE_OVERRIDES = {
  clefairy: ['normal'],
  clefable: ['normal'],
  jigglypuff: ['normal'],
  wigglytuff: ['normal'],
  snubbull: ['normal'],
  granbull: ['normal'],
  togepi: ['normal'],
  togetic: ['normal'],
  'mr-mime': ['psychic'],
};

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

/** Clean a flavor-text string: collapse whitespace, drop punctuation artifacts. */
function cleanText(text) {
  return text.replace(/\s+/g, ' ').trim();
}

/** Prefer FireRed/LeafGreen text for historical fidelity. */
function pickFlavorText(entries) {
  const english = entries.filter((e) => e.language?.name === 'en');
  const preferred = ['firered', 'leafgreen', 'emerald', 'ruby', 'sapphire'];
  for (const version of preferred) {
    const match = english.find((e) => e.version?.name === version);
    if (match) return cleanText(match.flavor_text);
  }
  if (english.length > 0) return cleanText(english[english.length - 1].flavor_text);
  return '';
}

async function fetchPokemon(id) {
  const [pokemon, species] = await Promise.all([
    getJson(`${API}/pokemon/${id}`),
    getJson(`${API}/pokemon-species/${id}`),
  ]);

  if (pokemon.id !== id || species.id !== id) {
    throw new Error(`ID mismatch for #${id}`);
  }

  const baseStats = {};
  for (const stat of pokemon.stats) {
    baseStats[stat.stat.name] = stat.base_stat;
  }

  const types = pokemon.types.map((t) => t.type.name);

  return {
    id,
    name: pokemon.name,
    displayName: species.names.find((n) => n.language?.name === 'en')?.name ?? pokemon.name,
    generation: 1,
    types: GEN3_TYPE_OVERRIDES[pokemon.name] ?? types,
    baseStats: {
      hp: baseStats['hp'],
      attack: baseStats['attack'],
      defense: baseStats['defense'],
      specialAttack: baseStats['special-attack'],
      specialDefense: baseStats['special-defense'],
      speed: baseStats['speed'],
    },
    abilities: pokemon.abilities.map((a) => ({
      name: a.ability.name,
      hidden: a.is_hidden,
    })),
    description: pickFlavorText(species.flavor_text_entries ?? []),
    genus: species.genera?.find((g) => g.language?.name === 'en')?.genus ?? '',
    heightDm: pokemon.height, // decimeters
    weightHg: pokemon.weight, // hectograms
    captureRate: species.capture_rate ?? null,
    // Battle-ready support is curated incrementally (spec §3). Phase 3/4
    // mark species battle-ready; default false here.
    battleReady: false,
  };
}

async function main() {
  console.log(`Fetching original ${ROSTER_SIZE} Pokémon from PokéAPI…`);

  const results = [];
  let next = 1;

  async function worker() {
    while (next <= ROSTER_SIZE) {
      const id = next++;
      const record = await fetchPokemon(id);
      results[id - 1] = record;
      if (id % 25 === 0) console.log(`  … ${id}/${ROSTER_SIZE}`);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  // Integrity checks before writing.
  if (results.length !== ROSTER_SIZE) throw new Error('Incomplete roster');
  for (const [i, rec] of results.entries()) {
    if (!rec || rec.id !== i + 1) throw new Error(`Missing record at ${i + 1}`);
    if (rec.types.length === 0) throw new Error(`${rec.name}: no types`);
    if (rec.baseStats.hp == null) throw new Error(`${rec.name}: missing base stats`);
    if (!rec.description) console.warn(`  warn: ${rec.name} has no flavor text`);
  }

  const totalStatSum = results.reduce(
    (sum, r) =>
      sum +
      Object.values(r.baseStats).reduce((s, v) => s + v, 0),
    0,
  );

  await mkdir(dirname(OUT_FILE), { recursive: true });
  await writeFile(OUT_FILE, JSON.stringify(results, null, 2) + '\n', 'utf8');
  console.log(`Wrote ${results.length} records to ${OUT_FILE} (avg total stats: ${(totalStatSum / ROSTER_SIZE).toFixed(1)})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});