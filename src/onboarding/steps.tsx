import ApiKeyCard from "../ApiKeyCard";
import Card from "../components/Card";
import DirectionBadge from "../components/DirectionBadge";
import Notice from "../components/Notice";
import Perforation from "../components/Perforation";
import { useT } from "../i18n/context";
import { OPENAI_API_KEYS_URL } from "../lib/onboarding";
import { OPENAI_LIMITS_URL } from "../lib/usage";
import QuickGuide from "../QuickGuide";
import { UiLanguageSelect } from "../UiLanguageCard";
import LinkButton from "./LinkButton";
import { useOpenUrl } from "./useOpenUrl";

/** Step 1: what the app does, and the panel language (applied and saved at once). */
export function WelcomeStep() {
  const t = useT();
  return (
    <Card>
      <ul className="ld-onboarding__sides">
        <li>
          <DirectionBadge direction="incoming" />
          {t("onboarding.welcome.hearOthers")}
        </li>
        <li>
          <DirectionBadge direction="outgoing" />
          {t("onboarding.welcome.beHeard")}
        </li>
      </ul>
      <p className="ld-onboarding__muted">{t("onboarding.welcome.time")}</p>
      <Perforation />
      <UiLanguageSelect showHint={false} />
    </Card>
  );
}

/** Step 2: how to get a key, the key itself (saved and checked for free), and a spending limit. */
export function ApiKeyStep() {
  const t = useT();
  const [open, openError] = useOpenUrl();
  return (
    <Card>
      <ol className="ld-onboarding__list ld-onboarding__list--numbered">
        <li>{t("onboarding.apiKey.step1")}</li>
        <li>{t("onboarding.apiKey.step2")}</li>
      </ol>
      <div className="ld-onboarding__buttons">
        <LinkButton
          label={t("onboarding.apiKey.open")}
          onClick={() => open(OPENAI_API_KEYS_URL)}
        />
      </div>
      <ApiKeyCard bare />
      <Perforation />
      <div className="ld-onboarding__tip">
        <p className="ld-onboarding__muted">{t("onboarding.apiKey.tip")}</p>
        <LinkButton
          label={t("onboarding.apiKey.setLimit")}
          onClick={() => open(OPENAI_LIMITS_URL)}
        />
      </div>
      {openError}
    </Card>
  );
}

/** Last step: what is sent where, then the quick guide (also on Home). */
export function StartStep() {
  const t = useT();
  return (
    <>
      <Notice>{t("onboarding.start.privacy")}</Notice>
      <QuickGuide />
    </>
  );
}
