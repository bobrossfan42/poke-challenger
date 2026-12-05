# PokéChallenger

**Developer:** Anthony

A browser-based Pokémon Gym Challenge simulator inspired by Gym challenges from the Generation I–III Pokémon games.

## Project Specification

The full development brief — requirements, gameplay rules, roadmap and course assignment requirements — is maintained in [`docs/PROJECT_SPEC.md`](docs/PROJECT_SPEC.md). **Read that file before any development work on this repository.**

## Project Overview

PokéChallenger is a standalone, replayable Gym simulator. Players select a Gym Challenge, prepare a team of three preconfigured Pokémon, select a limited supply of recovery items, and battle five Gym Trainers before challenging the Gym Leader.

The gameplay centers on:

- Team composition
- Pokémon type matchups
- Move selection
- Battle strategy
- Resource management throughout an entire Gym Challenge

Key features (planned, developed incrementally):

- **Generation III battle mechanics** based on Pokémon FireRed and LeafGreen (type-based physical/special split, no Fairy type).
- **Generation V animated sprites** (Pokémon Black and White) for presentation.
- **The original 151 Pokémon**, with a Pokédex featuring search, type filtering, and AI-powered custom creature generation.
- **Persistent challenge resources** — HP, PP, status conditions, and faints carry between encounters; recovery items are limited.
- **Firebase Authentication and Firestore** for accounts and saved data.

PokéChallenger is not a roguelike or RPG campaign — each Gym Challenge is independent, with no permanent progression between challenges.

## Technologies

