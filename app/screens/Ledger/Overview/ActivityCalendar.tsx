"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { ActivityRow } from "@/components/ActivityRow";
import { Picker } from "@/components/Picker";
import { SectionHeading } from "@/components/SectionHeading";
import {
  activity,
  type Activity,
  type Currency,
  dayLabel,
  isCurrency,
  majorAmount,
  money,
  monthLabel,
  shiftMonth,
  today,
  type Workspace,
} from "@/lib/ledger";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export function ActivityCalendar({
  workspace,
  month,
  currency,
  choices,
  onOpen,
}: {
  workspace: Workspace;
  month: string;
  currency: Currency;
  choices?: Currency[];
  onOpen: (row: Activity) => void;
}) {
  const [selected, setSelected] = useState("");
  const [preferred, setPreferred] = useState(currency);
  const unit = choices?.includes(preferred) ? preferred : currency;
  const groups = new Map<string, { rows: Activity[]; income: number; spending: number }>();
  for (const row of activity(workspace, month, unit)) {
    const day = groups.get(row.date) ?? { rows: [], income: 0, spending: 0 };
    day.rows.push(row);
    if (row.kind === "income") {
      day.income += row.amount;
    }
    if (row.kind === "expense") {
      day.spending -= row.amount;
    }
    groups.set(row.date, day);
  }
  const first = new Date(month + "-01T00:00:00Z");
  const offset = (first.getUTCDay() + 6) % 7;

  const days = new Date(
    Date.parse(shiftMonth(month, 1) + "-01T00:00:00Z") - 86_400_000,
  ).getUTCDate();

  const current = today();

  const day = selected.startsWith(month)
    ? selected
    : current.startsWith(month)
      ? current
      : month + "-01";

  const compactAmount = (amount: number) => compact.format(majorAmount(amount, unit));
  return (
    <section className="panel calendar-panel">
      <SectionHeading
        title="Activity calendar"
        subtitle={monthLabel(month) + " · " + unit}
        action={
          choices && choices.length > 1 ? (
            <Picker
              label="Calendar currency"
              value={unit}
              options={choices.map(code => ({ value: code, label: code }))}
              onValueChange={code => {
                if (isCurrency(code)) {
                  setPreferred(code);
                }
              }}
            />
          ) : undefined
        }
      />
      <div className="activity-calendar" aria-label={monthLabel(month)}>
        {weekdays.map(label => (
          <span className="calendar-weekday" key={label} aria-hidden="true">
            {label}
          </span>
        ))}
        {Array.from({ length: offset }, (_, index) => (
          <span key={"blank" + index} aria-hidden="true" />
        ))}
        {Array.from({ length: days }, (_, index) => {
          const date = month + "-" + String(index + 1).padStart(2, "0");
          const record = groups.get(date);
          const { income = 0, spending = 0 } = record ?? {};
          return (
            <button
              key={date}
              type="button"
              className="calendar-day"
              data-activity={
                spending ? "spending" : income ? "income" : record ? "other" : undefined
              }
              aria-pressed={date === day}
              aria-current={date === current ? "date" : undefined}
              aria-label={
                dayLabel(date) +
                (record
                  ? `, ${record.rows.length} ${record.rows.length === 1 ? "entry" : "entries"}, income ${money(income, unit)}, spending ${money(spending, unit)}`
                  : ", no entries")
              }
              onClick={() => setSelected(date)}
            >
              <span>{index + 1}</span>
              <small aria-hidden="true">
                {income > 0 && <b className="calendar-income">+{compactAmount(income)}</b>}
                {spending > 0 && <b className="calendar-spending">−{compactAmount(spending)}</b>}
                {record && !income && !spending && "•"}
              </small>
            </button>
          );
        })}
      </div>
      <div className="calendar-detail" aria-live="polite">
        <h3>
          <CalendarDays size={17} aria-hidden="true" />
          {dayLabel(day)}
        </h3>
        {groups
          .get(day)
          ?.rows.map(row => (
            <ActivityRow key={row.id} row={row} workspace={workspace} onOpen={onOpen} />
          )) ?? <p>No entries on this date.</p>}
      </div>
    </section>
  );
}
