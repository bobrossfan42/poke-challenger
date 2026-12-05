/**
 * @vitest-environment happy-dom
 *
 * Gym scenery component (src/components/gymSceneArt.js): the rock scene's
 * structure, phase-seeded loops, graceful null for unknown specialties,
 * and cursor parallax. happy-dom has no layout engine, so the parallax
 * test stubs getBoundingClientRect to give the scene a measurable box.
 */

import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import {
  gymSceneArt,
  attachSceneParallax,
  attachSceneClickDust,
} from '../src/components/gymSceneArt.js';

describe('gymSceneArt', () => {
  it('builds the rock scene with layered depth, platforms, mist, and motes', () => {
    const scenery = gymSceneArt('rock');
    expect(scenery).toBeTruthy();
    expect(scenery.getAttribute('aria-hidden')).toBe('true');
    expect(scenery.querySelector('.scene-svg')).toBeTruthy();

    // Three parallax ridge layers + mist band + sky life (stars, birds,
    // crystals). Battle platforms live in the sprite quadrants, NOT here.
    expect(scenery.querySelectorAll('.scene-layer[data-depth]')).toHaveLength(3);
    expect(scenery.querySelector('[data-mist]')).toBeTruthy();
    expect(scenery.querySelectorAll('.scene-star')).toHaveLength(6);
    expect(scenery.querySelector('[data-birds]')).toBeTruthy();
    expect(scenery.querySelectorAll('.scene-crystal-glow')).toHaveLength(3);
    expect(scenery.querySelector('.scene-platform')).toBeNull();
    // Polish pass: vignette frame + rock-grain pattern over the shelf.
    expect(scenery.querySelector('rect[fill="url(#pbl-vignette-rock)"]')).toBeTruthy();
    expect(scenery.querySelector('pattern#pbl-grain-rock')).toBeTruthy();

    // Seven dust motes, each phase-seeded with a valid (possibly zero) delay.
    const motes = [...scenery.querySelectorAll('.scene-mote')];
    expect(motes).toHaveLength(7);
    for (const mote of motes) {
      expect(mote.style.animationDuration).toMatch(/^\d+(\.\d+)?s$/);
      expect(mote.style.animationDelay).toMatch(/^-?\d+ms$/);
    }
  });

  it('returns null for unknown specialties (decorative, never required)', () => {
    expect(gymSceneArt('fire')).toBeNull();
    expect(gymSceneArt('')).toBeNull();
    expect(gymSceneArt(undefined)).toBeNull();
  });
});

describe('floor decoupling (source-level CSS guards)', () => {
  // happy-dom does not load the app stylesheet, so guard the convention at
  // the source: cue classes live on the quadrant, but every animation must
  // target the sprite <img> so platforms and floor never ride a lunge.
  const css = readFileSync('src/styles/components.css', 'utf8');

  it('targets cue animations at the sprite, not the quadrant', () => {
    expect(css).toMatch(/\.sprite-anim--lunge\.sprite-anim--player \.battle-sprite \{/);
    expect(css).toMatch(/\.sprite-anim--hit \.battle-sprite \{/);
    expect(css).toMatch(/\.sprite-anim--faint \.battle-sprite \{/);
    expect(css).toMatch(/\.sprite-anim--sturdy \.battle-sprite \{/);
    // No bare quadrant-targeted animation rules may remain.
    expect(css).not.toMatch(/\.sprite-anim--lunge\.sprite-anim--player \{/);
    expect(css).not.toMatch(/\.sprite-anim--hit \{/);
    expect(css).not.toMatch(/\.sprite-anim--faint \{/);
    expect(css).not.toMatch(/\.sprite-anim--sturdy \{/);
  });
});

describe('scene parallax', () => {
  it('shifts depth layers on cursor move, most for the nearest layer', () => {
    const scenery = gymSceneArt('rock');
    const scene = document.createElement('div');
    scene.appendChild(scenery);
    document.body.appendChild(scene);
    // happy-dom does no layout: give the scene a measurable box.
    scene.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 400,
      height: 200,
      right: 400,
      bottom: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    attachSceneParallax(scene, scenery);
    const layers = [...scenery.querySelectorAll('.scene-layer[data-depth]')];
    const far = layers.find((l) => l.dataset.depth === '3');
    const near = layers.find((l) => l.dataset.depth === '10');

    // Cursor at the top-left corner: every layer offsets, near more than far.
    scene.dispatchEvent(
      new MouseEvent('mousemove', { clientX: 0, clientY: 0, bubbles: true }),
    );
    expect(far.style.transform).toBe('translate(-3.0px, -1.8px)');
    expect(near.style.transform).toBe('translate(-10.0px, -6.0px)');

    // Leaving the scene eases everything back to neutral.
    scene.dispatchEvent(new MouseEvent('pointerleave', { bubbles: true }));
    expect(far.style.transform).toBe('translate(0.0px, 0.0px)');
    expect(near.style.transform).toBe('translate(0.0px, 0.0px)');

    scenery.remove();
    scene.remove();
  });

  it('kicks up dust at the cursor when the scene is clicked', () => {
    const scenery = gymSceneArt('rock');
    const scene = document.createElement('div');
    scene.appendChild(scenery);
    document.body.appendChild(scene);
    scene.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 400,
      height: 200,
      right: 400,
      bottom: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    attachSceneClickDust(scene);
    scene.dispatchEvent(
      new MouseEvent('click', { clientX: 200, clientY: 100, bubbles: true }),
    );
    const dust = [...scene.children].filter((c) =>
      c.classList.contains('dust-particle'),
    );
    expect(dust).toHaveLength(5);
    expect(dust[0].style.left).toBe('200px');

    scenery.remove();
    scene.remove();
  });
});