- HTML5, CSS3, JavaScript (ES modules)
- [Vite](https://vite.dev/) — development server and build tool
- [Vitest](https://vitest.dev/) — automated testing
- [Firebase](https://firebase.google.com/) — Authentication and Firestore (Phase 5)
- [PokéAPI](https://pokeapi.co/) and [PokeAPI Sprites](https://github.com/PokeAPI/sprites) — Pokémon data and artwork (Phase 2)
- [Qwen-Image-2.1-Studio](https://huggingface.co/spaces/xyzanonimous5/Qwen-Image-2.1-Studio) — Hugging Face Space used to generate the project logo (see AI Tooling below)
- Qwen4-35B-A3B-NVFP4 on the Basalt inference engine — local AI used throughout development (no cloud AI services)
- Pi Harness — lightweight agentic coding harness driving the local model (see AI Tooling below)

## AI Tooling & Assignment Compliance

The course assignment names specific tools; this section documents each requirement,
what was used, and — where a tool was substituted — why.

- **Hugging Face (req 4) & AI-generated logo (req 5):** the Hugging Face Space
  [Qwen-Image-2.1-Studio](https://huggingface.co/spaces/xyzanonimous5/Qwen-Image-2.1-Studio)
  (Qwen-Image image generation) was used to generate the project logo. Reason for
  inclusion: it produces an original emblem expressing the Gym-Challenge concept in a
  single pass, satisfying both “use at least one Hugging Face Space or capability” and
  the “AI-generated logo” requirement with one working capability. The generated
  artwork ships in the repository as `public/poke-challenger-logo.png` (header emblem
  and favicon).
- **Ollama (req 8 — optional):** the assignment adds Ollama only “if an offline
  chatbot or local AI feature is useful”; no in-product offline chatbot fit this
  project, so Ollama was not added. The local-AI need was met throughout development
  with **Qwen4-35B-A3B-NVFP4** served by the **Basalt inference engine** on local
  hardware — chosen over Ollama because Basalt supports the newly released Qwen4
  model and is better optimized for this machine’s VRAM. All development ran on this
  local model; no cloud AI services were used.
- **Codex (req 6) → Pi Harness:** the assignment names Codex as the agentic harness.
  Development began on the Codex free plan; after its limits were reached, work moved
  to the **Pi Harness**, a lightweight agentic coding harness driving the local Qwen4
  model above. Pi fulfills the same requirement — prompt-per-stage agentic development
  instead of one mega-prompt — with the advantage of running entirely on local
  resources (VRAM-friendly). The per-stage record of what each development step
  created, changed, or fixed is the [Development Prompt Log](#development-prompt-log)
  and the [Development Log](#development-log) below.
- **n8n (req 9 — optional):** not used.

## Project Structure

```
src/
  ui/            # Application views (login, gym selection, preparation,
                 #   battle arena, results, Pokédex, contact)
  components/    # Reusable UI components
  data/          # Pokédex, Generation III battle data, gym configs, items
  engine/        # Pure battle engine (UI-independent, injectable randomness)
  state/         # Persistent Gym Challenge state
  services/      # Firebase, external APIs, AI integrations
tests/           # Vitest test suites
```

## Setup Instructions

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS or newer)
- npm

### Getting Started

```bash
# Clone the repository
git clone <repository-url>
cd PokemonBattleLab2

# Install dependencies
npm install

# Start the development server
npm run dev
```

### Other Scripts

```bash
npm run build     # Production build
npm run preview   # Preview the production build
npm test          # Run automated tests once
npm run test:watch  # Run tests in watch mode
```

### Data Pipeline (build-time only)

Pokémon data is fetched and normalized into local datasets — **the app and
battle engine never call external APIs at runtime**:

```bash
npm run data:pokedex     # 151-species Pokédex → src/data/pokedex/pokedex-151.json
npm run data:sprites     # Gen V BW animated sprites → public/sprites/bw/
npm run data:gen3-moves  # Gen III move table → src/data/gen3/gen3-moves.json
```

Sources and historical-accuracy rules:

- **PokéAPI** — species data; FireRed/LeafGreen flavor text preferred; Gen III
  type overrides applied for species retyped in Gen VI (no Fairy type).
- **Pokémon Showdown data (master branch)** — `data/moves.ts` merged with the
  Gen 3 mod (`data/mods/gen3/moves.ts`), which is an override layer with
  Gen III values (e.g. Dig = 60 power in Gen II–III). Gen III membership is
  determined by Gen III learnsets across the Gen I–III roster, not move numbers
  (the national move index is not chronological).
- **PokeAPI/sprites** — Black/White animated front and back sprites, hosted
  locally with a remote fallback.

Data integrity is enforced by `tests/data.test.js`.

## Development Roadmap

1. **Phase 1 — Foundation and Core UI:** project structure, Vite, design system, pages and navigation, views. *(in progress)*
2. **Phase 2 — Pokémon Data:** PokéAPI integration, normalization, 151 Pokédex, sprites, search/filter.
3. **Phase 3 — Battle Engine:** Generation III mechanics with automated tests.
4. **Phase 4 — Gym Challenge System:** gym configuration, encounters, persistent resources, items, balancing.
5. **Phase 5 — Firebase:** authentication, user records, Firestore, security rules.
6. **Phase 6 — AI and Branding:** Hugging Face custom creature generation, local AI enrichment, logo.
7. **Phase 7 — Finalization:** polish, testing, documentation, deployment, demo video.

## Development Log

Prompts used at each development stage and their outcomes are documented here as development progresses. (See course requirements.)

- **Project setup:** Initialized Git, Vite vanilla JavaScript scaffold, Vitest, base project structure, and this README.
- **Phase 1, Step 2 — Core UI:** Built the three pages (Login, Main Project, Contact), hash-based navigation, the "lab console" design system (CSS custom properties, Gen III type colors), and the five Main Project views (Gym Selection, Team Preparation, Battle Arena, Results, Pokédex) using clearly-marked placeholder data. Added unit tests for the router and form validation. Authentication is mocked in-memory until Phase 5 (Firebase); all battle surfaces are presentation-only until Phase 3 (engine).
- **Battle Arena layout:** Rebuilt the Battle Arena as a classic 2×2 battle scene (opponent panel/sprite top row, player back-sprite/panel bottom row, message box, 2×2 move grid with a move-detail panel), inspired by the original Pokémon games and PokeRogue's presentation. Original implementation; sprites use the locally hosted Gen V animated assets. Engine wiring arrives in Phase 3.
- **Phase 2 — Pokémon Data:** Built the build-time data pipeline: normalized 151-species Pokédex (PokéAPI, FireRed/LeafGreen flavor text, Gen III type corrections for Gen VI Fairy retypes), 353-move Generation III move table (Pokémon Showdown base data + Gen 3 override layer, category derived from type, special damage rules captured), and 302 locally hosted animated Black/White sprites with remote fallback. Rewrote the Pokédex view for the full 151 with search, type filter, and a detail panel. Added data integrity tests (20 tests total).
- **Phase 3 — Battle Engine:** Implemented the Generation III battle engine as pure, UI-independent ES modules with fully injectable seeded randomness: Gen III stat formulas with nature modifiers, the verified 17-type effectiveness chart with case-normalized lookups, type-based physical/special split, the full damage formula (burn halving, STAB, effectiveness, ×2 criticals, 85–100% random factor, Levitate immunity, typeless Struggle/confusion rules), status conditions (sleep 1–4 turns, paralysis speed/skip, freeze thaw, 33% confusion self-hit, 1/8 poison and 1/16 burn residuals), ±6 stat stages, a curated ~30-move catalog whose numbers are read from the validated Gen III dataset (unimplemented moves are rejected, never approximated), a deterministic rule-based AI, and the Battle orchestrator (priority/speed turn order, switching, fainting, forced switches, PP consumption, Struggle, victory detection, event sink for UI). Added 47 engine unit tests and 13 headless battle-simulation tests (determinism across seeds, faint/switch, Struggle, status immunity, victory detection). Suite: 60 tests, all passing.
- **Phase 4.1 — Gym Data (Pewter):** Added the first data-driven Gym Challenge config (`src/data/gyms/pewter-gym.json`): a fixed-order linear route of five Gym Trainers followed by Gym Leader Brock (three Pokémon per spec §2.3), a curated 9-species player pool, and a fixed item allotment. Every learnset hand-verified against Bulbapedia/Serebii Generation III tables. Fixed three Generation III move values that the Pokémon Showdown base table had drifted to modern numbers (Tackle 35/95, Bubble 20 power, Vine Whip 35 power). Added gym schema/integrity tests. Also added the trainer-portrait pipeline (`npm run data:trainers`): authentic FireRed/LeafGreen trainer battle sprites from the pret/pokefirered decompilation, resolved class-key-first with a remote fallback and covered by tests.
- **Phase 4.6 — Balance Harness & Mock Retirement (Phase 4 complete):** Added `npm run
  balance` (`scripts/balance.mjs`): a seeded AI-vs-AI harness that replays the whole Pewter
  route and reports win rates/turn counts per encounter for reference teams — verified against
  the spec §13 difficulty curve (forgiving trainers 1–2 → strategic 3–4 → meaningful trainer 5
  → Leader spike). Pewter tuned to hold the curve (Nina and Brock's teams raised; engine JSON
  imports gained Node-compatible `with { type: 'json' }` attributes so the harness runs
  headlessly). Repeatable balance regression tests guard the curve (`tests/balance.test.js`).
  `src/data/mock.js` is **deleted**: Gym Selection and Results are now fully data-driven from
  the gym registry and challenge store (route record, team condition, PP recap, leftover
  items), and the arena controller is identity-checked against the active challenge so a new
  challenge never reuses a stale one. 139 tests total.
- **Phase 4.5 — Battle Environment & Attack Animations:** Added the field-environment pass:
  a two-zone field scene with grounded sprite drop-shadows (reference-screenshot layout), and
  event-driven CSS attack animations — attacker lunge, defender shake (graded by type
  effectiveness), critical-hit flash, faint fade-out, switch slide-in, heal pulse, status tint,
  Sturdy jolt — sequenced off the engine's event stream and fully decorative (the engine never
  waits on the UI). All animation lives behind `prefers-reduced-motion: no-preference` and the
  view also skips queueing timers entirely when reduced motion is requested
  (`src/ui/battleAnimations.js`, pure + tested). The Ether's move choice is now an inline
  picker panel instead of `window.prompt()`.
- **Phase 4.4 — Battle Arena Wiring:** The arena is now fully engine-driven with full-manual
  controls. Added `src/ui/battleController.js` (intro → turn loop → faint handling →
  intermission → route progression, headless and DOM-free) and `src/ui/battleMessages.js`
  (pure event → mainline-style message translation: "It's super effective!", status labels,
  item lines, trainer switch lines). The Battle Arena view renders live trainer portraits with
  intro/defeat dialogue, battle-scene quadrants with BW sprites and live HP bars/status badges,
  a scrolling message log, the 2×2 move grid with live PP and hover details, Switch and Bag
  panels (in-battle item use consumes the turn; Ether prompts for a move), forced-replacement
  flow after faints, an intermission screen with sensible between-battle item uses, and the
  challenge-over summary. Team Preparation now starts a real challenge from the gym registry
  (pool, preconfigured movesets, fixed allotment shown). Also added move display names to the
  dataset pipeline and species/level/types to the engine snapshot. Covered by 18 new tests
  (controller + message feed); 126 total.
- **Phase 4.3 — Recovery Item Engine:** Added `src/engine/items.js` implementing the four
  allotment items with verified Gen III values (Potion 20 HP, Super Potion 50 HP, Full Heal
  curing status **and** confusion — the Gen III behavior — Ether restoring 10 PP to a chosen
  move). Items are real in-combat actions: using one consumes the turn, is ordered by Speed like
  a move, applies to the user's active Pokémon, is not blocked by status conditions (only flinch
  eats it), and depletes a live inventory shared with the challenge store — empty selections fail
  without consuming. Revival mechanics are rejected loudly (spec §2.5). Between encounters, the
  store's `useItemOutsideBattle` heals party members from the same fixed allotment. Added
  `npm run data:items` (PokeAPI sprites → `public/items/`) and `src/data/items.js` with the
  verified FireRed/LeafGreen bag descriptions. Covered by 20 tests.
- **Phase 4.2 — Persistent Challenge State:** Added `src/state/challenge.js`, the persistent Gym Challenge store: validated 3-Pokémon team selection against the gym's curated pool, live combatants whose HP/PP/status/faint state persists between encounters while temporary effects (stat stages, confusion, flinch) reset (spec §2.4), the fixed item allotment with depletion rules (§2.5), and linear route progression from the first Gym Trainer through the Gym Leader to a won/lost verdict. Gym configs register through `src/data/gyms/index.js` at startup — no gym data in UI components. Covered by 14 state tests including a full seeded engine battle recorded back into the challenge.

- **Playtest Polish & Route Revision (post-Phase 4):** Shortened the Pewter route from six encounters to three (user-approved: "two trainers before we fight Brock") — Youngster Milo (Rattata + Pidgey, Lv12) and Lass Dana (Charmander + Eevee, Lv14), then Brock — with no species repeated across encounters (now enforced by a test). Verified and completed Charmander's FRLG moveset: Scratch/Growl (Lv1), Ember (Lv7), **Metal Claw (Lv13)** — the pool's Charmander now carries all four moves it can legitimately know at Lv15, and Dana fields the same set in-battle. Implemented Metal Claw (Steel 50/95/35; 10% chance to raise the USER's Attack — verified against the RSE/E in-game description "A claw attack that may raise the user's ATTACK" plus the PS Gen 3 layer) and Scratch (Normal 40/100/35). Fixed two Gen III fidelity bugs found on the way: Bubble's Speed-drop wrote to an orphaned stat key while `effectiveSpeed` ignored stat stages entirely (Speed stages now affect turn order, as in Gen III), and the engine could not express self-targeting secondary effects. Live-playtest presentation fixes: the trainer banner no longer flips to the next trainer mid-KO-playback (the controller pins the battle's encounter), fainted sprites no longer redisplay between playback frames (faint suppression is per-render, not a timed window), party pokeball pips moved into the trainer banner (shown for every team size), and the bottom battle controls no longer bleed into the action row (separation margin + divider, in-button text wrapping, responsive stacking, full-width open panels). Balance curve re-verified at 400 seeds: trainers 100%/100% (even a weak all-Normal team), Brock 90% for a well-picked team vs 0% for a weak one. Suite: 158 tests, all passing.

- **UI Overhaul — Pass 1 (post-route revision):** Game-like presentation pass across the app. New `src/components/gymBadgeArt.js` renders the Boulder Badge as original inline SVG (stone-silver disc + rock-mountain emblem, keyed by badge name for future gyms) with float + shine-sweep motion. The Gym Selection view is now a themed challenge card: type-gradient banner (rock→ground), Brock's FRLG portrait in a themed frame, animated badge art, route/pool summary, and a full-width CTA (centered continue banner for active challenges). Global chrome: ambient drifting glows, dot-grid texture, gradient buttons/panels with inset highlights and hover lift, gold header seam, accent underlines on nav. View entrance animations are scoped via a `.view--{key}` root class so they never replay on battle-arena re-renders. Move buttons are now type-tinted mainline-style enamel (17 Gen III types via CSS custom property; typeless moves keep the neutral look) — covered by a regression test asserting all four of Bulbasaur's moves come out typed.
- **Between-Battle Screens Polish:** Fleshed out every screen outside the battle scene and gym selection. The intermission is now a two-panel grid — *Tend to your team* (party rows with type badges, status badges, HP bars, and a full PP readout) beside a *Recovery bag* (stock chips with item icons at a glance; every item-use row carries BOTH the item sprite and the target mon's sprite, with the Gen III effect as a chip tooltip). The challenge-over and results screens now stage a victory moment with the earned badge art; the route record colors wins/losses; leftover-item chips carry item icons. Preparation pool cards gained a compact base-stats line (facts only), and entrance animations were scoped to the preparation/results views. Fixed stale route copy that still said "five Gym Trainers" (preparation heading, contact page, and the spec's own overview line — now consistent with the approved three-encounter route). Continue button stays generic ("Face the next trainer →") by design. Three new view tests cover the intermission layout, the won-challenge results screen, and the preparation copy/stats. Suite: 164 tests, all passing.


- **Deployment Order & Item-Sprite Audit:** Party order is now player-controlled. The preparation team slots and the intermission party rows both carry ▲▼ deployment-order controls — slot/row order IS the deployment order (the first healthy Pokémon leads the next battle, per spec §2.4 faint persistence). The store gained a validated `reorderTeam` action (loud rejection of out-of-range indices, spec §4.2), and the controller refuses reorders outside the intermission so a live battle's switch indices can never desync; a test proves the next battle deploys the reordered lead. Every item-reference site was audited for sprites: the gym card's allotment preview now renders sprite-carrying chips instead of raw slugs, alongside the in-battle bag, intermission stock chips and use rows, the preparation allotment panel, and the results leftover-item chips (local PNGs where fetched, PokeAPI sprites CDN fallback otherwise). Seven new tests cover store reordering/validation, the controller phase guard and deploy-order proof, view-level reordering on both screens, and the gym-card chips. Suite: 170 tests, all passing.

- **Gen III Move-Value Drift Fixes:** Audited the validated move dataset against primary sources — the `pret/pokeruby` decompilation's `src/data/battle_moves.c` table, Serebii's Gen III AttackDex, and Pokémon Database's Gen III change notes — and found five moves carrying modern-era values. Corrected to Gen III: Thunder 110→**120**, Flamethrower 90→**95**, Ice Beam 90→**95**, Surf 90→**95**, Lick 30→**20**. The fixes live in `src/data/gen3/gen3-moves.json` and in `GEN3_VALUE_OVERRIDES` in `scripts/fetch-gen3-moves.mjs` (with cited comments) so they survive dataset regeneration, with regression guards in `tests/data.test.js`. Move categories were confirmed correct across the board (Gen III type-based physical/special split — including Dragon = Special and Ghost = Physical).

- **Pewter Pool Expansion (9 → 21 species):** The selection pool now fields one new species per uncovered type: Lapras (Ice/Water), Gengar (Ghost/Poison, with Levitate — Ground immunity, implemented), Magneton (Electric), Kadabra (Psychic), Machoke (Fighting), Venomoth (Bug), Dragonair (Dragon), Arcanine (Fire), Rhydon (Ground/Rock), Aerodactyl (Flying), Kangaskhan (Normal), and Vileplume (Grass). All are Gen 1 / Kanto (#1–#151), no two share an evolution line (test-enforced), every moveset was verified legal at Lv15 against the RSE/FRLG learnsets (level-up ≤15 plus TM/HM), and all twelve have front and back Gen V animated sprites locally. Nine new moves were cataloged with hand-verified Gen III values and effects — Fire Blast (110/85/5, 10% burn), Gigadrain (75, 50% drain), Psychic (90, 10% Sp. Def↓), Shadow Ball (80, 20% Sp. Def↓), Iron Tail (100/75, 30% Def↓), Sludge Bomb (90, 30% poison), Silver Wind (60, 10% all-stats +1), Ice Beam (95, 10% freeze), and Twister (40, 20% flinch — Dragonair's only Lv≤15 Dragon STAB in Gen III besides the Dratini line; its Fly-doubling clause is deferred alongside Fly, matching the Gust precedent). Dark and Steel remain uncovered by design (no Dark-type Kanto species exists, and Magneton — the only Kanto Steel-type — learns no Steel-type moves). The balance harness gained a `strongPicks` reference team (Lapras/Gengar/Arcanine): 100% across all three encounters at 200 seeds, while the weak-team floor stays at 0% at Brock — the difficulty curve holds. Suite: 173 tests, all passing.

- **UI Overhaul — Pass 2 (batch 1): Pokédex, Trainer Account, Contact:** Dedicated visual passes for the three remaining non-battle screens. The Pokédex is now a type-accented directory: every card carries its primary-type accent bar (`--dex-accent`), a hover sprite lift, and a battle-ready status chip; the sticky detail panel is a type-tinted "entry" — halo sprite, text-box-style Pokédex description, and accent-gradient base-stat bars — with a subtle fade on selection. The Trainer Account page gained a segmented Sign In / Register control and a themed auth card (and now hides the confirm-password field until Register is chosen). The Contact page's info/feedback grid is class-based with scoped entrance animations (all gated behind `prefers-reduced-motion`). Six new view tests cover the Pokédex grid/filter/detail, the auth tab behavior and signed-in state, and the contact grid/validation. Suite: 181 tests, all passing.

- **Visual Redesign — "Pokeball Console":** Full visual-identity overhaul at the design-token level. The slate-and-gold "lab console" theme is replaced by a warm charcoal-violet surface palette with a pokeball-red accent, cream text, and mainline-menu roundness (8/12/18px radii). Identity touches: a CSS-drawn pokeball beside the site title, a large faint pokeball watermark anchored in the viewport corner, red-tinted ambient drift glows, a red header seam, and a pokeball favicon (replacing the stock Vite bolt). Semantic decoupling: mid-HP bars and warning notices moved to a dedicated amber `--color-warning` token so caution states never collide with the red accent; party pips are now proper red/band/cream pokeballs. The interactive layer the playtests validated is untouched — hover highlights, lift/glow transitions, entrance animations, type-tinted move buttons, and all 17 canonical Gen III type colors. Also removed the user-drop-in music system per product decision (reverted); the game ships with zero audio assets. Suite: 181 tests, all passing.

- **Battle Scene Pass:** The last screen to receive a dedicated look — the arena is now a proper stage: faint warm stage lights anchor each combatant's zone, the old green field gradient is re-tuned to a warm umber that belongs to the charcoal-violet palette, and soft ground-contact shadows anchor each sprite to the field (fading with the sprite when it faints). The message feed becomes a deep, inset "official" text box; combatant info panels adopt the panel language (gradient surface + inset highlight); the trainer banner carries an accent seam along its lower edge, echoing the header and gym-card seams. Every battle animation, cue-playback rule, and playtest-validated interaction is untouched — the pass is purely presentational. Suite: 181 tests, all passing.
- **Layered Gym Scenery:** The arena now stages fights on a real backdrop. `gymSceneArt.js` builds a per-specialty scene — Pewter's Rock gym gets a mountainous arena: dusk sky with a low sun glow, three parallax ridge layers, rocky battle platforms under each combatant, and framing boulders. Ambient motion: drifting dust motes, a slow mist band, and breathing platform glows — all phase-seeded from a module epoch with negative animation-delay so the loops read continuous despite the arena's frequent re-renders. Cursor parallax shifts the ridge layers by depth (offset persisted across re-renders, skipped under reduced motion), and hit/crit cues burst impact dust at the struck Pokémon's feet. Decorative throughout: the engine never waits on any of it, and unknown gyms simply render without a backdrop. Covered by `tests/gymScene.test.js`.
- **Rebrand — PokéChallenger:** The project is renamed from *Pokemon Battle
  Lab* to **PokéChallenger**, built around challenging gym leaders and earning
  their badges. A new emblem (keyed from a baked-in checkerboard to true
  transparency and trimmed to the mark; 256px PNG) serves as the header
  logo beside the wordmark and as the site favicon, replacing the CSS-drawn
  pokeball and the SVG favicon. Wordmark, footer tagline, page title, meta
  description, package name, and every doc reference are updated; repo URLs
  now point at `poke-challenger`. All branding uses the accented
  **PokéChallenger** (as Pokémon media does).
- **Arena Scenery v2:** The battle backdrop was rebuilt with more depth and
  color: twinkling stars, a breathing sun glow, a rock ledge under the
  enemy's footing, and a foreground shelf with strata, boulder clusters,
  amber crystal clusters (rock-type flavor), dry-grass tufts, and birds
  crossing the sky — every loop phase-seeded like the motes and mist. The
  rocky battle platforms moved out of the SVG into DOM elements inside each
  sprite quadrant sharing the sprite's foot anchor, so platform/sprite
  alignment is structural and can never drift; hovering a combatant warms
  its rock, and clicking any bare spot of the scene kicks up a dust puff.
  Suite: 186 tests, all passing.
- **Arena Polish Pass:** The floor no longer rides combat cues — every
  sprite animation (lunge, shake, crit slam, faint, slide-in, heal, status,
  sturdy jolt) now targets the sprite `<img>` through descendant selectors,
  so platforms, ground shadows, and the backdrop stay planted through
  attacks (source-level guard in `tests/gymScene.test.js`). Backdrop polish:
  organic quadratic-contour ridges, per-layer atmospheric gradient fills,
  a horizon glow pooling behind the far ridge, gradient-softened mist, aerial
  blur on the far layer, tiled rock-grain speckle over shelf and ledge, soft
  amber halos on the crystal glints, and a vignette frame that pulls the eye
  to center stage. Suite: 187 tests, all passing.
- **Challenge History & Badge Ledger (Phase 5 prep):** Finished Gym
  Challenges are now recorded: every run is saved (newest-first, capped),
  and each victory stacks one badge onto a per-gym ledger — beat Brock 55
  times and the case reads Boulderbadge ×55. The Trainer Account page
  shows a badge-case shelf and run history; the Results hero shows the
  running ledger total. The store sits behind one swappable interface
  (`src/state/history.js`): device-local localStorage today, Firebase
  (Auth + Firestore; rules drafted in `firebase/firestore.rules`, config
  template in `.env.example`) in Phase 5. Suite: 195 tests, all passing.
- **Final Consistency Pass:** Nav label aligned to the page it opens ("Login" → "Trainer
  Account"); Psybeam now carries its verified Gen III 10% confuse secondary (catalog
  effect descriptor on the engine's shared damaging/confusion branch, verified against Serebii
  Gen III AttackDex / Theriodex / Pokémon Database); regression tests added for the badge-case
  shelf, run history, and the results ledger line. Suite: 199 tests, all passing.
- **Phase 5 Wiring (gated, dormant until configured):** Firebase SDK behind a config gate —
  drop six `VITE_FIREBASE_*` values into an uncommitted `.env` and the app activates Firebase
  Auth (sign-in / register / password-reset email, mapped error copy) and Firestore-backed
  history (`users/{uid}` ledger + `runs` subcollection, one-time device→cloud migration,
  write-through cache). Without config, behavior is identical to Phase 4 (mock session +
  device-local ledger) and the SDK is never downloaded (lazy chunks). `firebase.json` wires
  Hosting (`dist/`, SPA rewrite, asset cache headers) and the Firestore rules. Suite: 206
  tests (7 new Firebase-layer tests against a mocked SDK), build green.
- **Phase 5 LIVE:** Firebase project `poke-project-6e537` connected — web app registered via
  the CLI, config in the uncommitted `.env`, Email/Password Auth enabled, owner-only Firestore
  rules deployed, and the app hosted at **https://poke-project-6e537.web.app** (smoke-tested:
  root, logo, sprites, SPA rewrite all 200). Sign-in / register / password-reset run against
  Firebase Auth; the badge ledger and run history sync to `users/{uid}` with a one-time
  device→cloud migration on first sign-in. The test suite stays gate-deterministic via
  `tests/setup.js` regardless of local `.env`. Suite: 206 tests.
- **Feedback Form Live + Note Cleanup:** the Contact feedback form now really delivers —
  submissions land in the Firestore `feedback` collection (append-only create rule with
  shape/size checks; reads closed, owner reviews in console). With Firebase unconfigured
  the form says so honestly instead of faking success. Removed the two developer-facing
  blue status notes (auth form, feedback panel). Suite: 209 tests.

## Development Prompt Log

Paraphrased essences of the significant prompts issued to the agentic harness across
development (not verbatim): the phase-driven prompts that ushered in each stage of
change, and the playtest-driven prompts that addressed issues found while playing.
Each entry is followed by what the harness created, changed, or fixed.

### Phase-driven prompts

- **Scaffold (Phase 1).** *Essence:* stand up the three-page app — login, main project,
  contact — with hash routing, shared shell navigation, and client-side validation on a
  common token system.
  *Outcome:* router, shell, and all three pages with validation; the design tokens in
  `base.css` that every later pass reuses.
- **Data pipeline (Phase 2).** *Essence:* build build-time scripts that produce the
  151-species Pokédex dataset, the Gen V animated sprite set, and a Gen III move catalog
  from external sources, with the runtime never calling external APIs.
  *Outcome:* fetch scripts and JSON datasets; sprite, item, and trainer asset trees.
- **Battle engine (Phase 3).** *Essence:* implement Gen III battle mechanics — damage
  formula, type chart, statuses, stat stages, items — verified against external
  references, rejecting unsupported mechanics loudly instead of approximating them.
  *Outcome:* engine modules plus fidelity corrections, including move-value drift fixed
  in the dataset and the pipeline together.
- **Gym Challenge (Phase 4).** *Essence:* build the challenge route — two Gym Trainers,
  then the Leader — with player-controlled deployment order, an animation-gating battle
  controller, and results/badge flow.
  *Outcome:* challenge store, arena and results views, identity-guarded controller.
- **UI overhaul.** *Essence:* restyle the app into one consistent console-like look with
  type-tinted move buttons and between-battle polish; every item reference carries its
  sprite.
  *Outcome:* component CSS overhaul passes; deployment-order controls; item-sprite audit.
- **Arena scenery.** *Essence:* add layered, specialty-keyed gym backdrops with parallax
  and phase-seeded decorative loops; platforms align to sprites by construction and never
  move with cue animations; all motion decorative and reduced-motion aware.
  *Outcome:* the `gymSceneArt` module, DOM platforms inside the sprite quadrants,
  sprite-targeted cue animations with a source-level regression guard.
- **Rebrand & ledger.** *Essence:* rebrand to PokéChallenger with the accented name and
  the AI-generated emblem; add a badge ledger and run-history store behind a swappable
  backend interface.
  *Outcome:* full rebrand sweep, transparent-logo pipeline fix, history store with the
  badge case on the account page.
- **Firebase (Phase 5).** *Essence:* connect Firebase behind a config gate — Auth
  sessions, Firestore-backed history with a one-time device-to-cloud migration,
  owner-only security rules, and a hosted deployment.
  *Outcome:* gated session/history/feedback layers, deployed rules and hosting, and
  mocked-SDK tests covering both gate states.

### Playtest-driven prompts

- **“Platforms don’t sit under the sprites and drift when the scene rescales.”**
  *Outcome:* platforms rebuilt as DOM children of the sprite quadrants — alignment by
  construction, immune to SVG scaling.
- **“The floor and platforms move with the Pokémon during hit and lunge cues.”**
  *Outcome:* cue animations retargeted to the sprite image; platforms, shadows, and
  backdrop stay planted; a source-level guard prevents regression.
- **“The logo renders inside a light box instead of on transparency.”**
  *Outcome:* diagnosed a baked-in checkerboard in the source PNG; alpha-keyed, trimmed,
  and re-emitted a true-transparent logo.
- **“An open tab shows a hybrid of old and new styles and loses the gym card.”**
  *Outcome:* traced to a stale HMR session; the hard-refresh runbook is documented in
  HANDOFF.
- **“The login button renders as an unlabeled nub.”**
  *Outcome:* the submit button carries its label from first render and shares a size row
  with the reset button.
- **“The feedback form claims success but sends nothing.”**
  *Outcome:* real Firestore delivery with an honest unconfigured path; the fake success
  message removed.
- **“A move is missing a verified secondary effect.”** *(Psybeam’s confusion)*
  *Outcome:* verified against four references, wired into the catalog, and pinned by a
  descriptor test.

## Problems Encountered & Solutions

- **Baked-in checkerboard logo:** the “transparent” source PNG carried an opaque
  checkerboard; keyed the border-connected background and re-emitted a truly transparent
  emblem.
- **Platforms drifting from sprites:** SVG aspect-scaling broke guessed platform
  coordinates; platforms were rebuilt as DOM children of the sprite quadrants so alignment
  is by construction.
- **Floor moving with the Pokémon:** cue animations targeted the quadrant that held the
  platforms; every cue was retargeted to the sprite image and pinned by a source-level
  test guard.
- **Move-value drift:** several Gen III move values disagreed with references; fixed in
  the dataset and the fetch pipeline together, with regression guards so regeneration
  preserves the fixes.
- **Stale HMR sessions:** long-open tabs rendered hybrids of old and new styles; diagnosed
  by diffing served stylesheets against source, with a hard-refresh runbook in HANDOFF.
- **Feedback form faking success:** a placeholder submission was replaced with real
  Firestore delivery and an honest unconfigured path.
- **Missing authenticated-user record:** the assignment requires user id, email, and login
  dates in Firestore; a profile record is now written on sign-in (never passwords).
- **Unlabeled login button:** the submit label only existed after a successful sign-in;
  it now renders from first paint in a shared-size action row.
- **Tests leaking ambient config:** real `.env` values reached Vitest and flipped the
  Firebase gate mid-suite; the gate is pinned off in setup and re-pinned in teardown.
- **Tooling gaps on Windows:** no ImageMagick or GitHub CLI on the build box; image work
  went through sharp-cli and repo operations through the GitHub REST API with stored git
  credentials.

## Notes

- Trainer battle portraits are authentic FireRed/LeafGreen assets from the pret/pokefirered decompilation (`graphics/trainers/front_pics/`), fetched at build time via `npm run data:trainers` — same fan-archived-asset category as the Black/White Pokémon sprites. All Pokémon/trainer artwork belongs to Nintendo/Game Freak; used here for an educational course project.
- Environment files (`.env*`) contain secrets and are never committed. See `.gitignore`.
- The project logo will be AI-generated in a later phase; the generation prompt will be documented here when created.