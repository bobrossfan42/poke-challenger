/**
 * Background-music player — context-driven looping tracks with graceful
 * fallback and strict optionality.
 *
 * Tracks live in `public/music/` and are NEVER committed (copyright — see
 * public/music/README.md). Each context resolves to the first track file
 * that exists (mp3 → ogg → wav, then the next track name in the context's
 * fallback chain); missing files are skipped silently, so the game runs
 * fine with zero audio assets.
 *
 * Browser autoplay policy: playback is attempted on context change, but
 * browsers block sound before the first user gesture — the player
 * transparently re-tries on the first pointerdown/keydown. The header
 * toggle mutes/unmutes; that choice persists in localStorage.
 *
 * Like animations, music is purely decorative: the engine and controller
 * never wait on this module. Every method is safe to call before a user
 * gesture, while muted, or when no audio support exists at all.
 */

/** Context → ordered track base names (first resolvable one wins). */
const TRACK_CANDIDATES = {
  explore: ['explore'],
  battle: ['battle'],
  leader: ['leader', 'battle'], // Gym Leader theme falls back to the battle track
};

const EXTENSIONS = ['mp3', 'ogg', 'wav'];
const STORAGE_KEY = 'pbl-music-muted';
const VOLUME = 0.55;

const defaultResolveSrc = (base, ext) => `/music/${base}.${ext}`;

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // privacy mode / blocked storage — mute state just won't persist
  }
}

/**
 * Build an audio player. All collaborators are injectable for tests;
 * the production singleton below uses the real Audio element,
 * localStorage, and /music/ URLs.
 *
 * @param {object} [options]
 * @param {() => (AudioEventTarget|null)} [options.makeAudio]
 * @param {{ getItem: (k: string) => string|null, setItem: (k: string, v: string) => void }|null} [options.storage]
 * @param {(base: string, ext: string) => string} [options.resolveSrc]
 */
export function createAudioPlayer(options = {}) {
  const makeAudio =
    options.makeAudio ?? (() => (typeof Audio === 'function' ? new Audio() : null));
  const storage = options.storage !== undefined ? options.storage : defaultStorage();
  const resolveSrc = options.resolveSrc ?? defaultResolveSrc;

  let audio = null;
  let context = null;
  let chain = [];
  let chainIndex = 0;
  let loadedUrl = null;
  let unlockArmed = false;
  let muted = storage?.getItem(STORAGE_KEY) === '1';

  function getAudio() {
    if (!audio) {
      audio = makeAudio();
      if (!audio) return null;
      audio.loop = true;
      audio.volume = VOLUME;
      audio.addEventListener('error', handleLoadError);
    }
    return audio;
  }

  function buildChain(contextName) {
    const out = [];
    for (const base of TRACK_CANDIDATES[contextName]) {
      for (const ext of EXTENSIONS) {
        out.push({ base, ext, url: resolveSrc(base, ext) });
      }
    }
    return out;
  }

  /** The current candidate file failed to load (missing/undecodable): advance. */
  function handleLoadError() {
    chainIndex++;
    loadCandidate();
  }

  function loadCandidate() {
    if (!audio || !context || muted) return;
    if (chainIndex >= chain.length) {
      // Nothing exists for this context — silence, not an error.
      audio.pause();
      audio.removeAttribute?.('src');
      loadedUrl = null;
      return;
    }
    const { url } = chain[chainIndex];
    if (url === loadedUrl && !audio.paused) return; // already playing this one
    loadedUrl = url;
    audio.src = url;
    let p;
    try {
      p = audio.play();
    } catch {
      armUnlock(); // synchronous refusal (rare) — retry after a gesture
      return;
    }
    if (p && typeof p.catch === 'function') {
      p.catch(() => armUnlock()); // autoplay blocked — retry after a gesture
    }
  }

  function attemptPlay() {
    const el = getAudio();
    if (!el || !context || muted) return;
    chain = buildChain(context);
    chainIndex = 0;
    loadCandidate();
  }

  /** Retry playback on the first user gesture (autoplay-policy unlock). */
  function armUnlock() {
    if (unlockArmed || typeof document === 'undefined') return;
    unlockArmed = true;
    const resume = () => {
      document.removeEventListener('pointerdown', resume, true);
      document.removeEventListener('keydown', resume, true);
      unlockArmed = false;
      if (muted || !audio || !audio.src) return;
      try {
        const p = audio.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {
        /* still blocked — the next gesture will retry via toggleMute */
      }
    };
    document.addEventListener('pointerdown', resume, true);
    document.addEventListener('keydown', resume, true);
  }

  return {
    /**
     * Switch the active music context. Unknown contexts are rejected loudly
     * (spec §4.2 spirit — never silently approximate).
     * @param {'explore'|'battle'|'leader'} name
     */
    setContext(name) {
      if (!(name in TRACK_CANDIDATES)) {
        throw new Error(
          `Unknown music context "${name}" (expected one of ${Object.keys(TRACK_CANDIDATES).join(', ')})`,
        );
      }
      context = name;
      attemptPlay();
    },

    currentContext() {
      return context;
    },

    isMuted() {
      return muted;
    },

    /** Flip mute; persists the choice. Returns the new muted state. */
    toggleMute() {
      muted = !muted;
      storage?.setItem(STORAGE_KEY, muted ? '1' : '0');
      if (muted) {
        audio?.pause();
      } else if (context) {
        attemptPlay(); // resume whatever the current context wants
      }
      return muted;
    },

    /** Introspection hook for tests/debugging. */
    _debug() {
      return { context, chainIndex, chain: chain.map((c) => c.url), loadedUrl, muted };
    },
  };
}

/** Production singleton — creates no element until first use. */
export const music = createAudioPlayer();
