# PokéChallenger — Project Foundation and Development Brief

> **Primary project specification.** Established requirements must not be changed without approval.
> This file is the canonical spec for the project; it is kept in-repo so every development
> session (human or AI assistant) can read the full requirements from disk.

## 1. Project Overview

PokéChallenger is a browser-based Pokémon battle game inspired by Gym challenges from the Generation I–III Pokémon games.

Players select a Gym Challenge, prepare a team of three preconfigured Pokémon, receive a fixed allotment of recovery items, and battle two Gym Trainers before challenging the Gym Leader.

The central gameplay experience revolves around:
- Team composition.
- Pokémon type matchups.
- Move selection.
- Battle strategy.
- Resource management throughout an entire Gym Challenge.

The project combines:
- Generation III battle mechanics based on Pokémon FireRed and LeafGreen.
- Generation V Pokémon Black and White animated sprites.
- The original 151 Pokémon.
- A modern browser-based interface.
- AI-powered custom creature generation within the Pokédex.

This is a standalone, replayable Gym simulator, not a roguelike progression game, MMO or full Pokémon RPG campaign.

Each Gym Challenge is independent. There is no permanent character progression, campaign system or unlock-based progression between challenges.

### Design references and inspiration

PokéChallenger should take inspiration from the gameplay presentation and user experience of PokeRogue, alongside the classic Pokémon Generation I–III games.

Use PokeRogue as a design reference for:
- Clear and intuitive Pokémon battle interfaces (including the classic 2×2 battle-scene layout).
- Team composition and preparation.
- Encounter progression and difficulty pacing.
- Resource management throughout multiple battles.
- Effective presentation of Pokémon sprites, HP, moves and battle information.
- Responsive and accessible gameplay interfaces.

The objective is to identify useful design principles and adapt them to PokéChallenger's specific gameplay structure.

Important distinctions:
- PokéChallenger is a standalone Gym Challenge simulator, not a roguelike.
- Do not implement PokeRogue's permanent progression, unlock systems, randomized run structure or unrelated gameplay mechanics.
- The classic Pokémon Gym experience remains the primary gameplay reference.
- Do not reproduce PokeRogue's branding, proprietary artwork or interface designs directly. Develop an original visual identity and interface appropriate to this project.

## 2. Core Gameplay

### 2.1 Gym Selection

Players select an available Gym Challenge.

Each Gym should have independently configurable:
- Name and type specialization.
- Gym Leader.
- Available Pokémon selection pool.
- Five Gym Trainer encounters.
- Trainer teams and movesets.
- Gym Leader team and moveset.
- Levels and difficulty settings.

Gym data must be modular and data-driven, allowing additional challenges to be introduced without rewriting the battle engine.

The initial development target is one fully playable Gym Challenge.

### 2.2 Preparation Phase

Players select exactly three Pokémon from a curated selection pool.

Each Pokémon has:
- Predetermined level.
- Predetermined battle statistics.
- Predetermined moveset.
- Up to four moves.

Players do not manually level Pokémon or configure IVs and EVs.

Team composition should encourage meaningful decisions based on type advantages, weaknesses, resistances and complementary Pokémon.

A well-selected team with appropriate type advantages should be able to progress through the Gym Trainers without excessive difficulty. The Gym Leader should provide the primary challenge.

### 2.3 Gym Challenge

Each Gym contains three encounters (user-approved revision, playtest phase: the route was
shortened from six to three because the difficulty curve was too punishing):

| Encounter | Opponent | Team size |
|---|---|---|
| 1–2 | Gym Trainers | 1–2 Pokémon each |
| 3 | Gym Leader | Exactly 3 Pokémon |

Trainer difficulty should progressively increase, and the route should field a varied
roster (no species repeated across encounters).

The Gym Leader should provide a meaningful final test of the player's preparation and remaining resources.

### 2.4 Persistent Battle Resources

The player's Pokémon retain their condition throughout the entire challenge.

The following persist between encounters:
- Current HP.
- Remaining PP for every move.
- Persistent status conditions.
- Fainted state.

Fainted Pokémon remain unavailable for the rest of the challenge.

There is no automatic recovery between encounters.

Temporary battle effects, including stat-stage modifications, reset appropriately when an encounter concludes.

Maintain a persistent Gym Challenge state independently of individual trainer battles.

Starting a new challenge initializes a fresh team and inventory.

### 2.5 Recovery Items

Players receive a small, limited supply of recovery items.

Potential items include:
- Potion.
- Super Potion.
- Full Heal.
- Ether.

Item effects must follow Generation III rules.

Inventory persists throughout the challenge and updates whenever an item is used.

