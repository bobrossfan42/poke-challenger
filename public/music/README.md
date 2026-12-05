# Music drop-ins (never committed)

The audio system (`src/ui/audio.js`) plays looping background tracks from
this folder. **Audio files are not committed to the repository** — supply
your own, for local use only:

| File | Plays during |
| --- | --- |
| `explore.mp3` (or `.ogg` / `.wav`) | Non-battle screens (gym selection, preparation, intermission, results, Pokédex…) |
| `battle.mp3` | Trainer battles — and Gym Leader battles when no `leader` track exists |
| `leader.mp3` | Optional: overrides `battle` for Gym Leader fights |

Resolution order per context: `.mp3` → `.ogg` → `.wav`, then the next
track name in the context's fallback chain (`leader` → `battle`).

Missing files are skipped silently — the game runs fine with zero audio
assets, and the header toggle mutes/unmutes everything.
