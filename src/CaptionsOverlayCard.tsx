import { Lock, LockOpen, RotateCcw } from "lucide-react";
import Button from "./components/Button";
import Card from "./components/Card";
import Notice from "./components/Notice";
import Perforation from "./components/Perforation";
import SegmentedControl from "./components/SegmentedControl";
import Slider from "./components/Slider";
import Toggle from "./components/Toggle";
import { useI18n } from "./i18n/context";
import { failureText } from "./i18n/errors";
import type { OverlayDirections } from "./lib/api";
import { OVERLAY_FONT_SIZE } from "./lib/captions";
import { useOverlay } from "./useOverlay";
import "./CaptionsOverlayCard.css";

/**
 * Settings of the floating captions overlay. Unlike the settings form, every change here applies
 * at once (the overlay is something you place and size by eye).
 */
function CaptionsOverlayCard() {
  const { t, format } = useI18n();
  const { overlay, update, resetPosition, error } = useOverlay();

  const directionOptions: { value: OverlayDirections; label: string }[] = [
    { value: "incoming", label: t("settings.overlay.directions.incoming") },
    { value: "outgoing", label: t("settings.overlay.directions.outgoing") },
    { value: "both", label: t("settings.overlay.directions.both") },
  ];

  return (
    <Card
      className="ld-overlay-card"
      eyebrow={t("settings.overlay.eyebrow")}
      title={t("settings.overlay.title")}
      aria-label={t("settings.overlay.title")}
    >
      <p className="ld-overlay-card__text">{t("settings.overlay.intro")}</p>
      {overlay ? (
        <>
          <Toggle
            label={t("settings.overlay.enabled")}
            hint={t("settings.overlay.fullscreenHint")}
            checked={overlay.enabled}
            onChange={(enabled) => update({ enabled })}
          />
          <SegmentedControl
            label={t("settings.overlay.directions.label")}
            value={overlay.directions}
            options={directionOptions}
            onChange={(directions) => update({ directions })}
          />
          <div className="ld-overlay-card__grid">
            <Slider
              label={t("settings.overlay.fontSize")}
              min={OVERLAY_FONT_SIZE.min}
              max={OVERLAY_FONT_SIZE.max}
              step={2}
              value={overlay.fontSize}
              formatValue={(value) => t("settings.overlay.px", { value })}
              onChange={(fontSize) => update({ fontSize })}
            />
            <Slider
              label={t("settings.overlay.opacity")}
              step={5}
              value={overlay.backgroundOpacity}
              formatValue={(value) => format.percent(value / 100)}
              onChange={(backgroundOpacity) => update({ backgroundOpacity })}
            />
          </div>
          <Perforation />
          <div className="ld-overlay-card__position">
            <div className="ld-overlay-card__buttons">
              <Button
                variant="secondary"
                icon={
                  overlay.locked ? (
                    <LockOpen size={16} aria-hidden="true" />
                  ) : (
                    <Lock size={16} aria-hidden="true" />
                  )
                }
                aria-pressed={!overlay.locked}
                disabled={!overlay.enabled}
                onClick={() => update({ locked: !overlay.locked })}
              >
                {overlay.locked
                  ? t("settings.overlay.unlock")
                  : t("settings.overlay.lock")}
              </Button>
              <Button
                variant="ghost"
                icon={<RotateCcw size={16} aria-hidden="true" />}
                onClick={resetPosition}
              >
                {t("settings.overlay.resetPosition")}
              </Button>
            </div>
            <p className="ld-overlay-card__hint">
              {overlay.locked
                ? t("settings.overlay.lockedHint")
                : t("settings.overlay.unlockedHint")}
            </p>
          </div>
        </>
      ) : (
        !error && (
          <p className="ld-overlay-card__hint">{t("settings.loading")}</p>
        )
      )}
      {error && <Notice tone="error">{failureText(error, t)}</Notice>}
    </Card>
  );
}

export default CaptionsOverlayCard;
