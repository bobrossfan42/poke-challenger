/**
 * Battle animation cues (Phase 4.5).
 *
 * Pure translation of engine events into presentation cues. The view
 * consumes cues and applies CSS animation classes to the battle sprites;
 * the engine never waits on the UI (animations are fire-and-forget
 * decoration — the message log and HP state stay the source of truth).
 *
 * Reduced motion: when the user prefers reduced motion, the view skips
 * applying cue classes entirely (and the CSS itself is wrapped in
 * `@media (prefers-reduced-motion: no-preference)` as a second layer).
 */

/**
 * Map one engine event to an animation cue.
 * @param {object} event
 * @returns {{ kind: string, side: 'player'|'opponent', strength?: number }|null}
 */
export function eventToCue(event) {
  switch (event.type) {
    case 'moveUsed':
      return { kind: 'lunge', side: event.side };

    case 'damage': {
      // event.side is the side that TAKES damage.
      const strength = event.effectiveness >= 2 ? 'super' : event.effectiveness < 1 ? 'weak' : 'normal';
      return { kind: 'hit', side: event.side, strength };
    }

    case 'critical':
      return { kind: 'crit', side: event.side };

    case 'faint':
      return { kind: 'faint', side: event.side };

    case 'switch':
      return { kind: 'slideIn', side: event.side };

    case 'heal':
      return { kind: 'heal', side: event.side };

    case 'statusApplied':
      return { kind: 'status', side: event.side };

    case 'sturdy':
      return { kind: 'sturdy', side: event.side };

    default:
      return null;
  }
}

/** True when the environment asks for reduced motion (SSR/test safe). */
export function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** CSS class applied for a cue (kept here so view and CSS stay in sync). */
export function cueClass(cue) {
  const base = `sprite-anim sprite-anim--${cue.kind}`;
  if (cue.kind === 'lunge' || cue.kind === 'slideIn') return `${base} sprite-anim--${cue.side}`;
  if (cue.kind === 'hit' && cue.strength) return `${base} sprite-anim--${cue.strength}`;
  return base;
}

/**
 * How long a cue "owns" before the NEXT cue should start (ms). Cues play
 * strictly in sequence so turns read as exchange-by-exchange instead of
 * both sides animating simultaneously: the faster Pokémon lunges, its
 * impact lands, THEN the slower one reacts/retaliates — mirroring the
 * engine's speed-ordered event stream.
 */
export function cueSpanMs(cue) {
  switch (cue.kind) {
    case 'lunge':
      // Full lunge duration (0.65s): the strike must COMPLETE before the
      // defender's reaction frame — overlapping reads as "both attack at
      // the same time".
      return 660;
    case 'hit':
      if (cue.strength === 'super') return 480;
      if (cue.strength === 'weak') return 360;
      return 420;
    case 'crit':
      return 520;
    case 'faint':
      // The faint animation (0.95s) plus a closing beat — a KO needs
      // room to breathe; rushing it was reads as "the bar never updated".
      return 1000;
    case 'slideIn':
      return 450;
    default:
      return 400; // heal / status / sturdy
  }
}

/**
 * Scene-level ("camera") class for a cue — applied to the whole battle
 * scene so hits carry weight beyond the sprite itself. Returns null for
 * cues that don't shake the camera.
 */
export function sceneCueClass(cue) {
  if (cue.kind === 'hit') {
    return cue.strength === 'super' ? 'scene-anim--shake-hard' : 'scene-anim--shake';
  }
  if (cue.kind === 'crit') return 'scene-anim--shake-hard';
  if (cue.kind === 'sturdy') return 'scene-anim--shake';
  return null;
}