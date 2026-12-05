/**
 * @vitest-environment happy-dom
 *
 * Unit tests for the background-music player (src/ui/audio.js). All
 * collaborators are injected — no real Audio element, no real localStorage,
 * no network: the fake audio element surfaces the load-failure and
 * autoplay-blocked paths that are hard to trigger in a real browser.
 */

import { describe, it, expect } from 'vitest';
import { createAudioPlayer } from '../src/ui/audio.js';

class FakeAudio {
  constructor() {
    this.listeners = {};
    this.src = '';
    this.paused = true;
    this.loop = false;
    this.volume = 1;
    this.playBehavior = 'resolve'; // 'resolve' | 'reject' | 'undefined'
    this.playCount = 0;
  }
  addEventListener(type, fn) {
    (this.listeners[type] ??= []).push(fn);
  }
  removeAttribute(name) {
    if (name === 'src') this.src = '';
  }
  play() {
    this.playCount++;
    this.paused = false;
    if (this.playBehavior === 'undefined') return undefined;
    return this.playBehavior === 'reject'
      ? Promise.reject(new Error('NotAllowedError: play() rejected'))
      : Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  emit(type) {
    for (const fn of this.listeners[type] ?? []) fn();
  }
}

class FakeStorage {
  constructor(initial = {}) {
    this.map = new Map(Object.entries(initial));
  }
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    this.map.set(k, String(v));
  }
}

function setup() {
  const audio = new FakeAudio();
  const storage = new FakeStorage();
  const player = createAudioPlayer({
    makeAudio: () => audio,
    storage,
    resolveSrc: (base, ext) => `fake:${base}.${ext}`,
  });
  return { player, audio, storage };
}

describe('audio player — contexts and tracks', () => {
  it('switching contexts loads the right track', () => {
    const { player, audio } = setup();
    player.setContext('explore');
    expect(audio.src).toBe('fake:explore.mp3');
    player.setContext('battle');
    expect(audio.src).toBe('fake:battle.mp3');
    player.setContext('leader');
    expect(audio.src).toBe('fake:leader.mp3');
    expect(player.currentContext()).toBe('leader');
  });

  it('rejects unknown contexts loudly (never approximated)', () => {
    const { player } = setup();
    expect(() => player.setContext('victory')).toThrow(/Unknown music context/);
  });

  it('falls back through extensions, then track names, then silence', () => {
    const { player, audio } = setup();
    player.setContext('leader');
    expect(audio.src).toBe('fake:leader.mp3');
    audio.emit('error'); // leader.mp3 missing
    expect(audio.src).toBe('fake:leader.ogg');
    audio.emit('error');
    expect(audio.src).toBe('fake:leader.wav');
    audio.emit('error'); // leader track entirely missing → battle track
    expect(audio.src).toBe('fake:battle.mp3');
    audio.emit('error');
    expect(audio.src).toBe('fake:battle.ogg');
    audio.emit('error');
    expect(audio.src).toBe('fake:battle.wav');
    audio.emit('error'); // …and nothing exists at all
    expect(audio.src).toBe('');
    expect(audio.paused).toBe(true);
  });

  it('battle context never reaches into the leader track', () => {
    const { player, audio } = setup();
    player.setContext('battle');
    audio.emit('error');
    expect(audio.src).toBe('fake:battle.ogg');
  });
});

describe('audio player — mute + persistence', () => {
  it('mute pauses, persists, and blocks playback until unmuted', () => {
    const { player, audio, storage } = setup();
    player.setContext('battle');
    expect(player.isMuted()).toBe(false);

    expect(player.toggleMute()).toBe(true);
    expect(audio.paused).toBe(true);
    expect(storage.getItem('pbl-music-muted')).toBe('1');

    const plays = audio.playCount;
    player.setContext('leader'); // context is remembered…
    expect(player.currentContext()).toBe('leader');
    expect(audio.playCount).toBe(plays); // …but nothing plays while muted

    expect(player.toggleMute()).toBe(false);
    expect(storage.getItem('pbl-music-muted')).toBe('0');
    expect(audio.playCount).toBeGreaterThan(plays); // resumes on unmute
  });

  it('a fresh player reads the persisted mute state', () => {
    const storage = new FakeStorage({ 'pbl-music-muted': '1' });
    const audio = new FakeAudio();
    const player = createAudioPlayer({
      makeAudio: () => audio,
      storage,
      resolveSrc: (base, ext) => `fake:${base}.${ext}`,
    });
    expect(player.isMuted()).toBe(true);
    player.setContext('explore');
    expect(audio.playCount).toBe(0); // muted from the start → silent
  });
});

describe('audio player — autoplay policy + degraded environments', () => {
  it('retries playback after the first user gesture when blocked', async () => {
    const audio = new FakeAudio();
    audio.playBehavior = 'reject';
    const player = createAudioPlayer({
      makeAudio: () => audio,
      storage: new FakeStorage(),
      resolveSrc: (base, ext) => `fake:${base}.${ext}`,
    });
    player.setContext('battle');
    await new Promise((r) => setTimeout(r, 0)); // let the rejection settle + arm unlock
    expect(audio.playCount).toBe(1);

    document.dispatchEvent(new Event('pointerdown'));
    expect(audio.playCount).toBe(2); // the gesture retried playback
  });

  it('is a silent no-op when the environment has no Audio support', () => {
    const player = createAudioPlayer({
      makeAudio: () => null,
      storage: new FakeStorage(),
      resolveSrc: () => 'unused',
    });
    expect(() => player.setContext('explore')).not.toThrow();
    expect(() => player.toggleMute()).not.toThrow();
    expect(() => player.toggleMute()).not.toThrow();
  });
});
