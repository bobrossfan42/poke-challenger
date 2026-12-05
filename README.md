# PokéChallenger

**Student:** Anthony Huang  
**Live demo:** https://poke-project-6e537.web.app · **Repository:** https://github.com/bobrossfan42/poke-challenger

A browser-based Pokémon Gym Challenge simulator: pick a Gym, prepare a team of three,
manage a limited supply of recovery items, and battle two Gym Trainers before challenging
the Gym Leader for their badge.

## Project Overview

PokéChallenger is a standalone, replayable Gym simulator built on **Generation III
(FireRed/LeafGreen) battle mechanics**, **Generation V (Black/White) animated sprites**,
and the **original 151 Pokémon**. It solves the problem of experiencing a faithful,
self-contained Gym Challenge in the browser: no installs, no ROMs, no emulator — a
complete route from team preparation to badge award.

Gameplay centers on team composition, type matchups, move selection, battle strategy, and
resource management across an entire challenge. Key features:

- Gen III battle rules (type-based physical/special split, no Fairy type), verified
  against primary sources
- Persistent challenge resources — HP, PP, status, and faints carry between encounters;
  recovery items are limited
- Player-controlled deployment order and a fixed recovery-item allotment per challenge
- Pokédex with search and type filtering across all 151 species
- Firebase Authentication and Firestore: accounts plus per-user badge ledger and run
  history synced across devices
- A badge ledger where victories stack (the Brock ×55 case) and a running challenge
  history

Each Gym Challenge is independent — no permanent progression between challenges. The app
is verified by 210 automated tests.

## Assignment Requirements

- **1. Three pages** — Login (Trainer Account), Main Project (Gym Selection, Team
  Preparation, Battle Arena, Results, Pokédex), and Contact ✓
- **2. Firebase Authentication** — account creation, sign-in, password reset; live on the
  demo URL above ✓
- **3. Save user information** — Firestore `users/{uid}` records the user id (document
  id), email, and first/last login dates; passwords are never stored ✓
- **4. Hugging Face** — the Qwen-Image-2.1-Studio Space generated the project logo; see
  AI Tooling for the reason ✓
- **5. AI-generated logo** — shipped as `public/poke-challenger-logo.png`; the generation
  prompt is recorded verbatim in AI Tooling ✓
- **6. Agentic harness (Codex)** — development ran on the Pi Harness with local Qwen4
  after Codex free-plan limits; rationale in AI Tooling, per-stage prompt record in the
  Development Prompt Log ✓
- **7. Git and GitHub** — public repository with regular commits; no secrets, tokens, or
  `.env` files committed ✓
- **8. Ollama (optional)** — not used; the local-AI need is met by Qwen4 on the Basalt
  engine (AI Tooling) ✓
- **9. n8n (optional)** — not used ✓
- **README requirements** — title and student name, idea and problem solved, tools list,
  HF Space and reason, logo prompts, per-stage prompts with outcomes, problems and
  solutions, Ollama/n8n information, and run instructions: all in this file ✓
- **Submission requirements** — complete project files ✓ · working Firebase login ✓ ·
  working Hugging Face feature (logo generation) ✓ · logo generated ✓ · this README ✓ ·
  public repository link ✓ · demo video (≤4 min mp4): in progress, final phase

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
  - Logo generation prompt (verbatim, as entered in the Space):

    ```text
    Create a premium, icon-only logo for PokéChallenger, a Pokémon Gym challenge simulator.
    Feature a symmetrical, geometric Gym Badge-inspired crest with a subtle Poké Ball motif,
    symbolizing competition, achievement, and adventure.
    Use deep blue, vibrant red, white, and subtle gold accents. Bold shapes, crisp
    vector-style outlines, subtle gradients, and a polished modern Pokémon-inspired aesthetic.
    Centered composition, square 1:1 format, transparent background, recognizable at small
    sizes.
    No text, letters, numbers, wordmarks, taglines, mockups, watermarks, or unnecessary
    decorations.
    ```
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

## Technologies

