# Development Handoff Document

> **Purpose:** continuity between AI development sessions (context-window resets).
> A new session should read this file FIRST, then `docs/PROJECT_SPEC.md` (canonical spec),
> then act on the "Immediate Next Steps" section.
> **Last updated:** end of the session that completed Phase 3 — battle engine green,
> battle-simulation tests added, 60/60 tests passing, committed and pushed.
> Phase 4 (Gym Challenge System) is next and awaits user go-ahead.

---

## 1. Project Identity

**PokéChallenger** — browser-based Pokémon Gym Challenge simulator (DGMD2400 course project).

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
| Repo | https://github.com/bobrossfan42/poke-challenger (public, branch `main`) |
| Push policy | commit + push at every completed milestone |
| Stack | Vanilla JS ES modules, Vite 8, Vitest 5, Node 24 |
| Dev server | `npm run dev` → http://localhost:5173 (user watches progress live; HMR) |
| Tests | `npm test` (or `npm run test:watch`) |
| Build | `npm run build` — must stay green |
| Data pipeline | `npm run data:pokedex` / `data:sprites` / `data:gen3-moves` / `data:trainers` / `data:items` (build-time only; no runtime API calls) |

Git history (newest first): `c6f854f` spec doc → `548cd2e` arena hover fix → `4db471c` 2×2 arena → `9e5fa9e` Phase 2 data → `f0184aa` core UI → `a0a7b48` scaffold.

## 3. Current Stage: PHASE 4 — GYM CHALLENGE SYSTEM (in progress)

Phase 3 (battle engine) is COMPLETE and pushed. Phase 4 progress:
- **4.1 DONE:** `src/data/gyms/pewter-gym.json` (linear 5-trainer route + Brock leader,
  21-species player pool, fixed item allotment 2×Potion+1×Full Heal) + `tests/gym.test.js`;
  Gen III move-value corrections (Tackle 35/95, Bubble 20, Vine Whip 35) in
  `fetch-gen3-moves.mjs` (`GEN3_VALUE_OVERRIDES`).
- **Trainer sprites DONE:** `scripts/fetch-trainers.mjs` + `src/data/trainerSprites.js`
  (authentic FRLG portraits); config `sprite` keys; `npm run data:trainers`.
- **User decisions (ACCEPTED):** Brock's roster as configured — Sturdy Geodude / no-ability
  Onix (Rock Head stays unimplemented) and Graveler Lv16 as the third leader Pokémon.
- **4.2 DONE:** `src/state/challenge.js` — persistent challenge store (team selection validated
  against pool; HP/PP/status/faint persist, stat stages/confusion/flinch reset per encounter;
  fixed item allotment with depletion; linear route progression → won/lost). Gym registry:
  `src/data/gyms/index.js` (`registerAllGyms()`, called in main.js). `tests/challenge.test.js`
  (14 tests incl. a seeded engine battle recorded back into the challenge).
- **4.3 DONE:** `src/engine/items.js` — Potion (20 HP) / Super Potion (50 HP) / Full Heal
  (status + confusion, Gen III behavior) / Ether (10 PP to a chosen move); values + FRLG bag
  descriptions verified against Bulbapedia/Serebii/PokémonDB. Items are real in-combat actions:
  `{ kind: 'item', slug, moveIndex? }` choice in `Battle.takeTurn`; consumes the turn, Speed-
  ordered, applies to the user's active, NOT blocked by status conditions (flinch does eat it),
  depletes a live shared inventory (`new Battle({ inventory })` ← `getInventory()`); empty
  selection emits `itemFailed` without consuming; invalid use (Ether w/o move) not consumed;
  fainted targets rejected (no revival mechanics). Events: `itemUsed`/`heal`/`statusCleared`/
  `ppRestored`/`itemFailed`. Store: `getInventory()`, `useItemOutsideBattle(slug, teamIndex,
  moveIndex?)` (replaced old `useItem`). Pipeline: `npm run data:items` → `public/items/*.png`
  (PokeAPI sprites), `src/data/items.js` resolver + `itemDisplay()`. `spriteFile` on catalog
  entries keeps pipeline/engine in sync. Tests: `tests/items.test.js` (14) +
  `tests/itemData.test.js` (6).
