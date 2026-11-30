import { useEffect, useReducer } from "react";
import {
  EMPTY_CAPTIONS,
  captionsReducer,
  nextFadeIn,
  type CaptionsState,
} from "../lib/captions";
import type { Direction } from "../lib/languages";
import { PIPELINES } from "../lib/pipelines";

/**
 * The live captions of `directions`, from their transcript events. A caption fades after a few
 * seconds without new text. Nothing runs between events: one timer waits for the next fade.
 */
export function useCaptions(directions: readonly Direction[]): CaptionsState {
  const [captions, dispatch] = useReducer(captionsReducer, EMPTY_CAPTIONS);
  const key = directions.join(",");

  useEffect(() => {
    let current = true;
    const subscriptions = key
      .split(",")
      .filter((value): value is Direction => value in PIPELINES)
      .flatMap((direction) => {
        const pipeline = PIPELINES[direction];
        return [
          pipeline.onTranscript((text) => {
            if (current)
              dispatch({ type: "delta", direction, text, at: Date.now() });
          }),
          pipeline.onStatus((status) => {
            // A new session: the last one's text does not belong to it.
            if (current && status.state === "connecting")
              dispatch({ type: "clear", direction });
          }),
        ];
      });
    return () => {
      current = false;
      for (const subscription of subscriptions) {
        subscription.then((unlisten) => unlisten()).catch(() => undefined);
      }
    };
  }, [key]);

  useEffect(() => {
    const wait = nextFadeIn(captions, Date.now());
    if (wait === null) return;
    const timer = setTimeout(
      () => dispatch({ type: "fade", at: Date.now() }),
      wait,
    );
    return () => clearTimeout(timer);
  }, [captions]);

  return captions;
}