- HTML5, CSS3, JavaScript (ES modules)
- [Vite](https://vite.dev/) — development server and build tool
- [Vitest](https://vitest.dev/) — automated testing
- [Firebase](https://firebase.google.com/) — Authentication and Firestore
- [PokéAPI](https://pokeapi.co/) and [PokeAPI Sprites](https://github.com/PokeAPI/sprites) — build-time data sources
- [Qwen-Image-2.1-Studio](https://huggingface.co/spaces/xyzanonimous5/Qwen-Image-2.1-Studio) — Hugging Face Space used to generate the project logo
- Qwen4-35B-A3B-NVFP4 on the Basalt inference engine — local AI used throughout development
- Pi Harness — agentic coding harness driving the local model

## Project Structure

```
src/
  ui/            # Application views (login, gym selection, preparation,
                 #   battle arena, results, Pokédex, contact)
  components/    # Reusable UI components
  data/          # Pokédex, Generation III battle data, gym configs, items
  engine/        # Pure battle engine (UI-independent, injectable randomness)
  state/         # Persistent Gym Challenge state and history store
tests/           # Vitest test suites
firebase/        # Firestore security rules
```

## Setup Instructions

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS or newer)
- npm

### Getting Started

```bash
git clone https://github.com/bobrossfan42/poke-challenger.git
cd poke-challenger
npm install
npm run dev
```

### Other scripts

```bash
npm run build       # Production build
npm run preview     # Preview the production build
npm test            # Run automated tests once
npm run test:watch  # Run tests in watch mode
```

### Data pipeline (build-time only)

All Pokémon data is fetched and normalized into local datasets at build time; **the app
and battle engine never call external APIs at runtime**:

```bash
npm run data:pokedex     # 151-species Pokédex
npm run data:sprites     # Gen V BW animated sprites
npm run data:gen3-moves  # Gen III move table
npm run data:items       # Recovery-item sprites
npm run data:trainers    # FRLG trainer portraits
```

Sources: PokéAPI (species data, FireRed/LeafGreen flavor text, Gen III type corrections),
Pokémon Showdown data with the Gen 3 mod layer (move values), and PokeAPI/sprites plus
the pret/pokefirered decompilation (BW sprites, FRLG trainer portraits). Fidelity fixes
and dataset integrity are guarded by `tests/data.test.js`.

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

## Development Log

One entry per completed development stage, chronological (course requirement).

- **Project setup:** Git, Vite vanilla-JavaScript scaffold, Vitest, base structure, README.
- **Phase 1 — Core UI:** three pages, hash routing, console design system, five Main
  Project views, router and validation tests.
- **Battle Arena layout:** classic 2×2 battle-scene rebuild (panels, sprites, message
  box, move grid with detail panel).
- **Phase 2 — Pokémon data:** build-time pipeline producing the 151-species Pokédex,
  353-move Gen III table, and 302 locally hosted BW sprites; Pokédex view with search and
  type filter; data-integrity tests.
- **Phase 3 — Battle engine:** pure Gen III engine — stat formulas, verified type chart,
  damage formula, statuses, stat stages, curated move catalog, deterministic AI, battle
  orchestrator; 60 tests.
- **Phase 4.1 — Gym data:** Pewter Gym config (linear route, curated pool, fixed
  allotment), hand-verified learnsets, trainer-portrait pipeline; three Gen III move
  values corrected.
- **Phase 4.2 — Persistent state:** challenge store with validated team selection,
  cross-encounter resource persistence, allotment depletion, route progression; 14 tests.
- **Phase 4.3 — Recovery items:** four allotment items with verified Gen III behavior as
  real in-combat actions; out-of-battle healing from the same allotment; 20 tests.
- **Phase 4.4 — Arena wiring:** engine-driven battle controller and mainline-style
  message feed; portraits, live HP bars, move grid, bag/switch panels, intermissions;
  18 tests.
- **Phase 4.5 — Attack animations:** event-driven decorative attack cues (lunge, shake,
  crit, faint, switch, heal, status, Sturdy), all behind reduced-motion gating.
- **Phase 4.6 — Balance harness:** seeded AI-vs-AI route replay against the spec
  difficulty curve; mock data deleted; 139 tests.
- **Route revision & playtest polish:** route shortened to two trainers plus Brock;
  Charmander moveset completed; Metal Claw and Scratch implemented; Speed-stage fidelity
  fix; live-playtest presentation fixes; 158 tests.
- **UI overhaul pass 1:** badge artwork, themed gym card, global chrome, type-tinted move
  buttons.
- **Between-battle polish:** intermission two-panel grid, results victory staging, pool
  stat lines; stale route copy corrected; 164 tests.
- **Deployment order & item-sprite audit:** player-controlled party order with a validated
  reorder action; every item reference carries its sprite; 170 tests.
- **Gen III move-value drift fixes:** five moves corrected to Gen III values in dataset
  and pipeline, with regeneration guards.
- **Pewter pool expansion (9 → 21):** one species per uncovered type, no shared evolution
  lines; nine new hand-verified moves; balance curve re-verified; 173 tests.
- **UI overhaul pass 2:** type-accented Pokédex directory, themed auth card, contact
  grid; 181 tests.
- **Pokeball Console redesign:** token-level palette and identity overhaul; caution states
  decoupled from the accent; zero audio assets; 181 tests.
- **Battle Scene Pass:** stage lighting, ground shadows, inset message box, panel
  language — presentational only; 181 tests.
- **Layered gym scenery:** specialty-keyed backdrops with parallax ridges and phase-seeded
  decorative loops; unknown gyms fall back gracefully.
- **Rebrand — PokéChallenger:** accented wordmark, AI-generated emblem as logo and
  favicon, full documentation sweep.
- **Arena scenery v2:** deeper backdrops; battle platforms rebuilt as DOM children of
  sprite quadrants for structural alignment; 186 tests.
- **Arena polish pass:** floor decoupled from combat cues (sprite-targeted animations)
  with a source-level guard; 187 tests.
- **Challenge history & badge ledger:** every finished run recorded; per-gym stacking
  badge ledger; badge case and history on the account page; swappable store interface;
  195 tests.
- **Final consistency pass:** nav label alignment, Psybeam confuse fidelity, regression
  tests for the new UI; 199 tests.
- **Phase 5 wiring (gated):** Firebase behind a config gate — Auth sessions,
  Firestore-backed history with one-time device-to-cloud migration, rules, hosting
  config; 206 tests.
- **Phase 5 live:** project connected, Email/Password Auth enabled, owner-only rules and
  Hosting deployed, smoke-tested end to end.
- **Feedback form live:** Firestore-backed delivery with an honest unconfigured path;
  developer-facing status notes removed; 209 tests.
- **Assignment compliance pass:** Firestore user-record requirement (id, email, login
  dates), AI Tooling documentation, Development Prompt Log, and Problems list added;
  210 tests.

## Notes

- Trainer battle portraits are authentic FireRed/LeafGreen assets from the
  pret/pokefirered decompilation (`graphics/trainers/front_pics/`), fetched at build
  time — the same fan-archived-asset category as the Black/White Pokémon sprites. All
  Pokémon and trainer artwork belongs to Nintendo/Game Freak; used here for an
  educational course project.
- Environment files (`.env*`) contain secrets and are never committed; see `.gitignore`.
- The full development brief, gameplay rules, and course-assignment requirements live in
  [`docs/PROJECT_SPEC.md`](docs/PROJECT_SPEC.md).