- **4.4 DONE:** Battle Arena is fully engine-driven (full-manual controls). New:
  `src/ui/battleController.js` (DOM-free phase machine: intro → fighting → mustSwitch →
  intermission → challengeOver; opponent moves from the deterministic AI; post-faint flows;
  records outcomes via `recordEncounterResult`), `src/ui/battleMessages.js` (pure event →
  mainline-style lines). `battleArena.js` rewritten: trainer banner w/ FRLG portrait + intro
  dialogue, scene quadrants (BW front/back sprites, live HP bars, status badges), message log,
  2×2 move grid w/ live PP + hover detail, Switch/Bag panels (item = turn; Ether prompts move
  via prompt() — proper picker in 4.5), forced replacement, intermission w/ targeted item
  uses, challenge-over summary. `preparation.js` rewired to real gym registry +
  `startChallenge` (mock pool gone). Engine `snapshot()` now includes speciesId/level/types.
  Move display names added to the gen3-moves dataset pipeline (`name` field; regenerate with
  `npm run data:gen3-moves`). Tests: `tests/controller.test.js` (8) +
  `tests/battleMessages.test.js` (10) — 126 total. Controller is module-level in the view
  (survives sub-nav clicks; lost on refresh, like the challenge store).
- **4.5 DONE:** Field environment (two-zone field scene, sprite drop-shadows per the
  reference screenshot) + event-driven CSS attack animations: `src/ui/battleAnimations.js`
  (pure eventToCue/cueClass/prefersReducedMotion), controller cue batching (`pendingCues` +
  `cueBatch` per action batch), view plays staggered CSS classes on sprite quadrants
  (lunge/shake graded by effectiveness/crit flash/faint fade/slide-in/heal pulse/status tint/
  Sturdy jolt). Animations are decorative only — engine never waits; everything wrapped in
  `@media (prefers-reduced-motion: no-preference)` AND the view skips timers under reduced
  motion. Ether move choice: inline picker panel (no more window.prompt). Tests:
  `tests/battleAnimations.test.js` (9) — 135 total.
- **4.6 DONE — PHASE 4 COMPLETE:**
  - `scripts/balance.mjs` (`npm run balance`, `--seeds N`, `--json`): seeded AI-vs-AI harness
    replaying the Pewter route per encounter with reference teams (wellPicked Grass/Water/
    Electric vs weakNormals). Verified §13 curve after tuning: trainers 1–4 ~100% for a
    well-picked team, Nina ≈75%, Brock ≈90% (leader spike: weak team 0%). Pewter tuning:
    Amy/Cole/Nina teams bumped (Cole+Nina Lv15→16 area; Brock Geodude/Graveler Lv16→17).
  - Engine JSON imports gained `with { type: 'json' }` attributes (battle.js, moveCatalog.js,
    typeChart.js) so Node can run the engine headlessly (Vite unaffected; tests green).
  - `tests/balance.test.js` (4): repeatable curve regression (well-picked ≥80% on trainers
    1–4, ≥40% trainer 5, ≥50% leader; weak team ≤25% vs leader). 40 seeds — fast.
  - **`src/data/mock.js` DELETED.** `gymSelection.js` renders from the gym registry
    (GYM_IDS + getGymConfig; continue-challenge banner when one is active). `results.js`
    reads the challenge store (outcome banner, route record, team condition w/ HP/status/PP
    recap, leftover items; resetChallenge on restart). The latent `MOCK_BATTLE.hp` bug is
    gone with the file. Arena controller is now identity-checked against the active challenge
    (`controllerFor`) so a new challenge never reuses a stale controller.
  - Suite: **139 tests, 14 files** — all green; build green.
