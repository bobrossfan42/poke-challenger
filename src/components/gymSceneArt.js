/**
 * Gym battle scenery — layered, gym-themed backdrop for the battle arena.
 *
 * One scene per gym specialty; the Pewter (Rock) gym gets a mountainous
 * rocky arena: dusk sky with a low sun glow, three parallax ridge layers,
 * rocky battle platforms under each combatant, drifting dust motes, and a
 * slow mist band. Future gyms add entries to SCENES — the arena asks for
 * `gymSceneArt(specialty)` and gets a backdrop (or null for unknown
 * specialties: scenery is decorative, never a hard requirement).
 *
 * Decorative contract (same rules as all animations):
 * - aria-hidden + pointer-events:none; the engine never waits on it.
 * - Every moving part lives behind prefers-reduced-motion: no-preference
 *   (CSS) or is skipped in JS (parallax via motionOK()).
 * - Looping animations are PHASE-SEEDED from a module epoch with negative
 *   animation-delay: the arena re-renders (and recreates this DOM) on
 *   every state change, and seeding keeps the loops reading continuous
 *   instead of restarting mid-fight.
 */

/** Module epoch: looping animations are seeded against this. */
const SCENE_EPOCH = performance.now();

/** Negative delay that resumes a D-ms loop at its current phase. */
function phaseSeed(durationMs) {
  const elapsed = performance.now() - SCENE_EPOCH;
  const phase = ((elapsed % durationMs) + durationMs) % durationMs;
  return phase === 0 ? '0ms' : `-${Math.round(phase)}ms`;
}

function motionOK() {
  return typeof matchMedia === 'function'
    ? !matchMedia('(prefers-reduced-motion: reduce)').matches
    : true;
}

/* -------------------- rock (Pewter) scene -------------------- */

const RIDGE_FAR =
  'M0,268 L70,196 140,246 225,168 305,238 395,158 470,228 555,178 645,242 725,192 800,258 L800,450 0,450 Z';
const RIDGE_MID =
  'M0,318 L95,252 175,300 265,232 350,296 445,222 530,290 620,240 715,298 800,252 L800,450 0,450 Z';
const RIDGE_NEAR =
  'M0,372 L120,330 235,364 360,322 480,360 600,330 715,362 800,338 L800,450 0,450 Z';

