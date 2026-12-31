"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Select } from "@base-ui/react/select";
import { Check, ChevronDown, type LucideIcon } from "lucide-react";

type Option = { value: string; label: string; swatch?: string; disabled?: boolean };

type PickerProps = {
  label: string;
  options: Option[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  name?: string;
  icon?: LucideIcon;
  disabled?: boolean;
  invalid?: boolean;
  portalContainer?: HTMLElement | null;
  compact?: boolean;
};

export function Picker({
  label,
  options,
  value,
  defaultValue = "",
  onValueChange,
  name,
  icon: Icon,
  disabled,
  invalid,
  portalContainer,
  compact,
}: PickerProps) {
  const [uncontrolled, setUncontrolled] = useState(defaultValue);
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  const [open, setOpen] = useState(false);
  const scrollDismissal = useRef<HTMLElement | null>(null);
  const selection = value ?? uncontrolled;

  const setTrigger = useCallback(
    (node: HTMLButtonElement | null) => setDialog(node?.closest("dialog") ?? null),
    [],
  );

  useEffect(() => {
    const scrollArea = dialog?.querySelector<HTMLElement>(":scope > .modal-scroll");
    if (!open || !scrollArea) {
      return;
    }

    // The list is portaled beside this region, so only scrolling the form dismisses it.
    const dismiss = () => {
      scrollDismissal.current = scrollArea;
      setOpen(false);
    };

    scrollArea.addEventListener("scroll", dismiss, { passive: true, once: true });
    return () => scrollArea.removeEventListener("scroll", dismiss);
  }, [dialog, open]);

  return (
    <Select.Root
      items={options}
      value={selection}
      disabled={disabled}
      modal={!dialog && !portalContainer}
      open={open}
      onOpenChange={next => {
        if (next) {
          scrollDismissal.current = null;
        }
        setOpen(next);
      }}
      onValueChange={next => {
        if (next === null) {
          return;
        }
        if (value === undefined) {
          setUncontrolled(next);
        }
        onValueChange?.(next);
      }}
    >
      {name && <input type="hidden" name={name} value={selection} disabled={disabled} />}
      <Select.Trigger
        className={compact ? "cell-choice" : "picker-trigger"}
        type="button"
        aria-label={label}
        aria-invalid={invalid}
        ref={setTrigger}
      >
        {Icon && <Icon size={16} className="picker-leading" aria-hidden="true" />}
        {!compact && (
          <Select.Value className="picker-value" placeholder="Choose an option">
            {options.find(option => option.value === selection)?.label}
          </Select.Value>
        )}
        <ChevronDown className="picker-chevron" size={15} aria-hidden="true" />
      </Select.Trigger>
      <Select.Portal container={portalContainer ?? dialog ?? undefined}>
        <Select.Positioner
          alignItemWithTrigger={false}
          positionMethod="fixed"
          align="start"
          sideOffset={7}
          collisionPadding={10}
          className="picker-positioner"
        >
          <Select.Popup className="picker-menu" finalFocus={() => scrollDismissal.current ?? true}>
            <Select.List className="picker-options">
              {options.map(option => (
                <Select.Item
                  value={option.value}
                  key={option.value}
                  className="picker-option"
                  disabled={option.disabled}
                >
                  {option.swatch && (
                    <span className={"category-dot " + option.swatch} aria-hidden="true" />
                  )}
                  <Select.ItemText>{option.label}</Select.ItemText>
                  <Select.ItemIndicator className="picker-check">
                    <Check size={15} strokeWidth={2.4} />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
