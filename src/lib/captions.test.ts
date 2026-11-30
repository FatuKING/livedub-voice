import { describe, expect, it } from "vitest";
import {
  EMPTY_CAPTIONS,
  FADE_AFTER_MS,
  MAX_CAPTION_CHARS,
  captionsReducer,
  nextFadeIn,
  shownDirections,
  trimCaption,
  type CaptionsAction,
  type CaptionsState,
} from "./captions";

function run(actions: CaptionsAction[], state = EMPTY_CAPTIONS) {
  return actions.reduce(captionsReducer, state);
}

describe("captionsReducer", () => {
  it("appends deltas to the direction they belong to", () => {
    const state = run([
      { type: "delta", direction: "incoming", text: "Hola", at: 0 },
      { type: "delta", direction: "incoming", text: " a todos,", at: 100 },
      { type: "delta", direction: "outgoing", text: "Hello", at: 150 },
    ]);
    expect(state.incoming).toEqual({
      text: "Hola a todos,",
      visible: true,
      updatedAt: 100,
    });
    expect(state.outgoing.text).toBe("Hello");
  });

  it("keeps only the tail of a long caption, starting at a word", () => {
    const words = Array.from({ length: 200 }, (_, i) => `word${i}`).join(" ");
    const state = run([
      { type: "delta", direction: "incoming", text: words, at: 0 },
    ]);
    expect(state.incoming.text.length).toBeLessThanOrEqual(MAX_CAPTION_CHARS);
    expect(state.incoming.text.endsWith("word199")).toBe(true);
    expect(state.incoming.text.startsWith("word")).toBe(true);
  });

  it("fades a caption after a pause, and the next phrase starts fresh", () => {
    let state = run([
      { type: "delta", direction: "incoming", text: "First phrase.", at: 0 },
    ]);
    state = captionsReducer(state, { type: "fade", at: FADE_AFTER_MS - 1 });
    expect(state.incoming.visible).toBe(true);

    state = captionsReducer(state, { type: "fade", at: FADE_AFTER_MS });
    // Hidden, the text kept for the fade-out.
    expect(state.incoming).toMatchObject({
      visible: false,
      text: "First phrase.",
    });

    state = captionsReducer(state, {
      type: "delta",
      direction: "incoming",
      text: " Second.",
      at: FADE_AFTER_MS + 2000,
    });
    expect(state.incoming).toMatchObject({ visible: true, text: "Second." });
  });

  it("separates a phrase that follows a short pause with a space", () => {
    const state = run([
      { type: "delta", direction: "incoming", text: "How are you?", at: 0 },
      { type: "delta", direction: "incoming", text: "Fine", at: 2000 },
      // Within a phrase, deltas are joined as they come ("Fine" + ",").
      { type: "delta", direction: "incoming", text: ", thanks.", at: 2100 },
    ]);
    expect(state.incoming.text).toBe("How are you? Fine, thanks.");
  });

  it("fades each direction on its own clock", () => {
    let state = run([
      { type: "delta", direction: "incoming", text: "Early", at: 0 },
      { type: "delta", direction: "outgoing", text: "Late", at: 3000 },
    ]);
    state = captionsReducer(state, { type: "fade", at: FADE_AFTER_MS });
    expect(state.incoming.visible).toBe(false);
    expect(state.outgoing.visible).toBe(true);
  });

  it("clears a direction when a new session starts", () => {
    const before = run([
      { type: "delta", direction: "outgoing", text: "Bye", at: 0 },
    ]);
    const after = captionsReducer(before, {
      type: "clear",
      direction: "outgoing",
    });
    expect(after.outgoing).toEqual(EMPTY_CAPTIONS.outgoing);
    expect(
      captionsReducer(after, { type: "clear", direction: "outgoing" }),
    ).toBe(after);
  });

  it("ignores empty text that would only show an empty plate", () => {
    const state = run([
      { type: "delta", direction: "incoming", text: "  ", at: 0 },
    ]);
    expect(state).toBe(EMPTY_CAPTIONS);
  });
});

describe("nextFadeIn", () => {
  it("is the wait until the soonest visible caption fades", () => {
    const state: CaptionsState = run([
      { type: "delta", direction: "incoming", text: "a", at: 1000 },
      { type: "delta", direction: "outgoing", text: "b", at: 2000 },
    ]);
    expect(nextFadeIn(state, 2500)).toBe(FADE_AFTER_MS - 1500);
    expect(nextFadeIn(state, 99_999)).toBe(0);
  });

  it("is null when nothing is shown (no timer while idle)", () => {
    expect(nextFadeIn(EMPTY_CAPTIONS, 0)).toBeNull();
  });
});

describe("trimCaption", () => {
  it("leaves short text alone and cuts long text at a word", () => {
    expect(trimCaption("short", 10)).toBe("short");
    expect(trimCaption("one two three four", 10)).toBe("four");
    expect(trimCaption("abcdefghijklmnop", 5)).toBe("lmnop");
  });
});

describe("shownDirections", () => {
  it("lists incoming first", () => {
    expect(shownDirections("both")).toEqual(["incoming", "outgoing"]);
    expect(shownDirections("outgoing")).toEqual(["outgoing"]);
  });
});
