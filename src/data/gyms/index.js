/**
 * Gym registry (spec §2.1): every shipped gym config is imported and
 * registered here once, at app startup. Views resolve gyms by id through
 * src/state/challenge.js — no gym data is hardcoded in UI components.
 */

import { registerGym } from '../../state/challenge.js';
import pewter from './pewter-gym.json' with { type: 'json' };

export const GYM_IDS = ['pewter'];

let registered = false;

/** Idempotent — safe to call from main.js and from tests. */
export function registerAllGyms() {
  if (registered) return;
  registerGym(pewter);
  registered = true;
}