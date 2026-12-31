"use client";

import { Plus } from "lucide-react";

export function AddHoldingButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="button secondary" onClick={onClick}>
      <Plus size={16} />
      Add asset
    </button>
  );
}
