import "@fontsource-variable/plus-jakarta-sans";
import "../styles/tokens.css";
import React from "react";
import ReactDOM from "react-dom/client";
import I18nProvider from "../i18n/I18nProvider";
import { getSettings, type Settings } from "../lib/api";
import CaptionsOverlay from "./CaptionsOverlay";

// The overlay window: it only listens to the caption events and its settings. The saved settings
// are read first so it never flashes the wrong language or style.
void getSettings()
  .catch((): Settings | null => null)
  .then((settings) => {
    ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
      <React.StrictMode>
        <I18nProvider preference={settings?.uiLanguage ?? "system"}>
          <CaptionsOverlay initial={settings?.overlay ?? null} />
        </I18nProvider>
      </React.StrictMode>,
    );
  });
