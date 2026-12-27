import { useSyncExternalStore } from "react";
import { SONGS } from "./data/songs.js";

const audio = typeof Audio !== "undefined" ? new Audio() : null;
const listeners = new Set();
const trackListeners = new Set();

let state = { index: 0, playing: false, current: 0, duration: NaN, volume: 1, loaded: false };

const set = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

const savedVolume = Number(typeof localStorage !== "undefined" ? localStorage.getItem("desktop-volume") ?? 1 : 1);
state.volume = Number.isFinite(savedVolume) ? Math.min(1, Math.max(0, savedVolume)) : 1;

if (audio) {
  audio.volume = state.volume;
  audio.preload = "metadata";
  audio.addEventListener("play", () => set({ playing: true }));
  audio.addEventListener("pause", () => set({ playing: false }));
  audio.addEventListener("timeupdate", () => set({ current: audio.currentTime, duration: audio.duration }));
  audio.addEventListener("loadedmetadata", () => set({ duration: audio.duration }));
  audio.addEventListener("ended", () => music.next());
}

export const music = {
  get state() {
    return state;
  },
  load(index) {
    audio.src = SONGS[index].file;
    set({ index, current: 0, duration: NaN, loaded: true });
  },
  play(index = state.index) {
    if (!SONGS[index]) return;
    const fresh = !state.loaded || index !== state.index || audio.currentTime === 0;
    if (!state.loaded || index !== state.index) this.load(index);
    audio.play().then(
      () => fresh && trackListeners.forEach((l) => l(SONGS[state.index])),
      () => {}
    );
  },
  pause: () => audio.pause(),
  toggle() {
    state.playing ? this.pause() : this.play();
  },
  skip(step) {
    if (!SONGS.length) return;
    this.load((state.index + step + SONGS.length) % SONGS.length);
    this.play();
  },
  next() {
    this.skip(1);
  },
  prev() {
    this.skip(-1);
  },
  stop() {
    audio.pause();
    if (state.loaded) audio.currentTime = 0;
  },
  seek(fraction) {
    if (audio.duration) audio.currentTime = fraction * audio.duration;
  },
  setVolume(volume) {
    audio.volume = volume;
    set({ volume });
  },
  onTrackStart(fn) {
    trackListeners.add(fn);
    return () => trackListeners.delete(fn);
  },
};

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useMusic = () => useSyncExternalStore(subscribe, () => state);

export const formatTime = (s) => {
  if (isNaN(s)) return "0:00";
  return `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, "0")}`;
};
