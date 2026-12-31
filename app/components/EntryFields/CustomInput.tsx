"use client";

import { Picker } from "@/components/Picker";
import { DatePicker } from "@/components/Picker/DatePicker";
import { type Field as Definition, groupNumber } from "@/lib/ledger";

export function CustomInput({
  definition,
  value,
  set,
  invalid,
  prior,
}: {
  definition: Definition;
  value: string | boolean | undefined;
  set: (value: string | boolean) => void;
  invalid?: boolean;
  prior?: boolean;
}) {
  const current = typeof value === "string" ? value : "";
  if (definition.field_type === "checkbox") {
    return (
      <input
        aria-invalid={invalid}
        type="checkbox"
        checked={value === true}
        onChange={event => set(event.target.checked)}
      />
    );
  }
  if (definition.field_type === "select") {
    return (
      <Picker
        label={definition.label}
        invalid={invalid}
        value={current}
        onValueChange={set}
        options={[
          { value: "", label: "Select an option" },
          ...(prior && current && !definition.options.includes(current)
            ? [{ value: current, label: current + " (previous option)" }]
            : []),
          ...definition.options.map(option => ({ value: option, label: option })),
        ]}
      />
    );
  }
  if (definition.field_type === "date") {
    return (
      <DatePicker
        label={definition.label}
        value={current}
        onChange={set}
        invalid={invalid}
        required={definition.required}
      />
    );
  }
  return (
    <input
      aria-invalid={invalid}
      value={current}
      onBlur={() => {
        if (definition.field_type === "number") {
          set(groupNumber(current));
        }
      }}
      inputMode={definition.field_type === "number" ? "decimal" : undefined}
      onChange={event => set(event.target.value)}
    />
  );
}
