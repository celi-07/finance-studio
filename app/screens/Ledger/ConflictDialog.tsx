import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Modal } from "@/components/Modal";

export function ConflictDialog({
  message,
  close,
  refresh,
}: {
  message: string;
  close: () => void;
  refresh: () => Promise<void>;
}) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setError("");
    setWorking(true);
    try {
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Couldn’t refresh. Try again.");
      setWorking(false);
    }
  }

  return (
    <Modal title="Refresh to continue" subtitle={message} onClose={close} locked={working}>
      <div className="form-grid">
        <p className="full">
          Then make your change again. Refreshing closes any open form, so go back first if you want
          to copy something you typed.
        </p>
      </div>
      {error && (
        <p className="form-message error" role="alert">
          {error}
        </p>
      )}
      <div className="modal-footer">
        <button className="button secondary" type="button" onClick={close} disabled={working}>
          Go back
        </button>
        <button className="button primary" type="button" onClick={submit} disabled={working}>
          <RefreshCw size={16} /> {working ? "Refreshing…" : "Refresh"}
        </button>
      </div>
    </Modal>
  );
}
