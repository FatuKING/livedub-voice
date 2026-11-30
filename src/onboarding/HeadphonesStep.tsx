import { useEffect, useRef, useState } from "react";
import Card from "../components/Card";
import Notice from "../components/Notice";
import Select from "../components/Select";
import { useT } from "../i18n/context";
import { failureText, type Failure } from "../i18n/errors";
import { getSettings, listAudioDevices, type AudioDevice } from "../lib/api";
import {
  SYSTEM_DEFAULT_VALUE,
  deviceIdFromValue,
  deviceOptions,
} from "../lib/devices";
import { chooseOutputDevice } from "../lib/onboarding";

/**
 * Step 3: the headphones the translation of others plays on. A choice is saved at once as the
 * incoming output (like the cable step does for the outgoing one).
 */
function HeadphonesStep() {
  const t = useT();
  /** Devices from the core; `null` while loading. */
  const [devices, setDevices] = useState<AudioDevice[] | null>(null);
  /** The saved incoming output (`null` = system default). */
  const [outputId, setOutputId] = useState<string | null>(null);
  const [error, setError] = useState<Failure | null>(null);
  // Saves run one after another so a quick second choice never lands before the first.
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    let current = true;
    Promise.all([listAudioDevices(), getSettings()])
      .then(([list, settings]) => {
        if (!current) return;
        setDevices(list);
        setOutputId(settings.incoming.outputDeviceId);
      })
      .catch((reason: unknown) => {
        if (!current) return;
        setDevices([]);
        setError({ key: "onboarding.headphones.listError", reason });
      });
    return () => {
      current = false;
    };
  }, []);

  function change(value: string) {
    const id = deviceIdFromValue(value);
    setError(null);
    setOutputId(id);
    const save = () => chooseOutputDevice("incoming", id);
    queue.current = queue.current.then(save, save).catch((reason: unknown) => {
      setError({ key: "onboarding.headphones.saveError", reason });
    });
  }

  return (
    <Card direction="incoming">
      <div className="ld-onboarding__field">
        <Select
          label={t("onboarding.headphones.label")}
          value={outputId ?? SYSTEM_DEFAULT_VALUE}
          options={deviceOptions({
            devices,
            kind: "output",
            savedId: outputId,
            t,
          })}
          disabled={devices === null}
          onChange={change}
        />
      </div>
      <Notice tone="warning">{t("onboarding.headphones.speakers")}</Notice>
      {error && <Notice tone="error">{failureText(error, t)}</Notice>}
    </Card>
  );
}

export default HeadphonesStep;
