import { getCurrentWindow } from "@tauri-apps/api/window";
import { Lock, Move } from "lucide-react";
import {
  useEffect,
  useState,
  useMemo,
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

function measureLine(windowWidth: number, fontSize: number) {
  if (!window.CanvasRenderingContext2D) return () => true;
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return () => true;
  ctx.font =
    "600 " + fontSize + "px " + getComputedStyle(document.body).fontFamily;
  const width = windowWidth - 24 - fontSize * 1.4;
  return (line: string) => ctx.measureText(line).width <= width;
}

export interface CaptionsOverlayProps {
  /** The saved overlay settings; the defaults when they could not be read. */
  initial: OverlaySettings | null;
}

/**
 * The captions overlay window's page: the live captions on a dark plate, up to two lines per
 * direction, teal for incoming and coral for outgoing. Locked, the core makes the window
 * click-through; unlocked, it can be dragged and resized, and locked again from here.
 */
function CaptionsOverlay({ initial }: CaptionsOverlayProps) {
  const { t, setPreference } = useI18n();
  const [overlay, setOverlayState] = useState<OverlaySettings>(
    initial ?? DEFAULT_OVERLAY,
  );
  const directions = shownDirections(overlay.directions);
  const unlocked = !overlay.locked;
  const both = directions.length > 1;
  const [size, setSize] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  useEffect(() => {
    const resize = () =>
      setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  // Reserve space for two lines per speaker, even when the other speaker
  // is silent. In a short window fit the type to the available height.
  const available = size.height - (unlocked ? 64 : 16) - (both ? 8 : 0);
  const fontSize = Math.min(
    overlay.fontSize,
    Math.max(10, Math.floor(available / (both ? 7.4 : 3))),
  );
  const fits = useMemo(() => {
    return measureLine(size.width, fontSize);
  }, [size.width, fontSize]);
  const captions = useCaptions(directions, fits);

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
    "--captions-font-size": `${fontSize}px`,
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
