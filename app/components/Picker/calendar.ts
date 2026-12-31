import { monthLabel } from "@/lib/ledger";

export const firstMonth = "1900-01";

export const lastMonth = "2199-12";

export const monthNames = Array.from({ length: 12 }, (_, index) =>
  monthLabel("2000-" + String(index + 1).padStart(2, "0")).replace(/ 2000$/, ""),
);

export const years = Array.from({ length: 300 }, (_, index) => String(1900 + index));

export const toCalendarDate = (iso: string) => {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
};

export const fromCalendarDate = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(part => String(part).padStart(2, "0"))
    .join("-");
