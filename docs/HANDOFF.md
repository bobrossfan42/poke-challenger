# Development Handoff Document

> **Purpose:** continuity between AI development sessions (context-window resets).
> A new session should read this file FIRST, then `docs/PROJECT_SPEC.md` (canonical spec),
> then act on the "Immediate Next Steps" section.
> **Last updated:** end of the session that completed Phase 2 + Battle Arena redesign and
> wrote the Phase 3 battle engine (uncommitted, 9 test failures pending).

---

## 1. Project Identity

**Pokemon Battle Lab** — browser-based Pokémon Gym Challenge simulator (DGMD2400 course project).

- Gen III (FireRed/LeafGreen) battle mechanics — type-based physical/special split, no Fairy.
- Gen V Black/White animated sprites (presentation only; combat stays Gen III).
- Original 151 Pokémon; Pokédex expands battle-ready support incrementally.
- Three pages: Login, Main Project (Gym Selection / Preparation / Battle Arena / Results / Pokédex), Contact.
- Firebase (Phase 5), Hugging Face custom creature generator + local AI enrichment (Phase 6), logo (Phase 6) — all deferred.

**Canonical spec:** `docs/PROJECT_SPEC.md` — requirements must not be changed without approval.
**Core rule from spec §4.2:** unsupported mechanics must NEVER be silently approximated; reject them loudly.

## 2. Environment

| Item | Value |
|---|---|
| Working directory | `C:/Users/Anthony.DESKTOP-F8F3P08/Documents/Schoolwork/DGMD2400/PokemonBattleLab2` |
| Repo | https://github.com/bobrossfan42/pokemon-battle-lab-pi (public, branch `main`) |
| Push policy | commit + push at every completed milestone |
| Stack | Vanilla JS ES modules, Vite 8, Vitest 5, Node 24 |
| Dev server | `npm run dev` → http://localhost:5173 (user watches progress live; HMR) |
| Tests | `npm test` (or `npm run test:watch`) |
| Build | `npm run build` — must stay green |
| Data pipeline | `npm run data:pokedex` / `data:sprites` / `data:gen3-moves` (build-time only; no runtime API calls) |

Git history (newest first): `c6f854f` spec doc → `548cd2e` arena hover fix → `4db471c` 2×2 arena → `9e5fa9e` Phase 2 data → `f0184aa` core UI → `a0a7b48` scaffold.

## 3. Current Stage: PHASE 3 — BATTLE ENGINE (in progress)

### Uncommitted work (on disk, NOT yet in git)

```
src/data/gen3/type-chart.json      ← verified Gen III type chart (trusted, do not regenerate)
src/engine/                        ← all engine modules (see §5)
tests/engine.test.js               ← engine unit tests (9 failing — see §4)
```

### Test state at handoff

`npx vitest run` → **47 tests: 38 pass, 9 FAIL** — all failures in `tests/engine.test.js`.
The other 4 test files (smoke, router, validation, data) all pass.

## 4. The 9 Failing Tests — Diagnosed Causes (fix these first)

1. **Type-case mismatch (root cause of ~7 failures).**
   `src/data/gen3/type-chart.json` uses **Title-Case** keys and values (`"Fire"`, `"Rock"`, `"Steel"`).
   `effectiveness()` in `src/engine/typeChart.js` does a raw lookup, so lowercase inputs
   (`'ice'`, `'steel'`, combatant types like `['normal']`) miss and silently return neutral `1`.
   Symptoms in failures:
   - `effectiveness('Ice','Steel')` → got 0.5, expected 2 (case miss on one side).
   - Damage tests expected multiplied values but got unmultiplied base (9 vs 4, 9 vs 13, 4 vs 6, 18 vs 26) because STAB/effectiveness/burn multipliers never applied.
   - Immunity test: Ground vs Flying dealt 22 instead of 0.
   **Fix:** normalize case inside `typeChart.js` — Title-Case both the attack and defend type
   before chart lookup (e.g., a `normalizeType()` helper), and make sure `typeEffectiveness`,
   `categoryForType`, and the STAB check in `damage.js` (`attacker.types.includes(type)`)
   compare consistently. Decide the canonical case for the whole engine (recommend: keep JSON
   Title-Case as source of truth; normalize every lookup input). Re-run and re-diagnose anything remaining.

2. **Test typo:** Mewtwo Lv100 HP assertion says `toBe(316)`; the correct hand-computed value is
   **353** ((2·106+31)·100/100 = 243; +100+10 = 353). Engine output is correct — fix the test.

3. **Junk assertion** in the residual-damage test: a `toBeDefined()` line on a `maxHp: 0` fixture — delete it.

4. **Check the import line** at the top of `tests/engine.test.js` — `createRng` may be
   imported twice/garbled on one line.

## 5. Engine Architecture (written, awaiting green tests)

All modules in `src/engine/` — pure JS, no DOM/Firebase/network, RNG always injected.

