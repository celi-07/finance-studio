"use client";

import { type CSSProperties, useState } from "react";
import { ArrowRight, FileClock, HandCoins, Plus, TicketCheck } from "lucide-react";
import { Empty } from "@/components/Empty";
import { Metric } from "@/components/Metric";
import {
  accountName,
  claims,
  type Currency,
  dayLabel,
  money,
  paymentKey,
  type Receipt,
  reimbursementReport,
  today,
  type Workspace,
} from "@/lib/ledger";
import { ReimbursementPeople } from "./ReimbursementPeople";

const claimStatuses = ["All", "Pending", "Partial", "Settled"];

export function Reimbursements({
  workspace,
  period,
  currency,
  selectedPeople,
  onPeopleChange,
  onReceive,
  onOpen,
  onPayment,
}: {
  workspace: Workspace;
  period: string;
  currency: Currency;
  onReceive: (id: string) => void;
  onOpen: (id: string) => void;
  onPayment: (receipt: Receipt) => void;
  selectedPeople: string[];
  onPeopleChange: (people: string[]) => void;
}) {
  const format = (amount: number) => money(amount, currency);
  const [status, setStatus] = useState("All");
  const report = reimbursementReport(workspace, period, selectedPeople);
  const paymentCount = new Set(report.receipts.map(paymentKey)).size;

  const canReceive = new Set(
    claims(workspace)
      .filter(claim => claim.remaining > 0 && claim.entry.occurred_on <= today())
      .map(claim => claim.key),
  );

  const matching = report.claims
    .filter(claim => status === "All" || status === claim.status)
    .toSorted(
      (a, b) =>
        Number(a.remaining === 0) - Number(b.remaining === 0) ||
        b.entry.occurred_on.localeCompare(a.entry.occurred_on),
    );

  const groups = Map.groupBy(matching, claim => claim.counterparty);
  return (
    <>
      <div className="metric-grid">
        <Metric
          title="Outstanding at period end"
          value={format(report.outstanding)}
          hint="Includes earlier unpaid claims"
          tone="amber"
          icon={HandCoins}
          period={period}
        />
        <Metric
          title="Received this period"
          value={format(report.collected)}
          hint={paymentCount + (paymentCount === 1 ? " payment" : " payments")}
          tone="mint"
          icon={TicketCheck}
          period={period}
        />
        <Metric
          title="Open claims"
          value={report.claims.filter(claim => claim.remaining).length}
          hint={report.claims.filter(claim => claim.overdue).length + " overdue at reporting date"}
          tone="orchid"
          icon={FileClock}
          period={period}
        />
      </div>
      <div className="claim-filters">
        <ReimbursementPeople
          people={report.people}
          selected={selectedPeople}
          onChange={onPeopleChange}
        />
        <div
          className="status-tabs segmented"
          style={{ "--selection": claimStatuses.indexOf(status) } as CSSProperties}
          role="group"
          aria-label="Filter by status"
        >
          {claimStatuses.map(label => (
            <button key={label} aria-pressed={status === label} onClick={() => setStatus(label)}>
              {label}
            </button>
          ))}
        </div>
        <small className="muted">PDF uses the people selected here.</small>
      </div>
      {!groups.size && (
        <div className="panel">
          <Empty
            title="No matching claims"
            description={
              selectedPeople.length || status !== "All"
                ? "Choose other people or clear the filters to see more claims."
                : "Reimbursable expenses, payments, and earlier outstanding claims appear here."
            }
            action={
              selectedPeople.length || status !== "All" ? (
                <button
                  className="button secondary"
                  onClick={() => {
                    onPeopleChange([]);
                    setStatus("All");
                  }}
                >
                  Clear filters
                </button>
              ) : undefined
            }
            icon={HandCoins}
          />
        </div>
      )}
      {Array.from(groups, ([person, personClaims]) => (
        <section className="claim-group" key={person}>
          <h2>{person}</h2>
          <div className="claim-grid">
            {personClaims.map(claim => (
              <article className="panel claim-card" key={claim.key}>
                <div>
                  <div className="claim-top">
                    <span
                      className={
                        "pill " +
                        (claim.status === "Settled"
                          ? "green"
                          : claim.status === "Partial"
                            ? "blue"
                            : "amber")
                      }
                    >
                      {claim.status}
                    </span>
                    {claim.overdue && <span className="pill rose">Overdue</span>}
                  </div>
                  <button className="text-link claim-title" onClick={() => onOpen(claim.entry.id)}>
                    {claim.entry.description}
                    <ArrowRight size={15} />
                  </button>
                  <p>
                    {claim.due_on
                      ? "Due " + dayLabel(claim.due_on)
                      : "Recorded " + dayLabel(claim.entry.occurred_on)}
                  </p>
                </div>
                <div>
                  <div className="claim-amount">
                    <span>Outstanding</span>
                    <strong>{format(claim.remaining)}</strong>
                  </div>
                  <progress
                    aria-label="Reimbursement progress"
                    max={claim.amount_minor}
                    value={claim.paid}
                  />
                  <div className="claim-caption">
                    <span>{format(claim.paid)} received</span>
                    <span>{format(claim.amount_minor)} claimed</span>
                  </div>
                </div>
                {(claim.receipts.length > 0 ||
                  (claim.remaining > 0 && canReceive.has(claim.key))) && (
                  <div className="claim-actions">
                    {claim.receipts.length > 0 && (
                      <details className="receipt-list">
                        <summary>
                          {claim.receipts.length}{" "}
                          {claim.receipts.length === 1 ? "payment" : "payments"}
                        </summary>
                        {claim.receipts.map(receipt => (
                          <button type="button" key={receipt.id} onClick={() => onPayment(receipt)}>
                            <span>
                              {dayLabel(receipt.received_on)} ·{" "}
                              {accountName(workspace, receipt.account_id)}
                            </span>
                            <strong>{format(receipt.amount_minor)}</strong>
                            <ArrowRight size={14} aria-hidden="true" />
                          </button>
                        ))}
                      </details>
                    )}
                    {!!claim.remaining && canReceive.has(claim.key) && (
                      <button className="button secondary" onClick={() => onReceive(claim.key)}>
                        <Plus size={16} /> Receive payment
                      </button>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
