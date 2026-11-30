import { getCurrentWindow } from "@tauri-apps/api/window";
import { Lock, Move } from "lucide-react";
import {
  useEffect,
  useState,
  type CSSProperties,
  type MouseEvent,
} from "react";
import { useI18n } from "../i18n/context";
import {
  onOverlaySettings,
  onSettingsSaved,
  setOverlay,
  type OverlaySettings,
} from "../lib/api";
import { DEFAULT_OVERLAY, shownDirections } from "../lib/captions";
import { useCaptions } from "./useCaptions";
import "./CaptionsOverlay.css";

export interface CaptionsOverlayProps {
  /** The saved overlay settings; the defaults when they could not be read. */
  initial: OverlaySettings | null;
}

/**
 * The captions overlay window's page: the live captions on a dark plate, the last two lines per
 * direction, teal for incoming and coral for outgoing. Locked, the core makes the window
 * click-through; unlocked, it can be dragged and resized, and locked again from here.
 */
function CaptionsOverlay({ initial }: CaptionsOverlayProps) {
  const { t, setPreference } = useI18n();
  const [overlay, setOverlayState] = useState<OverlaySettings>(
    initial ?? DEFAULT_OVERLAY,
  );
  const directions = shownDirections(overlay.directions);
  const captions = useCaptions(directions);

  useEffect(() => {
    let current = true;
    const subscriptions = [
      onOverlaySettings((next) => {
        if (current) setOverlayState(next);
      }),
      onSettingsSaved((settings) => {
        if (current) setPreference(settings.uiLanguage);
      }),
    ];
    return () => {
      current = false;
      for (const subscription of subscriptions) {
        subscription.then((unlisten) => unlisten()).catch(() => undefined);
      }
    };
  }, [setPreference]);

  const unlocked = !overlay.locked;
  const both = directions.length > 1;

  function startMove(event: MouseEvent<HTMLDivElement>) {
    if (!unlocked || event.button !== 0) return;
    if ((event.target as HTMLElement).closest("button, [data-resize]")) return;
    void getCurrentWindow()
      .startDragging()
      .catch(() => undefined);
  }

  function startResize(event: MouseEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    void getCurrentWindow()
      .startResizeDragging("SouthEast")
      .catch(() => undefined);
  }

  function lock() {
    void setOverlay({ locked: true }).catch(() => undefined);
  }

  const style = {
    "--captions-font-size": `${overlay.fontSize}px`,
    "--captions-plate": `${overlay.backgroundOpacity}%`,
  } as CSSProperties;

  return (
    <div
      className={[
        "ld-captions",
        unlocked ? "ld-captions--unlocked" : "ld-captions--locked",
      ].join(" ")}
      style={style}
      onMouseDown={startMove}
    >
      {unlocked && (
        <div className="ld-captions__bar">
          <span className="ld-captions__hint">
            <Move size={16} aria-hidden="true" />
            {t("overlay.moveHint")}
          </span>
          <button type="button" className="ld-captions__lock" onClick={lock}>
            <Lock size={16} aria-hidden="true" />
            {t("overlay.lock")}
          </button>
        </div>
      )}
      <div className="ld-captions__stack" aria-live="polite">
        {directions.map((direction) => {
          const caption = captions[direction];
          // Unlocked, an example shows where and how big the captions are.
          const sample = unlocked && !caption.visible;
          const text = sample ? t(`overlay.sample.${direction}`) : caption.text;
          const shown = caption.visible || sample;
          return (
            <p
              key={direction}
              className={[
                "ld-captions__line",
                `ld-captions__line--${direction}`,
                !shown && "ld-captions__line--hidden",
                sample && "ld-captions__line--sample",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-hidden={!shown}
            >
              {both && (
                <span className="ld-captions__who">
                  {t(`overlay.who.${direction}`)}
                </span>
              )}
              <span className="ld-captions__text">
                <span>{text}</span>
              </span>
            </p>
          );
        })}
      </div>
      {unlocked && (
        <div
          className="ld-captions__grip"
          data-resize=""
          title={t("overlay.resize")}
          onMouseDown={startResize}
        />
      )}
    </div>
  );
}

export default CaptionsOverlay;