- **Phase 5 (WIRED, GATED — awaiting owner config):** `src/state/firebase.js` reads six
  `VITE_FIREBASE_*` vars; `session.js` + `history.js` activate Firebase Auth + Firestore only
  when all six are present (one-time device→cloud ledger migration deduped by run id,
  write-through run cache, `whenSynced()` barrier, mapped auth-error copy, password-reset
  email). Without config the app is byte-identical to Phase 4 (mock session + device ledger).
  `firebase.json` wires Hosting (`dist/`, SPA rewrite, cache headers for sprites/items/
  trainers/assets) + Firestore rules. Remaining owner steps: fill `.env`, enable
  Auth Email/Password + create Firestore in console, approve `firebase login`, then
  `firebase deploy --only hosting,firestore:rules`. Tests: `tests/firebase.test.js`
  (7, mocked SDK, both gates). Then Phase 6 (HF creature generator, local AI enrichment,
  logo). No Phase 4 work remains.

## 3a. Phase 3 detail (COMPLETE, committed + pushed)

### Test state

`npx vitest run` → **60 tests: all pass** across 6 files (smoke, router, validation, data,
engine, battle). `npm run build` → green.

## 4. Former Test Failures — ALL RESOLVED (do not re-fix; kept for context)

1. **Type-case mismatch (root cause of ~7 failures) — FIXED in `typeChart.js`.**
   The chart JSON is Title-Case (source of truth); Pokédex/combatant types are lowercase.
   `typeChart.js` now normalizes every lookup input via a `normalizeType()` helper, and a new
   `hasType()` helper makes the STAB check in `damage.js` case-insensitive. `categoryForType`
   normalizes too. Canonical engine casing: JSON Title-Case; normalize at the boundary.

2. **Mewtwo Lv100 HP test typo — FIXED** to the correct hand-computed **353**.

3. **Junk `toBeDefined()` assertion — DELETED.**

4. **Duplicate `createRng` import — FIXED.**

Additional test-expectation corrections made while fixing (tests were wrong, engine right):
- `Ice→Steel = 0.5` (Steel resists Ice); the 2× cell is `Steel→Ice = 2` (see §6 correction).
- `Water vs ['Grass','Poison'] = 0.5` (Water→Grass is 0.5, not 2).
- Base-formula damage test now uses a non-Normal attacker so STAB doesn't contaminate the
  hand-computed base value; the random-factor test excludes crits (covered by its own test).

## 5. Engine Architecture (complete, tests green)

All modules in `src/engine/` — pure JS, no DOM/Firebase/network, RNG always injected.

| Module | Responsibility |
|---|---|
| `rng.js` | Seeded mulberry32: `createRng(seed)` → `next/int/range/chance(n,d)/shuffle`. Deterministic per seed. |
| `typeChart.js` | Chart lookup + `categoryForType` (Gen III type-based split) + `hasType`. Case-normalized lookups (§4.1). |
| `stats.js` | Gen III formulas: HP `floor((2B+IV+EV/4)·L/100)+L+10`; other `floor(...)+5` ×nature. Defaults IV31/EV0/neutral. |
| `statStages.js` | ±6 stages; `+n:(2+n)/2`, `−n:2/(2−n)`; `effectiveStat()`. |
| `damage.js` | Gen III damage: `floor(floor(floor((2L/5+2)·P·A/D)/50)+2)` then burn-halving → STAB → effectiveness → crit ×2 → random 85–100%. Levitate immunity. Typeless = always Physical. Crit rates: standard 1/16, high-crit 1/8 (`move.critRate`). |
| `statusEffects.js` | Gen III statuses (values in §6). `applyStatus` (type immunities), `checkStatusGate` (sleep/par/freeze), `checkConfusion` (33% self-hit, 40 BP typeless, no crit), `residualDamage` (psn 1/8, brn 1/16), `effectiveSpeed` (paralysis ½ floor). |
| `moveCatalog.js` | 40 curated moves. **Numbers are READ from `gen3-moves.json` at load — never re-stated.** `getMove(slug)` → null if uncataloged. `createCombatant` throws on unimplemented slug. |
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
  resistances). In Gen III: Steel resists Ghost 0.5 and Dark 0.5. **Correction:** Steel RESISTS Ice
  (Ice→Steel = 0.5); the 2× cell is Steel→Ice = 2. (The verified type-chart JSON was right;
  an earlier handoff bullet had the direction backwards — fixed here and in the tests.)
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
- **Casing convention:** chart JSON = Title-Case (source of truth); Pokédex `types` = lowercase.
  All engine lookups normalize via `typeChart.js` (`normalizeType`/`hasType`) — never compare
  type strings with raw `includes()`.
