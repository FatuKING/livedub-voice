import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "../components/Button";
import Card from "../components/Card";
import Notice from "../components/Notice";
import Perforation from "../components/Perforation";
import Select from "../components/Select";
import StatusPill from "../components/StatusPill";
import { useI18n } from "../i18n/context";
import { failureText, type Failure } from "../i18n/errors";
import { getSettings, listAudioDevices, type AudioDevice } from "../lib/api";
import {
  VB_CABLE_URL,
  cableMicName,
  chooseOutputDevice,
  preferredCable,
  virtualCableOutputs,
} from "../lib/onboarding";
import LinkButton from "./LinkButton";
import { useOpenUrl } from "./useOpenUrl";

/**
 * Step 4: the virtual microphone (a virtual cable) for the outgoing translation. A cable found is
 * chosen as the outgoing output right away (the one already chosen, if it is a cable) and the
 * step names the microphone to pick in the call; without one, it explains how to install
 * VB-CABLE and can look again.
 */
function CableStep() {
  const { t, rich } = useI18n();
  /** Every audio device; `null` while looking. */
  const [devices, setDevices] = useState<AudioDevice[] | null>(null);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [chosen, setChosen] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<Failure | null>(null);
  /** Bumped by "Check again" to look once more. */
  const [attempt, setAttempt] = useState(0);
  const [open, openError] = useOpenUrl();

  async function choose(id: string) {
    setChosenId(id);
    setChosen(false);
    setError(null);
    try {
      await chooseOutputDevice("outgoing", id);
      setChosen(true);
    } catch (reason: unknown) {
      setError({ key: "onboarding.cable.saveError", reason });
    }
  }

  useEffect(() => {
    let current = true;
    Promise.all([listAudioDevices(), getSettings()])
      .then(async ([list, settings]) => {
        if (!current) return;
        const cable = preferredCable(
          virtualCableOutputs(list),
          settings.outgoing.outputDeviceId,
        );
        setDevices(list);
        if (!cable) return;
        setChosenId(cable.id);
        await chooseOutputDevice("outgoing", cable.id).then(
          () => current && setChosen(true),
          (reason: unknown) =>
            current && setError({ key: "onboarding.cable.saveError", reason }),
        );
      })
      .catch((reason: unknown) => {
        if (!current) return;
        setDevices((known) => known ?? []);
        setError({ key: "onboarding.cable.listError", reason });
      })
      .finally(() => {
        if (current) setBusy(false);
      });
    return () => {
      current = false;
    };
  }, [attempt]);

  function checkAgain() {
    setBusy(true);
    setError(null);
    setAttempt((value) => value + 1);
  }

  const errorNotice = error && (
    <Notice tone="error">{failureText(error, t)}</Notice>
  );

  if (devices === null) {
    return (
      <Card direction="outgoing">
        <p role="status" className="ld-onboarding__muted">
          {t("onboarding.cable.searching")}
        </p>
      </Card>
    );
  }

  const cables = virtualCableOutputs(devices);
  const cable = cables.find((device) => device.id === chosenId);
  if (cable) {
    const mic = cableMicName(cable, devices);
    return (
      <Card direction="outgoing">
        <div className="ld-onboarding__result">
          {chosen && (
            <StatusPill tone="outgoing">
              {t("onboarding.cable.ready")}
            </StatusPill>
          )}
          <p>
            {mic
              ? rich("onboarding.cable.found", { mic: <strong>{mic}</strong> })
              : t("onboarding.cable.foundUnnamed")}
          </p>
        </div>
        {cables.length > 1 && (
          <div className="ld-onboarding__field">
            <Select
              label={t("onboarding.cable.chooseLabel")}
              value={cable.id}
              options={cables.map((device) => ({
                value: device.id,
                label: device.name,
              }))}
              onChange={(id) => void choose(id)}
            />
          </div>
        )}
        {errorNotice}
      </Card>
    );
  }

  return (
    <Card direction="outgoing">
      <div className="ld-onboarding__result">
        <StatusPill tone="sun">{t("onboarding.cable.missing")}</StatusPill>
      </div>
      <ol className="ld-onboarding__list ld-onboarding__list--numbered">
        <li>{t("onboarding.cable.install1")}</li>
        <li>{t("onboarding.cable.install2")}</li>
        <li>{t("onboarding.cable.install3")}</li>
      </ol>
      <div className="ld-onboarding__buttons">
        <LinkButton
          label={t("onboarding.cable.download")}
          onClick={() => open(VB_CABLE_URL)}
        />
        <Button
          variant="secondary"
          disabled={busy}
          icon={<RefreshCw size={16} aria-hidden="true" />}
          onClick={checkAgain}
        >
          {busy
            ? t("onboarding.cable.checking")
            : t("onboarding.cable.checkAgain")}
        </Button>
      </div>
      {errorNotice}
      {openError}
      <Perforation />
      <p className="ld-onboarding__muted">{t("onboarding.cable.skip")}</p>
    </Card>
  );
}

export default CableStep;
