/**
 * What the loading screen waits for. The 3D room reports how far it has loaded
 * and when it is ready; the loading screen says when it has gone.
 */
let state = { hero: 0, ready: false };
let covering = false;
let done = false;

export const bootStore = {
  get: () => state,
  /** 0..1 of the hero's files */
  progress(hero: number) {
    if (hero > state.hero) state = { ...state, hero: Math.min(1, hero) };
  },
  heroReady() {
    state = { hero: 1, ready: true };
  },
  /** the loading screen is on top of the page */
  cover() {
    covering = true;
  },
  covering: () => covering,
  finish() {
    covering = false;
    done = true;
  },
  /** already shown once: moving around the site does not show it again */
  isDone: () => done,
};
