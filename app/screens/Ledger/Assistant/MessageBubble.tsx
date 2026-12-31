"use client";

import Markdown from "react-markdown";
import { Download, FileText } from "lucide-react";
import remarkGfm from "remark-gfm";
import { Evidence } from "./Evidence";
import type { Message } from "./messages";

export function MessageBubble({
  message,
  locked,
  onAskAI,
}: {
  message: Message;
  locked: boolean;
  onAskAI: () => void;
}) {
  return (
    <div className={"assistant-bubble " + (message.role === "user" ? "you" : "")}>
      <span className="sr-only">{message.role === "user" ? "You" : "Assistant"} </span>
      <div className="assistant-markdown">
        <Markdown
          remarkPlugins={[remarkGfm]}
          components={{ a: ({ children }) => <span>{children}</span>, img: () => null }}
        >
          {message.text}
        </Markdown>
      </div>
      {message.attachments?.map((file, index) => (
        <p className="assistant-file" key={index}>
          <FileText size={14} />
          {file.name}
        </p>
      ))}
      {!!message.evidence?.length && <Evidence evidence={message.evidence} />}
      {message.instant && (
        <p className="assistant-instant">
          Answered instantly by Finance Studio, without AI.{" "}
          <button type="button" className="button quiet" disabled={locked} onClick={onAskAI}>
            Ask AI instead
          </button>
        </p>
      )}
      {!!message.downloads?.length && (
        <div className="assistant-downloads">
          {message.downloads.map(file => (
            <a key={file.url} className="button secondary" href={file.url} download={file.filename}>
              <Download size={17} aria-hidden="true" />
              {file.filename}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
