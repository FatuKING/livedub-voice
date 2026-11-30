import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Button from "../components/Button";
import LogoMark from "../components/LogoMark";
import PageHeader from "../components/PageHeader";
import Stepper from "../components/Stepper";
import { useI18n } from "../i18n/context";
import type { MessageKey } from "../i18n/types";
import { completeOnboarding } from "../lib/api";
import {
  ONBOARDING_STEPS,
  type OnboardingMode,
  type OnboardingStep,
} from "../lib/onboarding";
import { PRICE_PER_MINUTE_USD } from "../lib/pricing";
import CableStep from "./CableStep";
import HeadphonesStep from "./HeadphonesStep";
import { ApiKeyStep, StartStep, WelcomeStep } from "./steps";
import "./Onboarding.css";

const TITLES: Record<OnboardingStep, MessageKey> = {
  welcome: "onboarding.welcome.title",
  apiKey: "onboarding.apiKey.title",
  headphones: "onboarding.headphones.title",
  cable: "onboarding.cable.title",
  start: "onboarding.start.title",
};

export interface OnboardingProps {
  mode: OnboardingMode;
  /** Called once the setup is finished or skipped (and remembered, when possible). */
  onDone: () => void;
}

/**
 * First-run setup: five short steps (one card each), each skippable, with a step indicator. Finishing or skipping it
 * marks it as done in the settings, so it does not show again (Settings can run it again).
 */
function Onboarding({ mode, onDone }: OnboardingProps) {
  const { t, format } = useI18n();
  const steps = ONBOARDING_STEPS[mode];
  const [index, setIndex] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const contentRef = useRef<HTMLElement>(null);
  const moved = useRef(false);
  const step = steps[index];
  const last = index === steps.length - 1;

  // After moving between steps, focus the new step's title so it is announced.
  useEffect(() => {
    if (!moved.current) return;
    contentRef.current?.scrollTo?.({ top: 0 });
    contentRef.current?.querySelector<HTMLElement>("h1")?.focus();
  }, [index]);

  function go(next: number) {
    moved.current = true;
    setIndex(next);
  }

  async function finish() {
    setFinishing(true);
    // If it cannot be saved the setup shows again next time: never keep the user here for it.
    await completeOnboarding().catch(() => undefined);
    onDone();
  }

  /** One short line under the title; the key step says what it costs (one side for an hour). */
  function description(): string | undefined {
    switch (step) {
      case "apiKey":
        return t("onboarding.apiKey.description", {
          hourly: format.currency(PRICE_PER_MINUTE_USD * 60, {
            maximumFractionDigits: 0,
          }),
        });
      case "start":
        return mode === "light" ? t("onboarding.start.lightIntro") : undefined;
      default:
        return t(`onboarding.${step}.description`);
    }
  }

  return (
    <div className="ld-shell">
      <aside className="ld-sidebar">
        <div className="ld-brand">
          <LogoMark />
          <span className="ld-brand__name">LiveDub Voice</span>
        </div>
        <Stepper
          label={t("onboarding.stepsLabel")}
          doneLabel={t("onboarding.done")}
          steps={steps.map((id) => ({
            id,
            label: t(`onboarding.steps.${id}`),
          }))}
          current={index}
          onSelect={go}
        />
        <footer className="ld-sidebar__footer ld-onboarding__skip">
          <Button
            variant="ghost"
            disabled={finishing}
            onClick={() => void finish()}
          >
            {t("onboarding.skip")}
          </Button>
          <p>{t("onboarding.skipHint")}</p>
        </footer>
      </aside>

      <main className="ld-content" ref={contentRef}>
        <div className="ld-content__inner">
          <PageHeader title={t(TITLES[step])} description={description()} />
          {step === "welcome" && <WelcomeStep />}
          {step === "apiKey" && <ApiKeyStep />}
          {step === "headphones" && <HeadphonesStep />}
          {step === "cable" && <CableStep />}
          {step === "start" && <StartStep />}
          <div className="ld-onboarding__nav">
            {index > 0 && (
              <Button
                variant="secondary"
                icon={<ArrowLeft size={16} aria-hidden="true" />}
                onClick={() => go(index - 1)}
              >
                {t("onboarding.back")}
              </Button>
            )}
            {last ? (
              <Button
                className="ld-onboarding__next"
                disabled={finishing}
                icon={<Check size={16} aria-hidden="true" />}
                onClick={() => void finish()}
              >
                {t("onboarding.finish")}
              </Button>
            ) : (
              <Button
                className="ld-onboarding__next"
                icon={<ArrowRight size={16} aria-hidden="true" />}
                onClick={() => go(index + 1)}
              >
                {t("onboarding.next")}
              </Button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default Onboarding;
