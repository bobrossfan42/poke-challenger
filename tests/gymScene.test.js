/**
 * @vitest-environment happy-dom
 *
 * Gym scenery component (src/components/gymSceneArt.js): the rock scene's
 * structure, phase-seeded loops, graceful null for unknown specialties,
 * and cursor parallax. happy-dom has no layout engine, so the parallax
 * test stubs getBoundingClientRect to give the scene a measurable box.
 */

import { describe, it, expect } from 'vitest';
import { gymSceneArt, attachSceneParallax } from '../src/components/gymSceneArt.js';

describe('gymSceneArt', () => {
  it('builds the rock scene with layered depth, platforms, mist, and motes', () => {
    const scenery = gymSceneArt('rock');
    expect(scenery).toBeTruthy();
    expect(scenery.getAttribute('aria-hidden')).toBe('true');
    expect(scenery.querySelector('.scene-svg')).toBeTruthy();

    // Three parallax ridge layers + two battle platforms + mist band.
    expect(scenery.querySelectorAll('.scene-layer[data-depth]')).toHaveLength(3);
    expect(scenery.querySelectorAll('.scene-platform')).toHaveLength(2);
    expect(scenery.querySelector('[data-mist]')).toBeTruthy();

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
});
