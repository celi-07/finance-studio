"use client";

import { Picker } from "@/components/Picker";
import { savedPeople } from "./entryRules";

export function PersonInput({
  options,
  value,
  invalid,
  onChange,
}: {
  options: ReturnType<typeof savedPeople>;
  value: string;
  invalid: boolean;
  onChange: (name: string) => void;
}) {
  return (
    <span className="sheet-cell person-input">
      <input
        value={value}
        maxLength={160}
        aria-invalid={invalid}
        onChange={event => onChange(event.target.value)}
      />
      {!!options.length && (
        <Picker
          compact
          label="Choose a saved person"
          options={options}
          value={value}
          onValueChange={onChange}
        />
      )}
    </span>
  );
}
