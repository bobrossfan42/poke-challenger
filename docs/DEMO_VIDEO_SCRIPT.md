# PokéChallenger — Demo Video Script

**Target runtime:** ~3:30 (hard cap 4:00 — the course system may reject longer uploads)
**Format:** mp4 (H.264), 1920×1080 or 1280×720, browser at 100–110% zoom, bookmarks bar hidden
**Recording:** Windows Game Bar (Win+G) or OBS; record per-segment and stitch, or one take per shot
**Live site:** https://poke-project-6e537.web.app · Repo: https://github.com/bobrossfan42/poke-challenger

Narration below is written to be read aloud at a relaxed pace (~150 words/minute).
Total narration ≈ 525 words ≈ 3:30 with pauses.

---

## Shot 1 — Cold open (0:00–0:15)

**On screen:** live site loads: header wordmark + AI-generated logo, nav bar; gym-selection card visible.
**Narration:**
"This is PokéChallenger — a browser-based Pokémon Gym Challenge simulator. It runs Generation III battle mechanics with Generation V animated sprites, and it needs no install, no ROM, and no emulator: open the URL, challenge a gym, earn the badge."
**Proves:** title, idea, problem solved (requirement: project explanation).

## Shot 2 — Trainer Account & Firebase auth (0:15–0:45)

**On screen:** navigate to Trainer Account. Switch to Register tab; create a demo account (e.g. `demo@pokechallenger.dev`); signed-in panel appears; scroll to the badge case + run history; click "Forgot password?" to show the reset hook.
**Narration:**
"Accounts run on Firebase Authentication: register, sign in, request a password reset. On sign-in, Firestore stores a record of the authenticated user — user id, email, and login dates — never passwords. The badge case and run history live in that same Firestore document, so they follow the account across devices; a device-local ledger migrates to the cloud once, on first sign-in."
**Proves:** req 2 (Firebase Auth), req 3 (user records), live feature.

## Shot 3 — Gym selection & team preparation (0:45–1:15)

**On screen:** gym card (Brock portrait, badge art, route summary) → start challenge → Team Preparation: pool cards with stats, drag/arrow deployment-order controls, recovery-item allotment with item sprites; start the route.
**Narration:**
"Each Gym Challenge is a self-contained route: two Gym Trainers, then the Gym Leader. You prepare a team of three from a curated pool, set the deployment order yourself, and choose a limited supply of recovery items — Potion, Super Potion, Full Heal, and Ether. Those resources persist across every battle in the route: HP, PP, status, and faints carry over, exactly like a real gym challenge."
**Proves:** gameplay loop, persistent resources, player-controlled order.

## Shot 4 — Battle arena (1:15–2:15)

**On screen:** encounter intro (trainer portrait + dialogue); message box; 2×2 move grid with type-tinted buttons and live PP; play one exchange: use a damaging move (show effectiveness message), use an item from the bag (turn consumed), take a hit (animation), KO an opponent (faint animation + forced switch if applicable); intermission screen with party status and bag.
**Narration:**
"Battles follow the FireRed and LeafGreen rules: the seventeen-type effectiveness chart, the type-based physical and special split, STAB, burn halving, status conditions, and stat stages — all verified against primary sources, and unsupported mechanics are rejected rather than faked. Using an item consumes your turn and is ordered by Speed. Animations are purely decorative: the engine never waits on them, and everything respects reduced-motion preferences. Between battles you tend your team and manage the same limited bag."
**Proves:** engine fidelity, item rules, decorative-animation discipline.

## Shot 5 — Results & badge ledger (2:15–2:40)

**On screen:** finish (or simulate) the route to the Results hero: earned Boulder Badge art + ledger line ("×N from Brock's gym so far"); open Trainer Account to show the badge-case shelf and newest-first run history.
**Narration:**
"Finish the route and the results screen stages the moment: the badge, the route record, and the running ledger. Victories stack — beat Brock fifty-five times and the case reads fifty-five badges — and every finished challenge is recorded in your history, synced to your account."
**Proves:** badge ledger, history, persistence.

## Shot 6 — Pokédex & feedback (2:40–3:00)

**On screen:** Pokédex: type filter + search, select a species (detail panel: sprite, description, stat bars); Contact page: submit one feedback message (success line appears).
**Narration:**
"The Pokédex covers the original one hundred fifty-one species with search and type filtering. All Pokémon data is fetched at build time into local datasets — the app and battle engine never call external APIs at runtime — and integrity is guarded by the test suite. The contact page's feedback form delivers straight to Firestore."
**Proves:** Pokédex feature, data pipeline, working feedback delivery.

## Shot 7 — AI tooling & close (3:00–3:30)

**On screen:** README scrolled to the AI Tooling section (logo prompt visible, substitution rationale); the logo file itself; end card with repo URL.
**Narration:**
"The logo was generated with the Qwen-Image-2.1-Studio Space on Hugging Face, and the prompt is documented in the README. Development itself ran on local AI: Qwen4-35B-A3B-NVFP4 on the Basalt inference engine, driven through the Pi Harness — a lightweight agentic harness that replaced Codex after its free-plan limits — with every development stage prompted separately and logged. Two hundred ten automated tests guard the engine, data, and interface. PokéChallenger: challenge the gym, earn the badge."
**Proves:** req 4 (HF Space + reason), req 5 (AI logo), req 6 (harness + prompt log), testing.

---

## Production & export checklist

- [ ] Demo account registered once before recording (Shot 2 shows the signed-in result, not the typing)
- [ ] Browser zoom 100–110%, bookmarks bar hidden, notifications off, dark theme (site default)
- [ ] Cursor moves slow; pause ~1s after every click so viewers can follow
- [ ] Record per shot; stitch in any free editor (Clipchamp, Shotcut); trim dead air
- [ ] Export mp4 (H.264), verify runtime ≤ 3:45, verify audio present and clear
- [ ] Final line on screen: repo URL + live URL
- [ ] If the live demo hiccups mid-take, fall back to a pre-recorded segment + on-screen caption
