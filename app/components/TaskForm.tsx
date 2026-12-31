"use client";

import { type FormEvent, type ReactNode, useState } from "react";
import { Modal } from "./Modal";

export function TaskForm({
  title,
  subtitle,
  close,
  submit,
  label,
  children,
  disabled,
  destructive,
}: {
  title: string;
  subtitle?: string;
  close: () => void;
  submit: (data: FormData) => Promise<void>;
  label: string;
  children?: ReactNode;
  disabled?: boolean;
  destructive?: boolean;
}) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working || disabled) {
      return;
    }
    const data = new FormData(event.currentTarget);
    setError("");
    setWorking(true);
    try {
      await submit(data);
      close();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "That change could not be saved.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <Modal title={title} subtitle={subtitle} onClose={close} locked={working}>
      <form onSubmit={save}>
        <div className="form-grid">{children}</div>
        {error && (
          <p className="form-message error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-footer">
          <button className="button secondary" type="button" onClick={close} disabled={working}>
            Cancel
          </button>
          <button
            className={destructive ? "button secondary danger" : "button primary"}
            disabled={working || disabled}
          >
            {working ? "Saving…" : label}
          </button>
        </div>
      </form>
    </Modal>
  );
}
