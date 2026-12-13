import { useEffect, useReducer } from "react";
import {
  EMPTY_CAPTIONS,
  captionsReducer,
  nextTickIn,
  type CaptionsAction,
  type FitsLine,
  type CaptionsState,
} from "../lib/captions";
import type { Direction } from "../lib/languages";
import { PIPELINES } from "../lib/pipelines";

export function useCaptionQueue(fits?: FitsLine) {
  const [captions, dispatch] = useReducer(
    (state: CaptionsState, action: CaptionsAction) =>
      captionsReducer(state, action, fits),
    EMPTY_CAPTIONS,
  );
  useEffect(() => {
    const wait = nextTickIn(captions, Date.now());
    if (wait === null) return;
    const timer = setTimeout(
      () => dispatch({ type: "tick", at: Date.now() }),
      wait,
    );
    return () => clearTimeout(timer);
  }, [captions]);
  return { captions, dispatch };
}

export function useCaptions(
  directions: readonly Direction[],
  fits: FitsLine,
): CaptionsState {
  const { captions, dispatch } = useCaptionQueue(fits);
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
  }, [key, dispatch]);
  return captions;
}
