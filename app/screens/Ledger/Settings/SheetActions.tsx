"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import type { FinanceBook } from "@/lib/ledger";
import type { Panel } from "@/screens/Ledger/panel";
import { SignedInAccount } from "@/screens/Ledger/SignedInAccount";

export function SheetActions({
  currentSheet,
  setPanel,
  configured,
  signedInEmail,
  signOut,
}: {
  currentSheet: FinanceBook;
  setPanel: (panel: Panel) => void;
  configured: boolean;
  signedInEmail: string;
  signOut: () => Promise<void>;
}) {
  return (
    <>
      <button className="button primary" onClick={() => setPanel({ type: "book" })}>
        <Plus size={17} /> Add sheet
      </button>
      {currentSheet.id && (
        <>
          <button
            className="button quiet"
            onClick={() => setPanel({ type: "book", book: currentSheet })}
          >
            <Pencil size={16} /> Rename sheet
          </button>
          <button
            className="button danger quiet"
            onClick={() => setPanel({ type: "delete-sheet", book: currentSheet })}
          >
            <Trash2 size={16} /> Delete sheet
          </button>
        </>
      )}
      {configured && <SignedInAccount email={signedInEmail} onSignOut={() => void signOut()} />}
    </>
  );
}
