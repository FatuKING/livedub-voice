import { ExternalLink } from "lucide-react";
import Button from "../components/Button";

/** A browser link styled as a secondary button. */
function LinkButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      variant="secondary"
      icon={<ExternalLink size={16} aria-hidden="true" />}
      onClick={onClick}
    >
      {label}
    </Button>
  );
}

export default LinkButton;
