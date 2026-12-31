"use client";

import { ChevronDown } from "lucide-react";
import { Modal } from "@/components/Modal";

const guideSteps = [
  [
    "Set up your sheets",
    "Start in Personal or use Add sheet to create a separate place for a business or investments. Use the sheet picker to switch before making changes.",
  ],
  [
    "Add your financial accounts",
    "Open Settings → Financial accounts. Add a bank account, wallet, cash balance or investment account. Choose its currency, then enter the balance and date from which you want to start tracking.",
  ],
  [
    "Record income and spending",
    "Choose Add entry. Select an account and enter the amount in its currency. For a batch, switch to Spreadsheet and paste rows with the account names from the current sheet.",
  ],
  [
    "Record an ending balance",
    "Choose Record balance in Overview, Transactions, or on an investment holding. Pick Weekly or Monthly, choose the last date you’re totaling, and enter the balance you see. Open the generated item in Transactions to edit it. Entries dated on or before the balance update are included when calculating the difference.",
  ],
  [
    "Track reimbursements",
    "Save people in Settings → Reimbursement people. Choose Full amount for a complete reimbursement or Split by person to add several claims. Open Reimbursements or Add entries to record a payment or link an existing income entry. Open a payment to delete it or unlink the original income.",
  ],
  [
    "Track investments",
    "Add an investment account, then record contributions or withdrawals between accounts in the same sheet and currency. In Investments, use Update valuation to record its current total value.",
  ],
  [
    "Review and export",
    "Choose Month, Year, or All time. Overview can show one sheet or All sheets, with each currency totaled separately. Select one currency to download a PDF for the selected period.",
  ],
  [
    "Explore the AI demo",
    "Choose fictional scenarios for summaries, the included sample PDF, or split reimbursements. Review and edit the drafts, then submit to a browser-only review ledger. The AI cannot access your private financial records.",
  ],
  [
    "Customize your entry form",
    "In Settings, create income or expense categories and add custom fields such as an invoice reference. Fields appear in both the form and the spreadsheet.",
  ],
] as const;

export function FinanceGuide({ close }: { close: () => void }) {
  return (
    <Modal
      title="Finance Studio guide"
      subtitle="Set up your records, then follow the steps you need."
      onClose={close}
    >
      <ol className="guide-steps">
        {guideSteps.map(([title, body], index) => (
          <li key={title}>
            <details open={index === 0 || undefined}>
              <summary>
                <span>{title}</span>
                <ChevronDown size={17} aria-hidden="true" />
              </summary>
              <p>{body}</p>
            </details>
          </li>
        ))}
      </ol>
      <div className="modal-footer">
        <a className="button quiet push" href="mailto:whiteeorangee@gmail.com">
          Contact support
        </a>
        <button className="button secondary" onClick={close}>
          Done
        </button>
      </div>
    </Modal>
  );
}
