import type { OverlayDirections, OverlaySettings } from "./api";
import type { Direction } from "./languages";

/**
 * The captions overlay's text: per direction, the tail of what was translated since the last
 * pause. Pure, so the timing is testable; `useCaptions` drives it from the transcript events.
 */

/** A line fades out after this long without new text. */
export const FADE_AFTER_MS = 5000;

/** Text that arrives after this long a pause starts a new phrase (see `joinPhrase`). */
export const PHRASE_PAUSE_MS = 1000;

/** Text kept per direction: more than two lines at any overlay width. */
export const MAX_CAPTION_CHARS = 320;

/** One direction's caption. */
export interface Caption {
  text: string;
  /** Shown; `false` = fading out (the text stays for the fade, and the next text replaces it). */
  visible: boolean;
  /** When the last text arrived (ms, `Date.now()`). */
  updatedAt: number;
}

export type CaptionsState = Record<Direction, Caption>;

export type CaptionsAction =
  /** New translated text for `direction`, at time `at`. */
  | { type: "delta"; direction: Direction; text: string; at: number }
  /** Hides every caption that got no text for {@link FADE_AFTER_MS} by `at`. */
  | { type: "fade"; at: number }
  /** Forgets `direction`'s text (a new session starts). */
  | { type: "clear"; direction: Direction };

const EMPTY: Caption = { text: "", visible: false, updatedAt: 0 };

export const EMPTY_CAPTIONS: CaptionsState = {
  incoming: EMPTY,
  outgoing: EMPTY,
};

/** The last `max` characters of `text`, starting at a word when it is cut. */
export function trimCaption(text: string, max = MAX_CAPTION_CHARS): string {
  if (text.length <= max) return text;
  const tail = text.slice(-max);
  const space = tail.search(/\s/);
  // A word longer than the whole tail (unlikely) is cut where it is.
  return space === -1 ? tail : tail.slice(space + 1);
}

/**
 * `caption`'s text followed by `delta`. Deltas carry their own spaces, but a new phrase after a
 * short pause may not start with one: it gets a space so two phrases never run together.
 */
function joinPhrase(caption: Caption, delta: string, at: number): string {
  const pause = at - caption.updatedAt >= PHRASE_PAUSE_MS;
  const needsSpace = pause && /\S$/.test(caption.text) && /^\S/.test(delta);
  return caption.text + (needsSpace ? " " : "") + delta;
}

export function captionsReducer(
  state: CaptionsState,
  action: CaptionsAction,
): CaptionsState {
  switch (action.type) {
    case "delta": {
      const current = state[action.direction];
      // After a long pause the old text has faded: the new phrase starts a fresh caption.
      const text = current.visible
        ? trimCaption(joinPhrase(current, action.text, action.at))
        : trimCaption(action.text.trimStart());
      if (!text) return state;
      return {
        ...state,
        [action.direction]: { text, visible: true, updatedAt: action.at },
      };
    }
    case "fade": {
      let next = state;
      for (const direction of ["incoming", "outgoing"] as const) {
        const caption = state[direction];
        if (caption.visible && action.at - caption.updatedAt >= FADE_AFTER_MS) {
          next = { ...next, [direction]: { ...caption, visible: false } };
        }
      }
      return next;
    }
    case "clear":
      return state[action.direction] === EMPTY
        ? state
        : { ...state, [action.direction]: EMPTY };
  }
}

/** Milliseconds from `now` until the next caption fades; `null` when none is shown. */
export function nextFadeIn(state: CaptionsState, now: number): number | null {
  let soonest: number | null = null;
  for (const caption of Object.values(state)) {
    if (!caption.visible) continue;
    const wait = Math.max(0, caption.updatedAt + FADE_AFTER_MS - now);
    soonest = soonest === null ? wait : Math.min(soonest, wait);
  }
  return soonest;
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
