# Pokemon Battle Lab

**Developer:** Anthony

A browser-based Pokémon Gym Challenge simulator inspired by Gym challenges from the Generation I–III Pokémon games.

## Project Overview

Pokemon Battle Lab is a standalone, replayable Gym simulator. Players select a Gym Challenge, prepare a team of three preconfigured Pokémon, select a limited supply of recovery items, and battle five Gym Trainers before challenging the Gym Leader.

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

Pokemon Battle Lab is not a roguelike or RPG campaign — each Gym Challenge is independent, with no permanent progression between challenges.

## Technologies

- HTML5, CSS3, JavaScript (ES modules)
- [Vite](https://vite.dev/) — development server and build tool
- [Vitest](https://vitest.dev/) — automated testing
- [Firebase](https://firebase.google.com/) — Authentication and Firestore (Phase 5)
- [PokéAPI](https://pokeapi.co/) and [PokeAPI Sprites](https://github.com/PokeAPI/sprites) — Pokémon data and artwork (Phase 2)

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

## Notes

- Environment files (`.env*`) contain secrets and are never committed. See `.gitignore`.
- The project logo will be AI-generated in a later phase; the generation prompt will be documented here when created.