function rockScene() {
  const wrap = document.createElement('div');
  wrap.className = 'battle-scene__scenery';
  wrap.setAttribute('aria-hidden', 'true');

  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 800 450');
  svg.setAttribute('preserveAspectRatio', 'xMidYMax slice');
  svg.setAttribute('class', 'scene-svg');
  svg.innerHTML = `
    <defs>
      <linearGradient id="pbl-sky-rock" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#1c1725"/>
        <stop offset="0.55" stop-color="#332a3c"/>
        <stop offset="0.8" stop-color="#54403c"/>
        <stop offset="1" stop-color="#6e5140"/>
      </linearGradient>
      <radialGradient id="pbl-sun-rock" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="#ffcf9e" stop-opacity="0.5"/>
        <stop offset="0.55" stop-color="#ff9e6e" stop-opacity="0.16"/>
        <stop offset="1" stop-color="#ff9e6e" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="pbl-rocklit-rock" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#5a4a3a"/>
        <stop offset="1" stop-color="#3a2f28"/>
      </linearGradient>
    </defs>

    <rect width="800" height="450" fill="url(#pbl-sky-rock)"/>
    <circle cx="330" cy="252" r="150" fill="url(#pbl-sun-rock)"/>

    <g class="scene-layer" data-depth="3">
      <path d="${RIDGE_FAR}" fill="#332b3d" opacity="0.95"/>
    </g>
    <g class="scene-layer" data-depth="6">
      <path d="${RIDGE_MID}" fill="#2b2337"/>
    </g>
    <g class="scene-mist" data-mist>
      <ellipse cx="240" cy="330" rx="300" ry="26" fill="#c9b8a8" opacity="0.05"/>
      <ellipse cx="600" cy="352" rx="260" ry="22" fill="#c9b8a8" opacity="0.04"/>
    </g>
    <g class="scene-layer" data-depth="10">
      <path d="${RIDGE_NEAR}" fill="#241d2e"/>
      <!-- enemy platform (top-right, under the foe sprite) -->
      <g class="scene-platform">
        <ellipse class="scene-platform-glow" data-glow cx="600" cy="238" rx="128" ry="30"
          fill="#ffcf9e" opacity="0.14"/>
        <ellipse cx="600" cy="244" rx="112" ry="24" fill="url(#pbl-rocklit-rock)"/>
        <ellipse cx="600" cy="252" rx="112" ry="20" fill="#2e2620" opacity="0.55"/>
        <path d="M520,244 l26,-14 30,10 34,-12 30,12" stroke="#6e5a45" stroke-width="2"
          fill="none" opacity="0.5"/>
      </g>
      <!-- player platform (bottom-left, under the lead sprite) -->
      <g class="scene-platform">
        <ellipse class="scene-platform-glow" data-glow cx="185" cy="424" rx="138" ry="32"
          fill="#ffcf9e" opacity="0.14"/>
        <ellipse cx="185" cy="430" rx="122" ry="26" fill="url(#pbl-rocklit-rock)"/>
        <ellipse cx="185" cy="438" rx="122" ry="22" fill="#2e2620" opacity="0.55"/>
        <path d="M95,430 l30,-15 34,11 38,-13 34,12" stroke="#6e5a45" stroke-width="2"
          fill="none" opacity="0.5"/>
      </g>
      <!-- framing boulders -->
      <path d="M0,450 L0,398 Q34,368 74,392 Q104,376 128,402 L138,450 Z" fill="#1d1726"/>
      <path d="M800,450 L800,404 Q768,378 730,398 Q702,384 682,408 L672,450 Z" fill="#1d1726"/>
    </g>
  `;
  wrap.appendChild(svg);

  // Phase-seed the loops that CSS cannot see (motes, mist, platform glow).
  for (const mist of wrap.querySelectorAll('[data-mist]')) {
    mist.style.animationDuration = '46s';
    mist.style.animationDelay = phaseSeed(46_000);
  }
  for (const glow of wrap.querySelectorAll('[data-glow]')) {
    glow.style.animationDuration = '6.5s';
    glow.style.animationDelay = phaseSeed(6_500);
  }

  // Dust motes: HTML overlays (easier to animate independently of the SVG).
  const MOTES = 7;
  for (let i = 0; i < MOTES; i++) {
    const mote = document.createElement('span');
    mote.className = 'scene-mote';
    const dur = 9 + (i % 4) * 2.5; // 9 / 11.5 / 14 / 16.5s
    mote.style.left = `${8 + i * 13}%`;
    mote.style.bottom = `${4 + (i % 3) * 9}%`;
    mote.style.animationDuration = `${dur}s`;
    mote.style.animationDelay = phaseSeed(dur * 1000);
    wrap.appendChild(mote);
  }

  return wrap;
}

const SCENES = { rock: rockScene };

/**
 * Build the backdrop for a gym specialty.
 * @param {string} specialty - e.g. 'rock' (lowercased gym specialty)
 * @returns {HTMLElement|null} null for unknown specialties (decorative only)
 */
export function gymSceneArt(specialty) {
  const build = SCENES[String(specialty ?? '').toLowerCase()];
  return build ? build() : null;
}

/* -------------------- parallax -------------------- */

/** Persistent across scene re-renders so hover depth never snaps to zero. */
let lastParallax = { x: 0, y: 0 };

/**
 * Wire cursor parallax on the depth layers of a scenery element. Layers
 * carry data-depth (px of travel at full cursor deflection); skipped
 * entirely under prefers-reduced-motion.
 */
export function attachSceneParallax(scene, scenery) {
  const layers = [...scenery.querySelectorAll('[data-depth]')];
  if (!layers.length) return;

  const apply = () => {
    for (const layer of layers) {
      const depth = Number(layer.dataset.depth) || 0;
      const x = (lastParallax.x * depth).toFixed(1);
      const y = (lastParallax.y * depth * 0.6).toFixed(1);
      layer.style.transform = `translate(${x}px, ${y}px)`;
    }
  };
  apply(); // restore the persisted offset across re-renders

  if (!motionOK()) return;

  scene.addEventListener('mousemove', (e) => {
    const r = scene.getBoundingClientRect();
    if (!r.width || !r.height) return;
    lastParallax.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    lastParallax.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    apply();
  });
  scene.addEventListener('pointerleave', () => {
    lastParallax.x = 0;
    lastParallax.y = 0;
    apply();
  });
}
