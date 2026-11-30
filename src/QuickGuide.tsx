import { useId } from "react";
import Card from "./components/Card";
import DirectionBadge from "./components/DirectionBadge";
import Perforation from "./components/Perforation";
import { useI18n } from "./i18n/context";
import type { Direction } from "./lib/languages";
import "./QuickGuide.css";

/** Apps in the microphone table, in order. */
const MIC_APPS = ["discord", "meet", "teams", "whatsapp", "games"] as const;

/** Three short steps for one side: "Hear others" (teal) or "Be heard" (coral). */
function SideSteps({ direction }: { direction: Direction }) {
  const { t, rich } = useI18n();
  const titleId = useId();
  return (
    <section className="ld-guide__side" aria-labelledby={titleId}>
      <h2 className="ld-guide__title" id={titleId}>
        <DirectionBadge direction={direction} />
        {t(`guide.${direction}.title`)}
      </h2>
      <ol className="ld-guide__steps">
        <li>{t(`guide.${direction}.step1`)}</li>
        <li>
          {rich(`guide.${direction}.step2`, {
            button: <strong>{t(`home.${direction}.start`)}</strong>,
          })}
        </li>
        <li>{t(`guide.${direction}.step3`)}</li>
      </ol>
    </section>
  );
}

/**
 * How to use LiveDub Voice, in one card: three steps to hear others, three to be heard, and
 * where to choose the microphone in the usual call apps and games. Shown as the onboarding's
 * last step and from Home ("How to use").
 */
function QuickGuide() {
  const { t } = useI18n();
  const tableId = useId();
  return (
    <Card className="ld-guide">
      <div className="ld-guide__sides">
        <SideSteps direction="incoming" />
        <SideSteps direction="outgoing" />
      </div>
      <Perforation />
      <h2 className="ld-guide__title" id={tableId}>
        {t("guide.mic.title")}
      </h2>
      <table className="ld-guide__table" aria-labelledby={tableId}>
        <thead>
          <tr>
            <th scope="col">{t("guide.mic.app")}</th>
            <th scope="col">{t("guide.mic.where")}</th>
          </tr>
        </thead>
        <tbody>
          {MIC_APPS.map((app) => (
            <tr key={app}>
              <th scope="row">{t(`guide.mic.${app}`)}</th>
              <td>{t(`guide.mic.${app}Where`)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

export default QuickGuide;
