import { Mic, MicOff, Play, Square } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useCaptionQueue } from "./captions/useCaptions";
import Button from "./components/Button";
import LevelMeter from "./components/LevelMeter";
import Notice from "./components/Notice";
import StatusPill, { type StatusTone } from "./components/StatusPill";
import VoiceIndicator from "./components/VoiceIndicator";
import { useT } from "./i18n/context";
import { translateError } from "./i18n/errors";
import {
  isAppError,
  onPushToTalk,
  overrideSpendingCap,
  type InputLevel,
  type PipelineState,
  type PipelineStatus,
  type VoiceActivity,
} from "./lib/api";
import type { Direction } from "./lib/languages";
import { PIPELINES, isActive } from "./lib/pipelines";
import "./TranslationControls.css";

const SILENCE: InputLevel = { rms: 0, peak: 0 };
const IDLE: PipelineStatus = { state: "idle", error: null, reconnect: null };
const QUIET: VoiceActivity = { speaking: false, sending: false };

function tones(direction: Direction): Record<PipelineState, StatusTone> {
  return {
    idle: "neutral",
    connecting: "sun",
    live: direction,
    reconnecting: "sun",
    stopping: "sun",
    error: "danger",
  };
}

export interface TranslationControlsProps {
  /** Incoming (others → you, teal) or outgoing (you → others, coral). */
  direction: Direction;
  captionsOnly?: boolean;
  /** Why Start is disabled (shown with a link to Settings); `null` when it can start. */
  blocked: string | null;
  /** A warning that does not block Start (for example: the output is not a virtual cable). */
  warning?: string | null;
  /** How to use this direction, under the captions. */
  help: string;
  onOpenSettings: () => void;
  /** Opens the Usage screen (where the spending cap is raised). */
  onOpenUsage?: () => void;
  /**
   * Push-to-talk mode (outgoing): the key as the user reads it ("F8"). `undefined` = voice
   * detection.
   */
  pushToTalkKey?: string;
}

/**
 * Start/stop, status, input level and live captions of one translation direction. The
 * translation keeps running in the core when this unmounts.
 */