| Module | Responsibility |
|---|---|
| `rng.js` | Seeded mulberry32: `createRng(seed)` → `next/int/range/chance(n,d)/shuffle`. Deterministic per seed. |
| `typeChart.js` | Chart lookup + `categoryForType` (Gen III type-based split). **Case-normalization fix pending (§4.1).** |
| `stats.js` | Gen III formulas: HP `floor((2B+IV+EV/4)·L/100)+L+10`; other `floor(...)+5` ×nature. Defaults IV31/EV0/neutral. |
| `statStages.js` | ±6 stages; `+n:(2+n)/2`, `−n:2/(2−n)`; `effectiveStat()`. |
| `damage.js` | Gen III damage: `floor(floor(floor((2L/5+2)·P·A/D)/50)+2)` then burn-halving → STAB → effectiveness → crit ×2 → random 85–100%. Levitate immunity. Typeless = always Physical. Crit rates: standard 1/16, high-crit 1/8 (`move.critRate`). |
| `statusEffects.js` | Gen III statuses (values in §6). `applyStatus` (type immunities), `checkStatusGate` (sleep/par/freeze), `checkConfusion` (33% self-hit, 40 BP typeless, no crit), `residualDamage` (psn 1/8, brn 1/16), `effectiveSpeed` (paralysis ½ floor). |
| `moveCatalog.js` | ~30 curated moves. **Numbers are READ from `gen3-moves.json` at load — never re-stated.** `getMove(slug)` → null if uncataloged. `createCombatant` throws on unimplemented slug. |
| `abilities.js` | v1: `levitate` (Ground immunity), `sturdy` (full-HP survive at 1). `resolveAbility` nulls unsupported. |
| `ai.js` | Deterministic expected-damage scoring; ties → earliest index; returns −1 for "struggle". |
| `battle.js` | `Battle` class + `createCombatant` + headless `simulateBattle`. Turn order (priority → paralysis-adjusted speed → seeded tiebreak), switches-first, flinch consumption, PP on use, faint → `switchAfterFaint`, Struggle on empty PP, victory detection, `snapshot()`, `onEvent` event sink. Stat stages + confusion reset on switch. |
| `index.js` | Public surface for the UI (Phase 4 will import from here). |

### Catalog v1 — implemented vs deferred

**Implemented:** tackle, growl, tailwhip, bodyslam(30% par), doubleedge(recoil 25%), slash(high-crit),
ember/flamethrower(10% brn), watergun, surf, bubble(10% spe−), vinewhip, razorleaf(high-crit),
megadrain(drain ½), sleeppowder, stunspore, thundershock(10% par), thunder(30% par), confusion(10% confuse),
psybeam, rockthrow, rockslide(30% flinch), earthquake, gust, wingattack, lick(30% par), bite(30% flinch),
karatechop(high-crit), struggle(typeless, recoil 25%).

**Deliberately deferred (must be rejected, not approximated):** Thunder Wave (accuracy nuance),
powder-move immunity questions (Gen III: grass types are NOT powder-immune), fixed-damage moves
(Seismic Toss / Dragon Rage), two-turn moves (Dig/Fly/SolarBeam — with them comes Gust's
double-damage-vs-semi-invulnerable clause), entry hazards, Trainer-field effects.

## 6. Verified Generation III Facts (researched & source-checked — do NOT re-research)