Approximately three total consumable item selections per challenge is an initial proposal. Exact quantities, selection rules and usage timing remain open for balancing.

Do not implement unlimited healing or revival mechanics without approval.

## 3. Pokémon Roster and Pokédex

The official roster is restricted to the original 151 Pokémon.

All 151 should eventually be available in the Pokédex, but battle-ready support will expand incrementally.

The Pokédex should provide:
- National Pokédex number and name.
- Types.
- Base statistics.
- Abilities.
- Descriptions.
- Supported moves and learnsets.
- Pokémon sprites.

Include searching by name or number and filtering by type.

### 3.1 Data Sources

PokéAPI: https://pokeapi.co/api/v2/

PokeAPI Sprite Repository: https://github.com/PokeAPI/sprites

Preferred artwork:
- Pokémon Black and White animated front sprites.
- Pokémon Black and White animated back sprites.
- Suitable static fallbacks.

Use FireRed/LeafGreen historical data wherever appropriate.

**Data accuracy is essential.** Do not blindly use modern Pokémon statistics, moves, abilities or battle classifications.

Maintain a normalized local dataset for battle calculations. Separate:
1. General Pokédex information.
2. Historical Generation III battle data.
3. Battle engine data.
4. Sprite references.

The battle engine must not depend on live API requests during combat.

Only Pokémon and moves with validated battle data and implemented mechanics should be selectable in Gym Challenges.

## 4. Battle Engine — Generation III

The battle system must follow Pokémon FireRed and LeafGreen.

The visual presentation may use Generation V sprites, but combat mechanics must remain Generation III.

### 4.1 Battle Format

- Single battles.
- One active Pokémon per side.
- Three Pokémon per team.
- Four moves per Pokémon.
- Turn-based combat.
- Switching.
- Predefined trainer teams.

### 4.2 Supported Mechanics

Implement incrementally.

**Statistics**
- HP, Attack, Defense, Special Attack, Special Defense and Speed.
- Generation III stat calculations.

**Types**
- All 17 Generation III types.
- No Fairy type.
- Type effectiveness, immunities and STAB.

**Physical and Special Classification**

Physical types: Normal, Fighting, Flying, Poison, Ground, Rock, Bug, Ghost and Steel.

Special types: Fire, Water, Grass, Electric, Psychic, Ice, Dragon and Dark.

Classification must be determined by move type, not modern per-move damage classification.

**Damage**
- Generation III damage formula.
- Move power.
- Attacking and defending statistics.
- STAB.
- Type effectiveness.
- Critical hits.
- Random damage variation.
- Applicable move, status and ability modifiers.

**Additional Mechanics**
- Move priority and turn order.
- Speed ties.
- Status conditions.
- Stat-stage modifications.
- Abilities.
- Switching.
- Fainting.
- PP consumption.
- Supported move effects.

The objective is faithful implementation of supported Generation III mechanics, not immediate implementation of every move and ability.

Every available move and ability must have its correct properties and implemented effects. Unsupported mechanics must not be silently approximated.

### 4.3 Battle Engine Architecture

Keep the battle engine independent of the UI.

Separate responsibilities for:
- Statistics.
- Damage calculations.
- Type effectiveness.
- Move resolution.
- Turn order.
- Status processing.
- Ability processing.
- Battle state.
- Gym Challenge state.
- Item handling.
- Victory and defeat detection.

Use injectable randomness for reproducible automated tests.

Opponent AI should use deterministic, rule-based decisions. Generative AI must not control combat calculations or battle outcomes.

## 5. Application Structure

The application must contain three primary pages.

### Login
- Firebase registration and authentication.
- Logout.
- Password reset.
- Authentication persistence.
- Form validation.

### Main Project
Contains:
- Gym Selection.
- Team Preparation.
- Battle Arena.
- Results.
- Pokédex.

These should be separate views within the Main Project page, not additional assignment pages.

### Contact
- Project information.
- Feedback form.
- Validation.
- Navigation.

## 6. Firebase Integration

Firebase Authentication and Firestore are required.

Store authenticated user information:
- UID.
- Email.
- Account creation timestamp.
- Last login timestamp.

Additional data may include:
- Saved teams.
- Battle records.
- Custom Pokédex entries.

Use appropriate Firestore security rules.

Passwords must never be stored in Firestore.

Never expose private credentials or commit environment files containing secrets.

## 7. Hugging Face — Custom Creature Generation

Hugging Face integration is required by the assignment but deferred until the core game is functional.