- **PS base table leaks modern values:** `data/moves.ts` holds CURRENT-gen numbers and the gen3
  mod only overrides what it needs. Verified corrections now encoded in
  `fetch-gen3-moves.mjs` (`GEN3_VALUE_OVERRIDES`): Tackle 35/95 (not 40/100), Bubble 20 power
  (not 40), Vine Whip 35 power (not 45). Sources: Bulbapedia Gen III learnset tables + Serebii
  Gen III AttackDex. When adding selectable moves, check their Gen III values the same way.
- **Learnsets for Phase 4 teams were hand-verified** against Bulbapedia Gen III learnset pages
  (FRLG columns where they differ): Bulbasaur, Charmander, Pikachu, Pidgey, Squirtle, Rattata,
  Magikarp (Tackle only at Lv15), Eevee, Zubat, Bellsprout, Geodude, Graveler, Onix (Rock Slide
  = FRLG tutor/egg move). Brock FRLG team: Geodude Lv12 + Onix Lv14 (Bulbapedia); Rock Head is
  NOT implemented → leader uses Sturdy instead, flagged for user review.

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
- `scripts/fetch-trainers.mjs` → `public/trainers/frlg/{classKey}.png` — authentic FRLG trainer
  battle portraits from pret/pokefirered (`graphics/trainers/front_pics/`, 64×64 indexed PNGs,
  browser-ready, no conversion). Class keys registered in `TRAINER_CLASSES` (script) and
  `src/data/trainerSprites.js` (app resolver, local-first + remote fallback); gym configs
  reference trainers via a `sprite` key; tests assert config↔resolver↔disk agreement.
  Note: FRLG renamed Jr. Trainer → "School Kid"; Pewter uses School Kid accordingly.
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
- Auth session in `src/state/session.js` — mock by default; Firebase Auth activates when
  `VITE_FIREBASE_*` config is present (Phase 5 wiring, gated).
- Design tokens + 17 Gen III type colors: `src/styles/base.css`.

## 9. Immediate Next Steps (for the new session)

1. **Await the user's go-ahead for Phase 4** — do NOT start it unprompted (established workflow).
2. **Phase 4 preview (not started):** wire Battle Arena UI to `Battle` via `onEvent`/`snapshot`
   (public surface: `src/engine/index.js`); persistent challenge state (HP/PP/status/faint persist;
   stat stages reset between encounters — spec §2.4; engine already resets stages/confusion on
   switch); recovery items (§2.5, ~3 selections, Gen III effects, quantities open for balancing);
   data-driven gym config (§2.1, first gym = Pewter/Rock target); balancing via the seeded
   `simulateBattle()` harness across team combos (§13).
3. Keep the deferred-mechanics list (§5) enforced: unimplemented moves/abilities must be
   rejected loudly, never approximated (spec §4.2).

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
- **HMR desync after successive edits:** a tab open across many chained CSS/JS edits can end up
  styling a hybrid of old and new sheets (one page missing containers, raw images showing).
  Fix order: hard refresh (Ctrl+Shift+R), then restart the dev server. Diagnose before auditing
  code by curling `localhost:5173/src/styles/components.css` and grepping for current vs stale
  markers. Confirmed 2026-12-04: hard refresh cleared it; code was clean end to end.

