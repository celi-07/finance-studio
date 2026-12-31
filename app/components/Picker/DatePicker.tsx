"use client";

import { useCallback, useState } from "react";
import { DayPicker } from "react-day-picker";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Popover } from "radix-ui";
import { dayLabel, shiftMonth, today } from "@/lib/ledger";
import {
  firstMonth,
  fromCalendarDate,
  lastMonth,
  monthNames,
  toCalendarDate,
  years,
} from "./calendar";
import { Picker } from "./index";

export function DatePicker({
  label,
  name,
  value,
  defaultValue = "",
  onChange,
  min,
  max,
  invalid,
  required,
  compact,
}: {
  label: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (date: string) => void;
  min?: string;
  max?: string;
  invalid?: boolean;
  required?: boolean;
  compact?: boolean;
}) {
  const [local, setLocal] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState((value || defaultValue || today()).slice(0, 7));
  const [container, setContainer] = useState<HTMLDialogElement | null>(null);
  const [captionPortal, setCaptionPortal] = useState<HTMLDivElement | null>(null);

  const bind = useCallback(
    (button: HTMLButtonElement | null) => setContainer(button?.closest("dialog") ?? null),
    [],
  );

  const selected = value ?? local;
  const lower = toCalendarDate(min || "1900-01-01");
  const upper = toCalendarDate(max || "2199-12-31");
  const current = toCalendarDate(today());
  const minMonth = (min || firstMonth).slice(0, 7);
  const maxMonth = (max || lastMonth).slice(0, 7);

  const clampMonth = (month: string) =>
    month < minMonth ? minMonth : month > maxMonth ? maxMonth : month;

  const shown = clampMonth(visibleMonth);

  const select = (date: string) => {
    if (value === undefined) {
      setLocal(date);
    }
    onChange?.(date);
    setOpen(false);
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={next => {
        if (next) {
          setVisibleMonth((selected || today()).slice(0, 7));
        }
        setOpen(next);
      }}
    >
      {name && <input type="hidden" name={name} value={selected} />}
      <Popover.Trigger
        ref={bind}
        className={compact ? "cell-choice" : "picker-trigger date-trigger"}
        type="button"
        aria-label={label + (selected ? ", " + dayLabel(selected) : "")}
        aria-invalid={invalid}
      >
        <CalendarDays size={16} className="picker-leading" aria-hidden="true" />
        {!compact && (
          <>
            <span className="picker-value">{selected ? dayLabel(selected) : "Choose a date"}</span>
            <ChevronDown className="picker-chevron" size={15} aria-hidden="true" />
          </>
        )}
      </Popover.Trigger>
      <Popover.Portal container={container ?? undefined}>
        <Popover.Content
          className="month-popover day-popover"
          aria-label={label}
          align="start"
          sideOffset={8}
          collisionPadding={10}
        >
          <div className="date-caption" ref={setCaptionPortal}>
            <button
              type="button"
              className="icon-button"
              aria-label="Previous calendar month"
              disabled={shown <= minMonth}
              onClick={() => setVisibleMonth(shiftMonth(shown, -1))}
            >
              <ChevronLeft size={17} />
            </button>
            <Picker
              label="Calendar month"
              value={shown.slice(5)}
              portalContainer={captionPortal}
              onValueChange={month => setVisibleMonth(shown.slice(0, 5) + month)}
              options={monthNames.flatMap((name, index) => {
                const month = String(index + 1).padStart(2, "0");
                const candidate = shown.slice(0, 5) + month;
                return candidate < minMonth || candidate > maxMonth
                  ? []
                  : [{ value: month, label: name }];
              })}
            />
            <Picker
              label="Calendar year"
              value={shown.slice(0, 4)}
              portalContainer={captionPortal}
              onValueChange={year => setVisibleMonth(clampMonth(year + shown.slice(4)))}
              options={years
                .filter(year => year >= minMonth.slice(0, 4) && year <= maxMonth.slice(0, 4))
                .map(year => ({ value: year, label: year }))}
            />
            <button
              type="button"
              className="icon-button"
              aria-label="Next calendar month"
              disabled={shown >= maxMonth}
              onClick={() => setVisibleMonth(shiftMonth(shown, 1))}
            >
              <ChevronRight size={17} />
            </button>
          </div>
          <DayPicker
            mode="single"
            required={false}
            autoFocus
            weekStartsOn={1}
            hideNavigation
            startMonth={lower}
            endMonth={upper}
            today={current}
            month={toCalendarDate(shown + "-01")}
            onMonthChange={date => setVisibleMonth(clampMonth(fromCalendarDate(date).slice(0, 7)))}
            selected={selected ? toCalendarDate(selected) : undefined}
            disabled={[{ before: lower }, { after: upper }]}
            onSelect={(date, clicked) => select(fromCalendarDate(date ?? clicked))}
          />
          {!required && selected && (
            <button type="button" className="button quiet" onClick={() => select("")}>
              Clear date
            </button>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
