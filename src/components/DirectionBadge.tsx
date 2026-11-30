import { Headphones, Mic } from "lucide-react";
import type { Direction } from "../lib/languages";
import "./DirectionBadge.css";

const ICONS = { incoming: Headphones, outgoing: Mic } as const;

/**
 * Round icon in a direction's color: headphones for incoming (you hear others), a microphone
 * for outgoing (others hear you). Decorative: the text next to it says which side it is.
 */
function DirectionBadge({ direction }: { direction: Direction }) {
  const Icon = ICONS[direction];
  return (
    <span
      className={`ld-direction-badge ld-direction-badge--${direction}`}
      aria-hidden="true"
    >
      <Icon size={16} />
    </span>
  );
}

export default DirectionBadge;