- **Dig = 60 power** in Gen II–III (PS gen3 override; multi-source confirmed — NOT the modern 80/100).
- **Water Spout IS a Gen III move** (Wailmer/Wailord/Kyogre learn it in RSE/FRLG). The national move
  index is NOT chronological (Water Spout holds #323) — never use move numbers for generation membership.
- **Poison→Steel = 0** (Steel immune since Gen II; the Gen VI change only REMOVED Steel's Ghost/Dark
  resistances). In Gen III: Steel resists Ghost 0.5 and Dark 0.5; Ice→Steel = 2.
- **Dark→Ghost = 2**, Fighting→Dark = 2, Ground→Rock = 2, Bug→Dark = 2. No Fairy anywhere.
- **Vine Whip / Mega Drain PP = 10** (gen3 override; NOT 25).
- **Sleep = 1–4 turns** (PS gen3 mod overrides modern 1–3: counter `random(2,6)`, decremented pre-move).
- **Poison residual 1/8 max HP; burn 1/16** (burn also halves physical attacks).
- **Paralysis:** speed ×½ (floored) + 25% move-skip. **Freeze:** 20% thaw/turn; fire moves thaw instantly.
- **Confusion:** duration `random(2,6)` ticks; 33% self-hit; 40 BP typeless physical vs own Atk/Def; cannot crit.
- **Crit rates (Gen II–V stage system, per Serebii):** standard 6.25% (1/16); high-crit moves 12.5% (1/8).
  Gen III crit multiplier = **×2**.
- **Random factor 85–100%.** Stat stages ±6.
- Secondary chances (PS gen3 layer): Rock Slide flinch 30, Bite flinch 30, Lick paralysis 30,
  Confusion-move confuse 10, Bubble spe− 10%.
- **`src/data/gen3/type-chart.json` is fully verified** cell-by-cell against the pokenoha FRLG chart
  (3 transcription errors were caught and fixed). Trust it; do not regenerate from memory.

## 7. Data Pipeline Notes (Phase 2, complete)

- `scripts/fetch-pokedex.mjs` → `src/data/pokedex/pokedex-151.json`. FR/LG flavor text preferred.
  Gen III type overrides for Gen VI Fairy retypes: clefairy, clefable, jigglypuff, wigglytuff,
  snubbull, granbull, togepi, togetic → `['normal']`; `'mr-mime'` (hyphenated!) → `['psychic']`.
- `scripts/fetch-gen3-moves.mjs` → `src/data/gen3/gen3-moves.json` (353 moves). Source: Pokémon
  Showdown `data/moves.ts` + `data/mods/gen3/moves.ts` (override layer; gen3 wins). Membership =
  learnable by a Gen I–III Pokémon (#1–386) in RSE/FRLG/E version groups, or overridden by the gen3 mod.
  Fairy-retyped moves corrected to Normal (charm/moonlight/sweetkiss). Captures `damage:` field
  (Seismic Toss='level', Dragon Rage=40 fixed).
- `scripts/fetch-sprites.mjs` → `public/sprites/bw/{front,back}/{id}.gif` (302 files, 12 MB, committed).
  `src/data/sprites.js` = local-first with remote GitHub fallback.
- Fetch caches live in gitignored `scripts/cache/` (regenerable).
- PS source files mix single/double quotes; the parser in `fetch-gen3-moves.mjs` handles both.
- **Do NOT parse PS 2026 `data/typechart.ts`** — refactored, unfamiliar encoding.

## 8. UI Notes (Phases 1–2 complete)

- Hash router: `#/login`, `#/project/{gym,prepare,battle,results,dex}`, `#/contact`.
- Battle Arena = classic 2×2 battle scene (user-requested, PokeRogue-inspired): opponent panel +
  front sprite top; player BACK sprite + panel bottom; message box; 2×2 move grid + move-detail panel
  fed by the real gen3 dataset. Hover-stable (fixed-height detail panel; hover listeners on wrapper
  cells because disabled buttons don't fire mouse events).
- Placeholder data quarantined in `src/data/mock.js` — Phase 4 replaces with real challenge state.
- Mock auth session in `src/state/session.js` — Phase 5 swaps in Firebase.
- Design tokens + 17 Gen III type colors: `src/styles/base.css`.

## 9. Immediate Next Steps (for the new session)

1. **Fix the 9 failing engine tests** per §4 (type-case normalization is the main fix).
2. **Add `tests/battle.test.js`:** headless `simulateBattle` with fixed seeds; determinism
   (same seed → identical winner + final state); faint → forced switch; Struggle when all PP=0;
   status through `Battle` (e.g., burn on Fire → type-immune event); victory detection; no exceptions.
3. **Full suite + build green** → update README dev log → commit + push
   (suggested message: "Phase 3: Generation III battle engine — damage, statuses, turn order, AI, tests").
4. **Report to the user** and await go-ahead before Phase 4 (per established workflow).
5. **Phase 4 preview (not started):** wire Battle Arena UI to `Battle` via `onEvent`/`snapshot`;
   persistent challenge state (HP/PP/status/faint persist; stat stages reset between encounters —
   spec §2.4); recovery items (§2.5, ~3 selections, Gen III effects, quantities open for balancing);
   data-driven gym config (§2.1, first gym = Pewter/Rock target); balancing via seeded simulation
   harness across team combos (§13).

## 10. Workflow & Tooling Gotchas

- **User workflow:** explicit go-ahead per phase ("Begin"); stage reviews between phases; wants
  live previews at localhost:5173; values historical data accuracy over convenience.
- **Write-tool path typos:** previous sessions wrote to `Anthony.DESKTOPS-F8F3P08` (extra "S")
  instead of `Anthony.DESKTOP-F8F3P08`. Verify write paths; stray dirs were deleted.
- **Researcher subagent** failed once ("KV pool has no room") — do web verification directly with
  web_search / source_check instead.
- `grep -E` doesn't interpret `\t` (use `grep -P`).
- README "Development Log" section must gain an entry for every completed stage (course requirement).
- Never commit `.env*`, secrets, or Firebase keys (spec §14.2; `.gitignore` covers these).

## 11. Seed Prompt for the New Chat

> Read `docs/HANDOFF.md` first — it is the session handoff document with the exact current state.
> Then read `docs/PROJECT_SPEC.md` (canonical requirements). Then execute the "Immediate Next
> Steps" in §9 of the handoff: fix the 9 failing engine tests, add the battle simulation tests,
> get the full suite and build green, commit and push, and report back. Do not start Phase 4
> without my go-ahead.