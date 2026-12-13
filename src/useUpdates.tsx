import { Channel, invoke } from "@tauri-apps/api/core";
import { Download, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import Button from "./components/Button";
import Card from "./components/Card";
import Dialog from "./components/Dialog";
import Notice from "./components/Notice";
import { useI18n } from "./i18n/context";
import type { AppInfo } from "./lib/api";
import "./updates.css";

interface Offer {
  version: string;
  notes: string | null;
  notesEs: string | null;
}

type Progress =
  | { phase: "downloading"; percent?: number }
  | { phase: "verifying" | "installing" };

type Check = "idle" | "checking" | "current" | "failed";
type Failure = "busy" | "download" | "verify" | "install";

export function useUpdates(info: AppInfo | null, onboarding: boolean) {
  const { t, locale } = useI18n();
  const checked = useRef(false);
  const [status, setStatus] = useState<Check>("idle");
  const [offer, setOffer] = useState<Offer | null>(null);
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<Failure | null>(null);

  const check = useCallback(async () => {
    checked.current = true;
    setStatus("checking");
    setError(null);
    setOffer(null);
    setOpen(false);
    try {
      const next = await invoke<Offer | null>("check_for_update");
      setStatus(next ? "idle" : "current");
      setOffer(next);
      setOpen(!!next);
    } catch {
      // Offline launches stay quiet. Settings always shows the result and retry.
      setStatus("failed");
    }
  }, []);

  useEffect(() => {
    if (onboarding || info?.profile !== "release" || checked.current) return;
    const timer = window.setTimeout(() => void check(), 0);
    return () => window.clearTimeout(timer);
  }, [check, info, onboarding]);

  async function install(version: string) {
    if (progress) return;
    setError(null);
    setProgress({ phase: "downloading" });
    const channel = new Channel<Progress>();
    channel.onmessage = setProgress;
    try {
      await invoke("install_update", { version, progress: channel });
    } catch (reason) {
      channel.onmessage = () => {};
      setProgress(null);
      setError(
        reason === "busy" || reason === "verify" || reason === "download"
          ? reason
          : "install",
      );
    }
  }

  function dismiss() {
    if (progress) return;
    setOpen(false);
    setError(null);
  }

  const notes = locale === "es" ? offer?.notesEs || offer?.notes : offer?.notes;
  const available = t("updates.available", { version: offer?.version ?? "" });
  const percent =
    progress?.phase === "downloading" ? progress.percent : undefined;

  const card = (
    <Card
      title={t("updates.title")}
      aria-label={t("updates.title")}
      aside={info && <span className="mono">v{info.version}</span>}
    >
      {status === "failed" ? (
        <Notice tone="error">{t("updates.failed")}</Notice>
      ) : (
        <p className="ld-setup-card__text" role="status">
          {offer ? available : t(`updates.${status}`)}
        </p>
      )}
      <div className="ld-updates__actions">
        {offer && (
          <Button onClick={() => setOpen(true)}>{t("updates.review")}</Button>
        )}
        <Button
          variant="secondary"
          icon={<RefreshCw size={16} aria-hidden />}
          disabled={status === "checking" || !!progress}
          onClick={() => void check()}
        >
          {t("updates.check")}
        </Button>
      </div>
    </Card>
  );

  const dialog = open && offer && (
    <Dialog
      title={available}
      onDismiss={dismiss}
      actions={
        <>
          <Button
            variant="secondary"
            aria-disabled={!!progress}
            onClick={dismiss}
          >
            {t("updates.later")}
          </Button>
          {error === "verify" ? (
            <Button onClick={() => void check()}>{t("updates.check")}</Button>
          ) : (
            <Button
              aria-disabled={!!progress}
              icon={<Download size={16} aria-hidden />}
              onClick={() => void install(offer.version)}
            >
              {t("updates.now")}
            </Button>
          )}
        </>
      }
    >
      {notes && <p className="ld-updates__notes">{notes}</p>}
      {progress ? (
        <div role="status">
          {t(`updates.${progress.phase}`)}
          {percent !== undefined && ` ${percent}%`}
          <progress
            className="ld-updates__progress"
            max={100}
            value={percent}
            aria-label={t(`updates.${progress.phase}`)}
          />
        </div>
      ) : (
        <p className="ld-dialog__hint">{t("updates.restart")}</p>
      )}
      {error && <Notice tone="error">{t(`updates.${error}`)}</Notice>}
    </Dialog>
  );

  return { card, dialog };
}