> **Owner clarification (2026-12-05, verified against the assignment PDF):** the
> assignment requires using at least one HF Space/capability, documenting it (with the
> logo prompts) in the README, and shipping an AI-generated logo — it does NOT require
> in-site integration of a Space API. The logo was generated with the
> Qwen-Image-2.1-Studio Space and ships in `public/`; the README's AI Tooling section
> documents it. The in-Pokédex generator below is therefore optional scope.

The planned feature is a Custom Pokémon Generator within the Pokédex.

Users can:
1. Enter a custom creature description.
2. Generate original Pokémon-inspired artwork using a Hugging Face image-generation capability.
3. View the generated illustration.
4. Save the creation as a personal Pokédex entry.

Custom creatures are visual collectibles only.

They cannot:
- Participate in battles.
- Have functional battle statistics.
- Have movesets.
- Modify the official 151 roster.
- Require battle sprites.

Do not implement an AI Battle Coach.

The specific image-generation service will be selected later.

## 8. Local AI — Custom Pokédex Information

A configurable local AI integration is planned as an additional feature within the Custom Pokémon Generator.

After a creature's artwork has been generated through Hugging Face, users can optionally connect a locally hosted AI inference server to generate additional Pokédex information.

Potential generated information:
- Creature name.
- Species or category.
- Descriptive type labels.
- Pokédex-style description.
- Habitat.
- Personality.
- Optional fictional height and weight.

The local AI should preferably support image inputs so it can interpret the generated artwork alongside the original user description.

### 8.1 Connection Configuration

Keep this integration provider-agnostic.

Users should eventually be able to configure:
- Local server endpoint.
- Model identifier.
- Optional API key.
- Connection testing.

Prefer compatibility with OpenAI-style APIs where possible.

Do not require Ollama specifically. Compatible local inference servers may include llama.cpp, LM Studio, KoboldCPP, Ollama or other suitable services.

The exact provider and implementation will be selected later.

The application must account for endpoint availability, CORS, browser security and the possibility that a user has not started their local server.

All locally generated information is fictional descriptive content. It must not create battle statistics, movesets or functional abilities.

Custom Pokémon remain Pokédex-only collectibles.

## 9. Project Logo — Later Phase

The project requires an AI-generated logo using a free AI tool.

Defer logo generation until the latter development phase.

Use a simple text-based title initially and avoid hardcoding branding throughout the application.

Document the final logo-generation prompt in README.md.

## 10. Technology Stack

Required:
- HTML5.
- CSS3.
- JavaScript.

Preferred:
- Vanilla JavaScript with ES modules.
- Vite.
- Firebase modular JavaScript SDK.
- PokéAPI.
- Vitest for automated testing.

Avoid unnecessary dependencies and large frontend frameworks.

Maintain separation between:
- Application UI.
- Pokémon data.
- Battle engine.
- Gym configuration.
- Persistent challenge state.
- Recovery items.
- Firebase services.
- External APIs.
- AI integrations.

Keep code modular, readable and maintainable.

## 11. Development Workflow and Prompting

Development must be incremental and organized into clearly defined stages.

Do not attempt to build the entire application in one prompt.

Use separate, focused development prompts for major tasks such as:
- Project initialization and architecture.
- Core user interface.
- Pokémon data integration.
- Pokédex implementation.
- Battle engine implementation.
- Gym Challenge functionality.
- Firebase integration.
- Hugging Face integration.
- Local AI integration.
- Testing and finalization.

Each development prompt should:
1. Clearly describe the task and intended outcome.
2. Identify relevant project requirements and constraints.
3. Specify the expected functionality.
4. Include appropriate acceptance criteria.
5. Request testing or verification where applicable.

Use Codex during development as required by the course assignment.

Complete and review each development stage before proceeding to the next.

Preserve important development prompts and document their outcomes for inclusion in README.md.

## 12. Development Roadmap

Development should proceed in distinct stages.

**Phase 1 — Foundation and Core UI**
- Initialize project structure.
- Configure Vite.
- Establish visual design system.
- Build the three required pages.
- Create application navigation.
- Build Gym Selection, Preparation, Battle Arena, Results and Pokédex interfaces.

**Phase 2 — Pokémon Data**
- Integrate PokéAPI.
- Normalize Pokémon data.
- Prepare the original 151 Pokédex.
- Integrate animated sprites.
- Implement search and filtering.
- Establish historical Generation III battle data.

**Phase 3 — Battle Engine**
- Implement statistics and type effectiveness.
- Implement damage calculations.
- Implement turn order.
- Implement supported moves and abilities.
- Implement status conditions.
- Implement switching and fainting.
- Develop automated tests.

**Phase 4 — Gym Challenge System**
- Implement Gym configuration.
- Implement team selection.
- Implement trainer encounters.
- Implement Gym Leader battles.
- Implement persistent resources.
- Implement recovery items.
- Implement challenge results and reset.
- Balance the first complete Gym.

