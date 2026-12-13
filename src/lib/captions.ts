import type { OverlayDirections, OverlaySettings } from "./api";
import type { Direction } from "./languages";

// Wait for a pause before committing unfinished speech. Never edit a visible cue.
export const PAUSE_MS = 700;
export const FADE_AFTER_MS = 5000;
export const MIN_READ_MS = 2000;
const MAX_PENDING = 640;
const MAX_LINE = 42;

interface Caption {
  text: string;
  visible: boolean;
  readUntil: number;
  hideAt: number;
  pending: string;
  flushAt: number;
}

export type CaptionsState = Record<Direction, Caption>;
export type CaptionsAction =
  | { type: "delta"; direction: Direction; text: string; at: number }
  | { type: "tick"; at: number }
  | { type: "clear"; direction: Direction };

const EMPTY: Caption = {
  text: "",
  visible: false,
  readUntil: 0,
  hideAt: 0,
  pending: "",
  flushAt: 0,
};

export const EMPTY_CAPTIONS: CaptionsState = {
  incoming: EMPTY,
  outgoing: EMPTY,
};

export type FitsLine = (line: string) => boolean;

// Find a wrap point, preferring whole words. Handle scripts without spaces and
// long identifiers without slicing UTF-16 surrogate pairs.
function firstLine(text: string, fits: FitsLine): string {
  let line = "";
  for (const char of text) {
    if (line && (line.length >= MAX_LINE || !fits(line + char))) {
      const space = line.lastIndexOf(" ");
      return char === " " || space < 1 ? line : line.slice(0, space);
    }
    line += char;
  }
  return line;
}

function takeCue(pending: string, flush: boolean, fits: FitsLine) {
  const text = pending.trim();
  const first = firstLine(text, fits);
  const rest = text.slice(first.length).trimStart();
  const second = firstLine(rest, fits);
  const size = text.length - rest.length + second.length;
  const candidate = text.slice(0, size);
  const sentence = /[.!?…]+["'”»)]*(?=\s|$)|[。！？]+[」』]*/gu;
  let end = 0;
  for (const match of candidate.matchAll(sentence)) {
    end = match.index + match[0].length;
  }
  if (end) return candidate.slice(0, end);
  // A clause is also a useful break in long, uninterrupted speech.
  if (!flush && second) {
    const clause = /^(.{24,}[,;:，、])(?:\s|$)/u.exec(candidate);
    if (clause) return clause[1];
  }
  if (flush || size < text.length) return candidate;
  return "";
}

function advance(c: Caption, at: number, fits: FitsLine): Caption {
  if (c.pending && at >= c.readUntil) {
    const text = takeCue(c.pending, at >= c.flushAt, fits);
    if (text) {
      // About 16 characters per second plus time to focus on the new cue.
      const reading = Math.max(MIN_READ_MS, 400 + Array.from(text).length * 62);
      return {
        ...c,
        text,
        visible: true,
        readUntil: at + reading,
        hideAt: at + Math.max(FADE_AFTER_MS, reading),
        pending: c.pending.slice(text.length).trimStart(),
      };
    }
  }
  if (c.visible && at >= c.hideAt && !c.pending)
    return { ...c, visible: false };
  return c;
}

export function captionsReducer(
  state: CaptionsState,
  action: CaptionsAction,
  fits: FitsLine = () => true,
): CaptionsState {
  if (action.type === "tick") {
    return {
      incoming: advance(state.incoming, action.at, fits),
      outgoing: advance(state.outgoing, action.at, fits),
    };
  }
  const current = state[action.direction];
  if (action.type === "clear") return { ...state, [action.direction]: EMPTY };
  const { text, at } = action;
  const c = advance(current, at, fits);
  const separator = at >= c.flushAt && c.pending ? " " : "";
  let pending = (c.pending + separator + text)
    .replace(/\s+/gu, " ")
    .trimStart();
  if (!pending) return state;
  // Bound delay after an extreme burst. Only ever discard unseen backlog.
  if (pending.length > MAX_PENDING) {
    pending = Array.from(pending)
      .slice(-MAX_PENDING)
      .join("")
      .replace(/^\S* /u, "");
  }
  const next = advance({ ...c, pending, flushAt: at + PAUSE_MS }, at, fits);
  return { ...state, [action.direction]: next };
}

/** A single wake-up for both directions. Nothing runs while idle. */
export function nextTickIn(state: CaptionsState, now: number): number | null {
  let deadline = Infinity;
  for (const c of Object.values(state)) {
    if (c.pending) {
      // At the end of the reading time try a complete sentence, otherwise
      // wait for a pause. A new delta always tries immediately too.
      deadline = Math.min(
        deadline,
        c.readUntil > now ? c.readUntil : c.flushAt,
      );
    } else if (c.visible) deadline = Math.min(deadline, c.hideAt);
  }
  return deadline === Infinity ? null : Math.max(0, deadline - now);
}

/** The directions an overlay setting shows, incoming first. */
export function shownDirections(directions: OverlayDirections): Direction[] {
  return directions === "both" ? ["incoming", "outgoing"] : [directions];
}

/** Smallest and largest overlay text size (mirrors `OVERLAY_FONT_SIZE_RANGE` in the core). */
export const OVERLAY_FONT_SIZE = { min: 16, max: 64 } as const;

/** The overlay settings of a new install (mirrors `OverlaySettings::default` in the core). */
export const DEFAULT_OVERLAY: OverlaySettings = {
  enabled: false,
  directions: "incoming",
  fontSize: 28,
  backgroundOpacity: 70,
  locked: true,
  bounds: null,
};
