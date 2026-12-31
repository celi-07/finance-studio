import type { ChatMessage, DraftPreview, ReportEvidence } from "@/lib/ai-contract";
import { parseMoney, type ReimbursementMode } from "@/lib/ledger";

export type DownloadFile = { url: string; filename: string };

export type Message = ChatMessage & {
  id: string;
  evidence?: ReportEvidence[];
  downloads?: DownloadFile[];
  instant?: boolean;
};

export const modeFor = (p: DraftPreview): ReimbursementMode =>
  p.draft.people?.length
    ? "split"
    : !p.draft.reimbursable
      ? "none"
      : parseMoney(p.draft.reimbursable, p.currency) === parseMoney(p.draft.amount, p.currency)
        ? "full"
        : "partial";
