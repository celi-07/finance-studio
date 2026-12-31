"use client";

import { CalendarDays } from "lucide-react";
import { years } from "./calendar";
import { Picker } from "./index";
import { ReportingMonth } from "./ReportingMonth";

export type PeriodMode = "month" | "year" | "all";

export function ReportingPeriod({
  value,
  mode,
  onChange,
  onModeChange,
}: {
  value: string;
  mode: PeriodMode;
  onChange: (month: string) => void;
  onModeChange: (mode: PeriodMode) => void;
}) {
  return (
    <div className="reporting-period">
      <Picker
        label="Reporting period"
        value={mode}
        onValueChange={next => {
          if (next === "month" || next === "year" || next === "all") {
            onModeChange(next);
          }
        }}
        options={[
          { value: "month", label: "Month" },
          { value: "year", label: "Year" },
          { value: "all", label: "All time" },
        ]}
      />
      {mode === "month" && <ReportingMonth value={value} onChange={onChange} />}
      {mode === "year" && (
        <Picker
          label="Reporting year"
          icon={CalendarDays}
          value={value.slice(0, 4)}
          options={years.map(year => ({ value: year, label: year }))}
          onValueChange={year => onChange(year + value.slice(4))}
        />
      )}
    </div>
  );
}
