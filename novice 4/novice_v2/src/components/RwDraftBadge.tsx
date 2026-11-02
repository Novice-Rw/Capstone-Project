import { RW_REVIEW_STATUS } from "../data/evidence";
import type { Lang } from "../data/curriculum";

type Props = { lang: Lang };

/**
 * Shown while the interface is in Kinyarwanda and the copy has not yet been
 * through native-speaker and clinical review. Draft translations of clinical
 * instructions are worth showing — but not worth passing off as finished.
 */
export default function RwDraftBadge({ lang }: Props) {
  if (lang !== "rw" || RW_REVIEW_STATUS.reviewed) return null;

  return (
    <div
      className="rounded-xl border px-4 py-2.5 flex items-start gap-2.5 text-xs mb-6"
      style={{
        background: "rgba(245,158,11,0.07)",
        borderColor: "rgba(245,158,11,0.3)",
        color: "var(--muted-foreground)",
      }}
    >
      <div className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: "#f59e0b" }} />
      <span className="leading-relaxed">{RW_REVIEW_STATUS.note.rw}</span>
    </div>
  );
}
