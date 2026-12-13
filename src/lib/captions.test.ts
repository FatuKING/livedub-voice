import { describe, expect, it } from "vitest";
import {
  EMPTY_CAPTIONS,
  FADE_AFTER_MS,
  PAUSE_MS,
  MIN_READ_MS,
  captionsReducer,
  nextTickIn,
  shownDirections,
  type CaptionsState,
} from "./captions";

function delta(
  state: CaptionsState,
  text: string,
  at: number,
  direction: "incoming" | "outgoing" = "incoming",
) {
  return captionsReducer(state, { type: "delta", direction, text, at });
}
function tick(state: CaptionsState, at: number) {
  return captionsReducer(state, { type: "tick", at });
}

describe("fixed captions", () => {
  it("assembles partial words off screen, then holds a complete cue while new text arrives", () => {
    let state = delta(EMPTY_CAPTIONS, "Bue", 0);
    state = delta(state, "nas tardes", 100);
    expect(state.incoming.visible).toBe(false);
    expect(nextTickIn(state, 100)).toBe(PAUSE_MS);
    state = tick(state, 100 + PAUSE_MS);
    expect(state.incoming.text).toBe("Buenas tardes");
    state = delta(state, "¿Cómo estás?", 900);
    const deadline = 100 + PAUSE_MS + MIN_READ_MS;
    expect(tick(state, deadline - 1).incoming.text).toBe("Buenas tardes");
    expect(tick(state, deadline).incoming.text).toBe("¿Cómo estás?");
  });
  it("allows more time for long text and starts each timer on display", () => {
    const first =
      "Cada vez que llegamos a una estación, miramos por la ventana.";
    let state = delta(EMPTY_CAPTIONS, first, 0);
    expect(state.incoming.readUntil).toBeGreaterThan(MIN_READ_MS);
    state = delta(state, "Otra.", 200);
    state = tick(state, 8000);
    expect(state.incoming.text).toBe("Otra.");
    expect(nextTickIn(state, 8000)).toBe(FADE_AFTER_MS);
    state = tick(state, 8000 + FADE_AFTER_MS);
    expect(state.incoming.visible).toBe(false);
    expect(nextTickIn(state, 20000)).toBeNull();
  });
  it("paginates long speech in order without clipping words or losing characters", () => {
    for (const source of [
      "Una tarde caminando por la playa vimos un barco que se acercaba.",
      "一二三四五六七八九十一二三四五六七八九十。",
      "😀".repeat(32),
    ]) {
      const fits = (line: string) => line.length <= 10;
      let state = captionsReducer(
        EMPTY_CAPTIONS,
        { type: "delta", direction: "incoming", text: source, at: 0 },
        fits,
      );
      const pages = [];
      for (let at = 0; state.incoming.visible && at < 60000; at += 6000) {
        pages.push(state.incoming.text);
        expect(state.incoming.text.length).toBeLessThanOrEqual(21);
        state = captionsReducer(state, { type: "tick", at: at + 6000 }, fits);
      }
      expect(pages.join(source.startsWith("Una") ? " " : "")).toBe(source);
    }
  });
  it("handles a continuous stream before a pause and clears queued text on restart", () => {
    let state = delta(EMPTY_CAPTIONS, "una palabra ".repeat(14), 0);
    expect(state.incoming.visible).toBe(true);
    state = delta(state, "Hi!", 1000, "outgoing");
    state = captionsReducer(state, { type: "clear", direction: "incoming" });
    expect(state.incoming).toEqual(EMPTY_CAPTIONS.incoming);
    expect(state.outgoing.text).toBe("Hi!");
    expect(nextTickIn(state, 1000)).toBe(FADE_AFTER_MS);
  });
  it("ignores whitespace and orders speakers", () => {
    expect(delta(EMPTY_CAPTIONS, "  ", 0)).toBe(EMPTY_CAPTIONS);
    expect(shownDirections("both")).toEqual(["incoming", "outgoing"]);
    expect(shownDirections("outgoing")).toEqual(["outgoing"]);
  });
});
