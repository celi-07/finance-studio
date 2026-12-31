"use client";

import { ClipboardCheck } from "lucide-react";

export function ReviewEmpty() {
  return (
    <div className="assistant-review-empty">
      <span className="glyph" data-tone="amber">
        <ClipboardCheck size={25} aria-hidden="true" />
      </span>
      <h3>A second look before you save</h3>
      <p>
        Describe an entry or attach a statement. Your drafts and proposed changes will appear here
        for review.
      </p>
      <span>Questions and summaries leave your records unchanged.</span>
    </div>
  );
}