## 11. Seed Prompt for the New Chat

> Read `docs/HANDOFF.md` first — it is the session handoff document with the exact current state.
> Then read `docs/PROJECT_SPEC.md` (canonical requirements). Then execute the "Immediate Next
> Steps" in §9 of the handoff: fix the 9 failing engine tests, add the battle simulation tests,
> get the full suite and build green, commit and push, and report back. Do not start Phase 4
> without my go-ahead.
## 12. Current State (authoritative — supersedes §3's stage banner)

**Visual redesign (DONE — "Pokeball Console"):** global token-level overhaul replacing the
slate+gold theme: warm charcoal-violet surfaces, pokeball-red accent (#ff6062 / #e8454a),
cream text, amber --color-warning (mid HP + warning notices — decoupled from the accent so
caution states never read as brand red), rounder radii (8/12/18). Identity: CSS pokeball
beside the title (.app-title::before), faint pokeball watermark (body::after data-URI SVG),
red ambient glows + header seam, pokeball favicon. Interactive layer (hover/lift/transitions/
entrance animations/type-tinted move buttons/17 type colors) deliberately unchanged.
Music system: BUILT then REVERTED per user decision (092dcf9) — user-drop-in tracks rejected;
game ships zero audio. If music returns, ask for a compliant source first.

**UI overhaul pass 2 (COMPLETE):** batch 1 (Pokédex / Trainer Account / Contact) — themed
Pokédex (type-accent cards, halo detail panel, accent stat bars), segmented auth tabs +
confirm-field visibility fix, class-based contact grid. **Battle scene pass (DONE):**
arena stage treatment (warm stage lights, green field re-tuned to warm umber, ground-contact
shadow ellipses under sprites that fade on faint), inset "official" message box, panel-language
combatant info, accent seam on the trainer banner — purely presentational; all battle
animations/cue-playback/interactions untouched. **Layered gym scenery (DONE, v2 + polish):**
`gymSceneArt.js` — per-specialty battle backdrops (Pewter = mountainous rock arena: dusk sky
with twinkling stars + breathing sun glow, 3 parallax ridge layers, rock ledge under the
enemy's footing, foreground shelf with strata / boulders / amber crystals / dry grass, birds
crossing the sky), phase-seeded ambient loops (dust motes / mist / stars / sun / crystal
glints / birds stay continuous across arena re-renders via negative animation-delay), cursor
parallax with persisted depth offsets, click-dust on the scene, hit/crit dust bursts wired
into the cue applier. All decorative; reduced-motion-safe; unknown gyms render without a
backdrop. Battle platforms are DOM elements inside each sprite quadrant
(`.battle-platform--enemy/--player`, sharing the ground-shadow anchors) — alignment by
construction, not SVG math; hovering a combatant warms its rock. **Polish pass:** every cue
animation targets the sprite `<img>` (floor never rides a lunge — source-guarded in
gymScene.test.js); backdrop gains organic contours, atmospheric gradients, horizon glow,
grain speckle, aerial blur, crystal halos, and a vignette. Branding accented
**PokéChallenger** everywhere. **Phase 5 prep:** `src/state/history.js` — swappable
store (localStorage today; Firebase interface documented in-module) recording every finished
challenge + stacking badge ledger (×55 Brock case tested); badge case + run history on the
Trainer Account page; ledger total on the Results hero; controller records a resolved
challenge once (identity-guarded). Firebase artifacts drafted: `.env.example`,
`firebase/firestore.rules`, spec Phase 5 requirements. Deploy note: runtime sprite URLs are
root-absolute — fine on root-domain static hosts; a GitHub Pages *project* subpath would
need a `import.meta.env.BASE_URL` refactor + vite `base`. 195 tests.
**Phase 5 wiring (DONE, gated):** Firebase SDK behind a config gate — `src/state/firebase.js`
(status/missing-var diagnostics, lazy SDK init, `mapAuthError`), `session.js` (initSession +
async signIn(email, password, {register}) + signOut), `history.js` cloud scope (sign-in →
Firestore `users/{uid}` + `runs`; one-time device→cloud migration; write-through with
optimistic cache; `whenSynced()`), loginPage (real credential flow, mapped errors, password
reset email, config-aware copy), `firebase.json` (hosting + rules), `tests/firebase.test.js`
(7 tests, mocked SDK, both gates). Gate off = pre-Phase-5 behavior exactly; SDK chunks are
lazy so unconfigured builds never download them. 206 tests.
**Config status (2026-12-05): LIVE.** Project `poke-project-6e537`; web app registered via
`firebase apps:create WEB` + config pulled with `apps:sdkconfig` into the uncommitted `.env`
(gate ON; verified in build output). CLI login done (`firebase login <oob code>`).
Email/Password Auth enabled (probe: `INVALID_LOGIN_CREDENTIALS`, not `OPERATION_NOT_ALLOWED`);
Firestore database exists; owner-only rules deployed. Hosting live at
**https://poke-project-6e537.web.app** (smoke-tested root/logo/sprites/rewrite = 200).
Note: a dev server started before `.env` was filled must be restarted to pick the gate up
(Vite loads env at boot); localhost is an authorized Auth domain by default.
**Feedback delivery (DONE):** `src/state/feedback.js` writes to the Firestore `feedback`
collection (create-only rule with shape/size checks, reads closed); unconfigured builds
report honestly instead of faking success. The two blue developer-status notes (auth form,
feedback panel) were removed as user-irrelevant. 209 tests.
**Assignment PDF review + scope (2026-12-05):** requirements PDF extracted and audited.
README gained an **AI Tooling & Assignment Compliance** section (HF Space logo generation
+ reason; Ollama optional per assignment → local Qwen4/Basalt substitution; Codex → Pi
Harness substitution + rationale; n8n unused). **Req-3 gap closed:** `users/{uid}` now
also stores email + first/last login dates on sign-in ("store user ID, email, and login
date; never passwords"); regression-tested. Still owed by the assignment: logo prompts
in README (owner to supply), per-stage prompt log (draft from the Development Log), and
the ≤4-min mp4 demo video (Phase 7).
**Rebrand to PokéChallenger (DONE):** wordmark/header emblem (`public/poke-challenger-logo.png`,
256px, transparent), favicon, footer tagline, package name, and all doc references updated;
the old CSS pokeball + SVG favicon are removed. The GitHub repo was renamed to
`poke-challenger` (via the API, owner-authorized); the old URL keeps redirecting. Local
remote updated to the new URL. Repo visibility was intentionally **private** through Phase 5;
on owner instruction (2026-12-05, post-Phase-5) it is now **public** — verified via the API
(`private: false`, `visibility: public`) after a secrets sweep (no key strings in history,
only `.env.example` placeholders tracked). Do not re-private without asking.
**Final consistency pass (DONE):** nav label aligned to its page ("Login" → "Trainer Account");
Psybeam fidelity gap closed; regression tests for the badge-case shelf, run history, and the
results ledger line (199 tests).
**Open data question (still open):** `battleReady` is false for ALL 151 species in
pokedex-151.json — the Pokédex status chip reads "Dex data only" everywhere, even for the
21 pool species whose Gen III data we verified. Decide whether to flip the flag for verified
species (data change — verify first) or leave it.
Music: user asked, a system was built, then the user-drop-in approach was REJECTED and
fully reverted (092dcf9) — the game ships zero audio assets. If music returns, agree on
a compliant source first.

Phase 4 is COMPLETE and the project is in extended playtest/polish (user plays live at
localhost:5173, reports defects, each fixed + regression-tested + pushed). Latest work:

- **Route revision (user-approved):** Pewter route shortened from six encounters to THREE —
  Youngster Milo (Rattata + Pidgey, Lv12), Lass Dana (Charmander + Eevee, Lv14), then Brock
  (Geodude/Graveler/Onix, Lv17–18). Amy/Cole/Nina removed. No species repeats across
  encounters (gym.test.js enforces). Spec §2.3/§13 updated to match.
- **Charmander moveset completed:** FRLG learnset verified (Bulbapedia/Serebii/pokemondb
  agree): Scratch/Growl Lv1, Ember Lv7, **Metal Claw Lv13**, Smokescreen Lv19. Pool Charmander
  (Lv15) and Dana's Charmander (Lv14) now carry [scratch, growl, ember, metalclaw].
- **New catalog moves:** `metalclaw` (Steel 50/95/35; 10% user-Attack boost — the RSE/E
  in-game description confirms the effect exists in Gen III; PS gen3 layer agrees) and
  `scratch` (Normal 40/100/35). Engine gained `target: 'self'` secondary boosts (battle.js
  applies them to the user).
- **Fidelity fixes:** Bubble's Speed drop used to write an orphan `spe` key while
  `effectiveSpeed` ignored stat stages — Speed stages now feed turn order (Gen III), and
  paralysis still halves after stages. `effectiveStat` is defensive about missing statStages.
- **Presentation fixes (playtest-driven):** trainer banner pinned to the battle's encounter
  (no mid-KO flip to the next trainer); faint suppression is per-render (no redisplay between
  frames); party pips live in the trainer banner for every team size; bottom-controls layout
  hardened (margins/divider, overflow-wrap, ≤820px stacking, full-width open panels).
- **Balance (400 seeds):** Milo 100%/100%, Dana 100%/100% (wellPicked/weakNormals), Brock
  90%/0%. `tests/balance.test.js` guards: trainers ≥80% well-picked, leader ≥50% well-picked,
  leader ≤25% weak team.
- **Test state:** 158 tests / 15 files, all passing; `npm run build` green. HEAD: `6465d24`
  plus the route-revision commit that follows it.

### UI overhaul — pass 1 + between-battle screens (post route revision)

- **Gym Selection:** themed challenge card (`src/ui/views/gymSelection.js`) — type-gradient
  banner, Brock's FRLG portrait, original inline-SVG Boulder Badge
  (`src/components/gymBadgeArt.js`, keyed by `gym.badge`; float + shine motion), route/pool
  summary, full-width CTA. `.gym-card--{specialty}` themes future gyms via `--gym-a/--gym-b`.
- **Global chrome:** ambient drift glows, dot-grid texture, gradient buttons/panels, gold
  header seam, accent nav underlines. View entrance animations are scoped by a
  `.view--{key}` root class (added in `projectPage.js`) so they never replay on
  battle-arena re-renders.
- **Move buttons:** type-tinted mainline enamel for the 17 Gen III types
  (`.move-btn--typed`, inline `--move-type: var(--type-{key})`); typeless moves stay neutral.
- **Intermission:** two-panel grid — party condition (type/status badges, HP bar, PP readout)
  beside the recovery bag (stock chips with item icons; use rows carry item sprite + target
  mon sprite; Gen III effect as chip tooltip). Continue button stays generic
  ("Face the next trainer →") — no opponent-name spoiler (user call).
- **Challenge-over / Results:** victory moment stages the earned badge art
  (`.results-badge`); route record colors wins/losses (`.results-list__win/__loss`);
  leftover-item chips carry item icons.
- **Preparation:** pool cards show a compact base-stats line (`.pool-card__stats`, facts
  only); stale "five Gym Trainers" copy fixed (preparation, contact page, spec overview).
- **Item icons:** `public/items/` has potion/superpotion/ether/fullheal PNGs; every other
  slug falls back to the PokeAPI sprites CDN via `itemDisplay().fallbackUrl` (error-swap
  pattern, same as before).
- **Test state:** 164 tests / 15 files, all passing; `npm run build` green.

### Deployment order + item-sprite audit

- **Party reordering:** `reorderTeam(from, to)` in `src/state/challenge.js` (validated
  loudly — spec §4.2); controller method guarded to the intermission phase so live-battle
  switch indices can't desync. Array order IS deployment order: `startBattle` seeds the lead
  from team[0], falling back to the first non-fainted (spec §2.4). UI: ▲▼ controls on the
  preparation team slots (rebuild the `selection` Set order) and on intermission party rows
  (`.party-reorder`, arrows stack vertically at the row's right end).
- **Item sprites everywhere:** audited every render site — in-battle bag, intermission stock
  chips + use rows, preparation allotment, results leftover chips all carry item art; the gym
  card's allotment preview switched from raw-slug text to sprite chips (`.gym-card__stock`).
  Local PNGs exist for potion/superpotion/ether/fullheal; other slugs fall back to the
  PokeAPI sprites CDN via `itemDisplay().fallbackUrl`.
- **Test state:** 170 tests / 15 files, all passing; `npm run build` green.

### Gen III move-value drift fixes + pool expansion

- **Drift fixes (verified against `pret/pokeruby` `src/data/battle_moves.c`, Serebii Gen III
  AttackDex, Pokémon Database change notes):** five moves carried modern-era values — corrected
  to Gen III: Thunder 110→**120**, Flamethrower 90→**95**, Ice Beam 90→**95**, Surf 90→**95**,
  Lick 30→**20**. Fixed in `src/data/gen3/gen3-moves.json` AND in `GEN3_VALUE_OVERRIDES` in
  `scripts/fetch-gen3-moves.mjs` (with cited comments) so fixes survive regeneration;
  regression guards in `tests/data.test.js`. Categories confirmed correct (type-based split;
  Dragon = Special, Ghost = Physical). **Psybeam's 10% confuse** secondary: RESOLVED in the
  final consistency pass — cataloged `{ kind: 'confusion', chance: 10 }` on the engine's shared
  damaging/confusion branch (verified vs Serebii Gen III AttackDex, Theriodex, Pokémon Database);
  descriptor test in tests/engine.test.js.
- **Pool expansion 9 → 21:** one new species per uncovered type — Lapras #131 (Ice/Water),
  Gengar #94 (Ghost/Poison, **Levitate**), Magneton #82 (Electric), Kadabra #64 (Psychic),
  Machoke #67 (Fighting), Venomoth #49 (Bug), Dragonair #148 (Dragon), Arcanine #59 (Fire),
  Rhydon #112 (Ground/Rock), Aerodactyl #142 (Flying), Kangaskhan #115 (Normal), Vileplume #45
  (Grass). Gen 1 only, no shared evolution lines (test-enforced), every moveset legal at Lv15
  per RSE/FRLG learnsets (level-up ≤15 + TM/HM), all twelve have local front+back BW sprites.
  Dark/Steel stay uncovered by design (no Dark Kanto species; Magneton learns no Steel moves).
- **Nine new catalog moves** (hand-written effects, numbers from the dataset): Fire Blast
  (110/85/5, 10% brn), Gigadrain (75, 50% drain), Psychic (90, 10% SpD↓), Shadow Ball (80,
  20% SpD↓), Iron Tail (100/75, 30% Def↓), Sludge Bomb (90, 30% psn), Silver Wind (60, 10%
  all-stats +1 self), Ice Beam (95, 10% frz), Twister (40, 20% flinch — Dragonair's only
  ≤Lv15 Dragon STAB; Fly-doubling clause deferred with Fly, matching the Gust precedent).
- **Balance:** `strongPicks` reference team (Lapras/Gengar/Arcanine) added to `npm run balance`
  and guarded in `tests/balance.test.js`: 100% at all three encounters (200 seeds), while the
  weak-team floor stays 0% at Brock — curve holds.
- **Test state:** 173 tests / 15 files, all passing; `npm run build` green.
