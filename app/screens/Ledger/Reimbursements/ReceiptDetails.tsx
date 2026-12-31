"use client";

import { Modal } from "@/components/Modal";
import {
  accountName,
  currencyForAccount,
  dayLabel,
  type Entry,
  entryClaims,
  money,
  type Receipt,
  type Workspace,
} from "@/lib/ledger";

export function ReceiptDetails({
  data,
  receipt,
  paymentRows,
  paymentAmount,
  groupedPayment,
  receiptExpense,
  receiptPerson,
  onDelete,
  close,
}: {
  data: Workspace;
  receipt: Receipt;
  paymentRows: Receipt[];
  paymentAmount: number;
  groupedPayment: boolean;
  receiptExpense?: Entry | null;
  receiptPerson?: ReturnType<typeof entryClaims>[number] | null;
  onDelete: () => void;
  close: () => void;
}) {
  return (
    <Modal
      title="Reimbursement payment"
      subtitle={groupedPayment ? paymentRows.length + " claims" : receiptExpense?.description}
      onClose={close}
    >
      <dl className="compact-details receipt-detail">
        {!groupedPayment && receiptPerson && (
          <div>
            <dt>Paid by</dt>
            <dd>{receiptPerson.counterparty}</dd>
          </div>
        )}
        <div>
          <dt>Received</dt>
          <dd>{dayLabel(receipt.received_on)}</dd>
        </div>
        <div>
          <dt>Account</dt>
          <dd>{accountName(data, receipt.account_id)}</dd>
        </div>
        <div>
          <dt>Amount</dt>
          <dd>{money(paymentAmount, currencyForAccount(data, receipt.account_id))}</dd>
        </div>
        {groupedPayment &&
          paymentRows.map(row => {
            const expense = data.transactions.find(entry => entry.id === row.expense_id);

            const share =
              expense &&
              entryClaims(expense).find(item => item.id === (row.claim_id ?? expense.id));

            return (
              <div key={row.id}>
                <dt>{[share?.counterparty, expense?.description].filter(Boolean).join(" · ")}</dt>
                <dd>{money(row.amount_minor, currencyForAccount(data, row.account_id))}</dd>
              </div>
            );
          })}
        {receipt.notes && (
          <div>
            <dt>Notes</dt>
            <dd>{receipt.notes}</dd>
          </div>
        )}
      </dl>
      <div className="modal-footer">
        <button className="button danger quiet push" onClick={onDelete}>
          {receipt.income_entry_id ? "Unlink payment" : "Delete payment"}
        </button>
        <button className="button secondary" onClick={close}>
          Done
        </button>
      </div>
    </Modal>
  );
}
