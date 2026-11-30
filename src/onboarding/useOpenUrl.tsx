import { openUrl } from "@tauri-apps/plugin-opener";
import { useState } from "react";
import Notice from "../components/Notice";
import { useT } from "../i18n/context";
import { failureText, type Failure } from "../i18n/errors";

/** Opens a URL in the browser; returns the opener and the notice to show if it fails. */
export function useOpenUrl() {
  const t = useT();
  const [error, setError] = useState<Failure | null>(null);
  function open(url: string) {
    setError(null);
    openUrl(url).catch((reason: unknown) =>
      setError({ key: "onboarding.openError", reason }),
    );
  }
  const notice = error && <Notice tone="error">{failureText(error, t)}</Notice>;
  return [open, notice] as const;
}
