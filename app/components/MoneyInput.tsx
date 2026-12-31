"use client";

import type { ComponentProps } from "react";
import { type Currency, formatMoneyInput } from "@/lib/ledger";

export function MoneyInput({
  currency,
  ...props
}: Omit<ComponentProps<"input">, "type" | "inputMode" | "onBlur"> & { currency: Currency }) {
  return (
    <input
      {...props}
      inputMode="decimal"
      onBlur={event => {
        const input = event.currentTarget;
        input.value = formatMoneyInput(input.value, currency);
      }}
    />
  );
}
