"use client";
/**
 * @file Storage adapter and hook for "My list" (I/O). The list lives in sessionStorage
 * and disappears when the tab closes, unless the user chose "Keep on this phone", which
 * copies it to localStorage until they clear it. Every storage access is wrapped because
 * storage can be blocked or throw (private mode, quota).
 */
import { useCallback, useEffect, useState } from "react";
import { type AddOutcome, addItem, type ListItem, parseList, removeItem } from "../list/my-list";

/** Storage keys (versioned so a schema change starts fresh). */
export const LIST_KEY = "dawasaathi.list.v1";

/** Which storage holds the list. */
type Area = "session" | "local";

/** The storage object for an area, or null when unavailable. */
function storage(area: Area): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return area === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

/** Read and parse a stored list (empty when missing or malformed). */
function read(area: Area): readonly ListItem[] | null {
  try {
    const raw = storage(area)?.getItem(LIST_KEY) ?? null;
    return raw === null ? null : parseList(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

/** Write a list; returns false when storage refused. */
function write(area: Area, list: readonly ListItem[] | null): boolean {
  try {
    const store = storage(area);
    if (store === null) return false;
    if (list === null) store.removeItem(LIST_KEY);
    else store.setItem(LIST_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** The list hook. */
export interface MyList {
  readonly items: readonly ListItem[];
  readonly ready: boolean;
  /** True when the list is also kept in this phone's storage. */
  readonly kept: boolean;
  readonly add: (item: ListItem) => AddOutcome;
  readonly remove: (index: number) => void;
  readonly keep: (on: boolean) => void;
  readonly clear: () => void;
}

/** Load and update My list. */
export function useMyList(): MyList {
  const [items, setItems] = useState<readonly ListItem[]>([]);
  const [kept, setKept] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const local = read("local");
    setKept(local !== null);
    setItems(local ?? read("session") ?? []);
    setReady(true);
  }, []);
  const save = useCallback((next: readonly ListItem[], keepLocal: boolean): void => {
    setItems(next);
    write("session", next);
    if (keepLocal) write("local", next);
  }, []);
  const add = (item: ListItem): AddOutcome => {
    const result = addItem(read("local") ?? read("session") ?? items, item);
    if (result.outcome === "added") save(result.list, kept);
    return result.outcome;
  };
  const remove = (index: number): void => { save(removeItem(items, index), kept); };
  const keep = (on: boolean): void => { setKept(on && write("local", items)); if (!on) write("local", null); };
  const clear = (): void => { save([], false); write("local", null); setKept(false); };
  return { items, ready, kept, add, remove, keep, clear };
}
