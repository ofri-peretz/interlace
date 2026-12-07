/**
 * Hook JSDoc Lock
 *
 * A consumer's agent picks a hook by reading its JSDoc in the copied file;
 * there is no other docs surface in someone else's tree. A hook exported
 * bare makes that agent guess, or write its own copy.
 *
 * Every `export function useX` / `export const useX` in packages/ui/src
 * carries a JSDoc block (`/** … *\/`) directly above it.
 *
 * `KNOWN` lists the hooks that shipped bare before this lock, per file. It
 * may only shrink: a new bare hook fails, and so does a listed hook that now
 * has its JSDoc (remove its entry).
 */

import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "fs";
import { join, relative, resolve } from "path";

const SRC = resolve(__dirname, "../src");

const HOOK_RE = /^export (?:function|const) (use[A-Z]\w*)/;

/** File (relative to packages/ui/src) → exported hooks without JSDoc. */
const KNOWN: Record<string, string[]> = {
  "games/live-room.tsx": ["useRoom"],
  "games/use-agenda-sync.ts": ["useAgendaSync"],
  "games/use-live-activities.ts": [
    "useRoomBoard",
    "useRoomHand",
    "useRoomReactions",
    "useRoomSpectrum",
  ],
  "games/use-room-activities.ts": [
    "useRoomCloud",
    "useRoomDots",
    "useRoomGoal",
    "useRoomNotes",
    "useRoomPin",
    "useRoomPoints",
    "useRoomPrediction",
    "useRoomQuadrant",
    "useRoomRanking",
    "useRoomRating",
    "useRoomReveal",
    "useRoomWall",
  ],
  "games/use-sound-cues.ts": ["useSoundCues"],
  "games/use-workshop-activities.ts": [
    "useRoomCheckIn",
    "useRoomCorners",
    "useRoomExitTicket",
  ],
  "lib/use-reading-prefs.ts": ["useReadingPrefs"],
  "lib/use-recent-errors.ts": ["useRecentErrors"],
  "lib/use-theme.ts": ["useTheme"],
  "patterns/install-prompt.tsx": ["useInstallPrompt"],
  "patterns/use-account.ts": ["useAccount"],
};

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.tsx?$/.test(name) && !/\.(test|stories)\.tsx?$/.test(name))
      out.push(full);
  }
  return out;
}

/** Hooks whose export line is not directly preceded by a closing `*\/`. */
function bareHooks(source: string): string[] {
  const lines = source.split("\n");
  const bare: string[] = [];
  lines.forEach((line, i) => {
    const hook = HOOK_RE.exec(line)?.[1];
    if (!hook) return;
    let j = i - 1;
    while (j >= 0 && lines[j].trim() === "") j--;
    if (j < 0 || !lines[j].trim().endsWith("*/")) bare.push(hook);
  });
  return bare;
}

function found(): Record<string, string[]> {
  const hits: Record<string, string[]> = {};
  for (const file of walk(SRC)) {
    const bare = bareHooks(readFileSync(file, "utf8"));
    if (bare.length) hits[relative(SRC, file)] = bare.sort();
  }
  return hits;
}

describe("hook jsdoc lock", () => {
  it("detects a bare hook and accepts a documented one", () => {
    expect(bareHooks("export function useA() {}")).toEqual(["useA"]);
    expect(bareHooks("/** Does A. */\nexport function useA() {}")).toEqual([]);
    expect(bareHooks("// note\nexport const useB = () => {}")).toEqual(["useB"]);
  });

  it("every exported hook has JSDoc, except the shrinking KNOWN list", () => {
    const sorted = Object.fromEntries(
      Object.entries(KNOWN).map(([f, h]) => [f, [...h].sort()]),
    );
    expect(found()).toEqual(sorted);
  });
});
