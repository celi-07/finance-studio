"use client";

import { Check, ChevronDown, Users } from "lucide-react";
import { DropdownMenu } from "radix-ui";

export function ReimbursementPeople({
  people,
  selected,
  onChange,
}: {
  people: string[];
  selected: string[];
  onChange: (people: string[]) => void;
}) {
  const options = [...new Set([...people, ...selected])].sort((a, b) => a.localeCompare(b));

  const label =
    selected.length > 1 ? selected.length + " people selected" : (selected[0] ?? "All people");

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        type="button"
        className="picker-trigger person-filter"
        aria-label={"Filter by person, " + label}
        disabled={!options.length}
      >
        <Users size={17} className="picker-leading" aria-hidden="true" />
        <span className="picker-value">{label}</span>
        <ChevronDown size={15} className="picker-chevron" aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="picker-menu person-menu"
          aria-label="Filter reimbursements by person"
          align="start"
          sideOffset={7}
          collisionPadding={12}
        >
          <DropdownMenu.CheckboxItem
            className="picker-option"
            checked={!selected.length}
            data-selected={!selected.length || undefined}
            onSelect={() => onChange([])}
          >
            All people
            <DropdownMenu.ItemIndicator className="picker-check">
              <Check size={15} aria-hidden="true" />
            </DropdownMenu.ItemIndicator>
          </DropdownMenu.CheckboxItem>
          <DropdownMenu.Separator className="person-menu-divider" />
          <DropdownMenu.Group className="picker-options" aria-label="People">
            {options.map(person => {
              const checked = selected.includes(person);
              return (
                <DropdownMenu.CheckboxItem
                  key={person}
                  className="picker-option"
                  checked={checked}
                  data-selected={checked || undefined}
                  textValue={person}
                  onSelect={event => event.preventDefault()}
                  onCheckedChange={next =>
                    onChange(
                      next ? [...selected, person] : selected.filter(name => name !== person),
                    )
                  }
                >
                  <span>{person}</span>
                  <DropdownMenu.ItemIndicator className="picker-check">
                    <Check size={15} aria-hidden="true" />
                  </DropdownMenu.ItemIndicator>
                </DropdownMenu.CheckboxItem>
              );
            })}
          </DropdownMenu.Group>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