**Phase 5 — Firebase**
- Configure Authentication.
- Implement user records.
- Implement Firestore persistence.
- Configure security rules.
- Owner-approved additions (2026-12-04): persist every finished Gym
  Challenge as a run in the player's history; persist a per-gym badge
  ledger in which victories STACK (beat Brock 55 times and the record
  reads Boulderbadge ×55); surface the badge case and run history in the
  Trainer Account and Results views. Until Firebase config is supplied
  the store is device-local (localStorage) behind one swappable
  interface (`src/state/history.js`); account-scoped sync and
  local→cloud migration are Phase 5 work.

**Phase 6 — AI and Branding**
- Select and integrate Hugging Face image generation.
- Implement Custom Pokémon creation.
- Save generated artwork and Pokédex entries.
- Implement configurable local AI enrichment.
- Generate the project logo.

**Phase 7 — Finalization**
- Refine UI and responsiveness.
- Resolve bugs.
- Complete automated and manual testing.
- Complete documentation.
- Prepare GitHub repository.
- Prepare deployment.
- Record demonstration video.

Do not implement deferred AI or branding features during initial core gameplay development.

## 13. Quality and Balancing Requirements

Prioritize:
- Correctness.
- Maintainability.
- Modular architecture.
- Reusable components.
- Data accuracy.
- Consistent UI.
- Automated testing.
- Responsive design.

Avoid monolithic code, duplicated logic, hardcoded Gym teams in UI components and battle calculations inside DOM event handlers.

Balance the Gym as follows:
- Trainers 1–2: relatively forgiving.
- Gym Leader: primary difficulty spike.

A well-selected team with appropriate type advantages should be capable of clearing the trainer encounters without excessive difficulty.

Verify balancing through repeatable tests and different team combinations.

## 14. Course Assignment Requirements

The final submission must include:

1. Three functioning pages.
2. Firebase Authentication.
3. Firestore user records.
4. At least one useful Hugging Face Space or AI capability.
5. AI-generated project logo using a free tool.
6. Incremental development using separate prompts.
7. Git initialization and regular commits.
8. Public GitHub repository.
9. Complete README.md.
10. Complete project files.
11. MP4 demonstration video no longer than four minutes.

### 14.1 README.md Requirements

The GitHub repository must contain a README.md documenting:
- Project title and developer name.
- Project idea, purpose and the problem it addresses.
- Technologies and tools used.
- Hugging Face Space or AI capability selected and why it was included.
- Prompts used to generate the project logo.
- Important Codex prompts used during each development stage.
- A brief explanation of what each Codex prompt created, changed or helped fix.
- Problems encountered and how they were resolved.
- Ollama information, if used.
- n8n information, if used.
- Clear instructions for configuring and running the project.

Keep the README updated throughout development rather than documenting everything at the end.

### 14.2 GitHub Requirements

- Initialize the repository using Git.
- Create a public GitHub repository.
- Push the completed project.
- Make regular commits throughout development.
- Never commit passwords, API keys, private credentials, Firebase private keys, Hugging Face tokens or `.env` files containing secrets.

### 14.3 Final Submission

The final submission must include:
- Complete project files.
- Working Firebase authentication.
- Working Hugging Face feature.
- Generated project logo.
- Complete README.
- Public GitHub repository link.
- MP4 demonstration video of four minutes or less.

Ollama and n8n are optional. The planned provider-agnostic local AI integration may be used for Custom Pokédex enrichment.

## 15. Development Status Log

- **Phase 1 — Foundation and Core UI:** COMPLETE (three pages, navigation, design system, five Main Project views).
- **Phase 2 — Pokémon Data:** COMPLETE (build-time pipeline: 151-species Pokédex, 353-move Gen III table, local BW animated sprites, integrity tests).
- **Phase 3 — Battle Engine:** COMPLETE (Gen III stats/damage/statuses/turn order/AI/switching/fainting; 60 automated tests passing; headless seeded simulation for balancing).
- **Phase 4 — Gym Challenge System:** COMPLETE (data-driven gym configs with a linear trainer route; persistent challenge state with spec §2.4 persistence rules; Gen III recovery-item engine usable in and out of battle; fully manual engine-driven Battle Arena with mainline message feed, attack animations, and reduced-motion support; seeded balance harness verifying the §13 difficulty curve; mock data retired). 139 automated tests passing.
- **Phases 5–7:** NOT STARTED.
- Battle Arena uses the classic 2×2 battle-scene layout (per user direction referencing PokeRogue presentation).