function TranslationControls({
  direction,
  blocked,
  warning = null,
  captionsOnly = false,
  help,
  onOpenSettings,
  onOpenUsage,
  pushToTalkKey,
}: TranslationControlsProps) {
  const t = useT();
  const noteId = useId();
  const captionsId = useId();
  const [status, setStatus] = useState<PipelineStatus>(IDLE);
  const [level, setLevel] = useState<InputLevel>(SILENCE);
  const { captions, dispatch } = useCaptionQueue();
  const caption = captions[direction];
  const [voice, setVoice] = useState<VoiceActivity>(QUIET);
  /** Minutes without speech after which the direction turned itself off, until the next start. */
  const [autoOff, setAutoOff] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  /** Start was refused because the spending cap is reached: ask before going on. */
  const [capBlocked, setCapBlocked] = useState(false);
  /** The push-to-talk key is held. */
  const [talking, setTalking] = useState(false);
  const pipeline = PIPELINES[direction];
  const pushToTalk = pushToTalkKey !== undefined;

  useEffect(() => {
    if (!pushToTalk) return;
    let current = true;
    const subscription = onPushToTalk((held) => {
      if (current) setTalking(held);
    });
    return () => {
      current = false;
      subscription.then((unlisten) => unlisten()).catch(() => undefined);
    };
  }, [pushToTalk]);

  useEffect(() => {
    let current = true;
    function applyStatus(next: PipelineStatus) {
      if (!current) return;
      setStatus(next);
      if (next.state !== "live") {
        setLevel(SILENCE);
        setVoice(QUIET);
      }
    }
    const subscriptions = [
      pipeline.onStatus((next) => {
        if (next.state === "connecting") {
          dispatch({ type: "clear", direction });
          setAutoOff(null);
        }
        applyStatus(next);
      }),
      pipeline.onLevel((next) => {
        if (current) setLevel(next);
      }),
      pipeline.onTranscript((delta) => {
        if (!current) return;
        dispatch({ type: "delta", text: delta, at: Date.now(), direction });
      }),
      pipeline.onVoice((next) => {
        if (current) setVoice(next);
      }),
      pipeline.onAutoOff((minutes) => {
        if (current) setAutoOff(minutes);
      }),
    ];
    pipeline
      .getStatus()
      .then(applyStatus)
      .catch(() => undefined);
    return () => {
      current = false;
      for (const subscription of subscriptions) {
        subscription.then((unlisten) => unlisten()).catch(() => undefined);
      }
    };
  }, [pipeline, direction, dispatch]);

  const stopping = status.state === "stopping";
  const running = isActive(status.state);
  const reconnect = status.state === "reconnecting" ? status.reconnect : null;

  async function toggle(overrideCap = false) {
    setBusy(true);
    setCapBlocked(false);
    try {
      if (running) {
        // The core finishes the last sentence first (up to ~10 s).
        setStatus({ state: "stopping", error: null, reconnect: null });
        await pipeline.stop();
        setStatus(IDLE);
      } else {
        if (overrideCap) await overrideSpendingCap();
        dispatch({ type: "clear", direction });
        setAutoOff(null);
        setStatus({ state: "connecting", error: null, reconnect: null });
        await pipeline.start();
      }
    } catch (reason: unknown) {
      if (isAppError(reason) && reason.code === "spending_cap_reached") {
        // Nothing started: ask whether to go on instead of showing an error.
        setStatus(IDLE);
        setCapBlocked(true);
        return;
      }
      setStatus({
        state: "error",
        error: isAppError(reason)
          ? reason
          : { code: "internal", message: String(reason) },
        reconnect: null,
      });
    } finally {
      setBusy(false);
    }
  }

  const startBlocked = !running && blocked !== null;
  /** Push-to-talk: the key is held and the audio goes out. */
  const talkingLive = talking && status.state === "live";

  return (
    <div className="ld-translation">
      <div className="ld-route-card__buttons">
        <Button
          variant={running ? "secondary" : direction}
          icon={
            running ? (
              <Square size={16} aria-hidden="true" />
            ) : (
              <Play size={16} aria-hidden="true" />
            )
          }
          disabled={busy || stopping || startBlocked}
          aria-describedby={startBlocked ? noteId : undefined}
          onClick={() => void toggle()}
        >
          {running ? t(`home.${direction}.stop`) : t(`home.${direction}.start`)}
        </Button>
        <StatusPill tone={tones(direction)[status.state]}>
          {reconnect
            ? t("home.status.reconnectingAttempt", {
                attempt: reconnect.attempt,
                max: reconnect.maxAttempts,
              })
            : t(`home.status.${status.state}`)}
        </StatusPill>
      </div>

      {!running && blocked && (
        <p className="ld-route-card__note" id={noteId}>
          {blocked}{" "}
          <button
            type="button"
            className="ld-translation__link"
            onClick={onOpenSettings}
          >
            {t("home.goToSettings")}
          </button>
        </p>
      )}
      {capBlocked && !running && (
        <div
          className="ld-translation__confirm"
          role="group"
          aria-label={t("cap.startBlockedLabel")}
        >
          <Notice tone="warning">{t("cap.startBlocked")}</Notice>
          <div className="ld-route-card__buttons">
            <Button
              variant={direction}
              disabled={busy}
              onClick={() => void toggle(true)}
            >
              {t("cap.continueToday")}
            </Button>
            {onOpenUsage && (
              <Button variant="secondary" onClick={onOpenUsage}>
                {t("cap.raise")}
              </Button>
            )}
            <Button variant="ghost" onClick={() => setCapBlocked(false)}>
              {t("cap.cancel")}
            </Button>
          </div>
        </div>
      )}
      {!blocked && warning && <Notice tone="warning">{warning}</Notice>}
      {status.state === "reconnecting" && (
        <Notice tone="warning">
          {t(
            captionsOnly
              ? "home.captionReconnect"
              : `home.${direction}.reconnecting`,
          )}
        </Notice>
      )}
      {autoOff !== null && !running && status.state !== "error" && (
        <Notice tone="info">
          {t(`home.${direction}.autoOff`, { count: autoOff })}
        </Notice>
      )}
      {status.state === "error" && status.error && (
        <Notice tone="error">
          {t(`home.${direction}.stopped`, {
            error: translateError(status.error, t),
          })}
        </Notice>
      )}

      {pushToTalk && (
        <p
          className={[
            "ld-translation__ptt",
            talkingLive && "ld-translation__ptt--talking",
          ]
            .filter(Boolean)
            .join(" ")}
          aria-live="polite"
        >
          {talkingLive ? (
            <Mic size={16} aria-hidden="true" />
          ) : (
            <MicOff size={16} aria-hidden="true" />
          )}
          <span>
            {talkingLive
              ? t(
                  captionsOnly
                    ? "home.captionTalking"
                    : "home.outgoing.pushToTalk.talking",
                )
              : t("home.outgoing.pushToTalk.hold", { key: pushToTalkKey })}
          </span>
        </p>
      )}
      {pushToTalk && talking && !running && (
        <Notice tone="info">
          {t("home.outgoing.pushToTalk.startFirst", { key: pushToTalkKey })}
        </Notice>
      )}

      <LevelMeter
        direction={direction}
        label={t(`home.${direction}.level`)}
        level={level.rms}
        peak={level.peak}
      />
      {status.state === "live" && (
        <VoiceIndicator
          direction={direction}
          speaking={voice.speaking}
          name={t("home.voice.label")}
          label={t(
            voice.speaking ? "home.voice.speaking" : "home.voice.listening",
          )}
          hint={
            voice.sending
              ? t("home.voice.sendingHint")
              : pushToTalk
                ? t("home.voice.keyUpHint")
                : t("home.voice.pausedHint")
          }
        />
      )}

      <div className="ld-translation__captions">
        <span className="ld-translation__captions-label" id={captionsId}>
          {t(captionsOnly ? "home.captionsOnly" : `home.${direction}.captions`)}
        </span>
        <p
          className={`ld-translation__caption ld-translation__caption--${direction}`}
          aria-labelledby={captionsId}
          aria-live="polite"
        >
          {caption.visible ? (
            caption.text
          ) : (
            <span className="ld-translation__caption-empty">
              {t(`home.${direction}.captionsEmpty`)}
            </span>
          )}
        </p>
      </div>

      <p className="ld-route-card__note">{help}</p>
    </div>
  );
}

export default TranslationControls;
