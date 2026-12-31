import type { ChatMessage, DraftPreview, ReportEvidence } from "@/lib/ai-contract";
import { parseMoney, type ReimbursementMode } from "@/lib/ledger";

export type Message = ChatMessage & { id: string; evidence?: ReportEvidence[]; recorded?: boolean };

export const modeFor = (p: DraftPreview): ReimbursementMode =>
  p.draft.people?.length
    ? "split"
    : !p.draft.reimbursable
      ? "none"
      : parseMoney(p.draft.reimbursable, p.currency) === parseMoney(p.draft.amount, p.currency)
        ? "full"
        : "partial";
