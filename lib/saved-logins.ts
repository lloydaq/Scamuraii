"use client";

import { useSyncExternalStore } from "react";

// "Logging in" reuses the private link codes the app already has: a parent's invite code and a family's
// dashboard code. They are remembered on this device only, so next time it is one tap.

export type SavedElder = { invite: string; alias: string };
export type SavedFamily = { token: string };
export type SavedLogins = { elders: SavedElder[]; families: SavedFamily[] };

const KEY = "scamuraii:logins";
const EVENT = "scamuraii-logins";
const EMPTY: SavedLogins = { elders: [], families: [] };
const MAX = 4;

/** Pulls a 32-character link code out of a pasted link or code. */
export function extractCode(input: string): string | null {
  const m = input.trim().toLowerCase().match(/[a-f0-9]{32}/);
  return m ? m[0] : null;
}

function parse(raw: string | null): SavedLogins {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as Partial<SavedLogins>;
    return {
      elders: Array.isArray(v.elders) ? v.elders.filter((e) => extractCode(e?.invite ?? "") && typeof e.alias === "string") : [],
      families: Array.isArray(v.families) ? v.families.filter((f) => extractCode(f?.token ?? "")) : [],
    };
  } catch {
    return EMPTY;
  }
}

let cache: { raw: string | null; value: SavedLogins } = { raw: null, value: EMPTY };
function snapshot(): SavedLogins {
  const raw = localStorage.getItem(KEY);
  if (raw !== cache.raw) cache = { raw, value: parse(raw) };
  return cache.value;
}

function write(next: SavedLogins) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode or storage full: logging in still works, it just is not remembered.
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

export function useSavedLogins(): SavedLogins {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}

export function rememberElder(invite: string, alias: string) {
  const s = snapshot();
  write({ ...s, elders: [{ invite, alias }, ...s.elders.filter((e) => e.invite !== invite)].slice(0, MAX) });
}

export function rememberFamily(token: string) {
  const s = snapshot();
  if (s.families[0]?.token === token) return;
  write({ ...s, families: [{ token }, ...s.families.filter((f) => f.token !== token)].slice(0, MAX) });
}

export function forgetElder(invite: string) {
  const s = snapshot();
  write({ ...s, elders: s.elders.filter((e) => e.invite !== invite) });
}

export function forgetFamily(token: string) {
  const s = snapshot();
  write({ ...s, families: s.families.filter((f) => f.token !== token) });
}
