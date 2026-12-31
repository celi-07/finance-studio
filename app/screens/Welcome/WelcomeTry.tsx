"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import { ArrowUp, Sparkles } from "lucide-react";
import remarkGfm from "remark-gfm";
import type { AssistantResult } from "@/lib/ai-contract";
import { createDemo } from "@/lib/demo";
import { accountName, categoryName, dayLabel, money, parseMoney } from "@/lib/ledger";
import { quickReply } from "@/lib/quick-answers";

type Turn = { id: number; question: string; answer: AssistantResult | null };

const examples = [
  "Who owes me money?",
  "Compare this month with last month",
  "Lunch 45k from Digital wallet",
  "Saldo saya berapa?",
];

const first = "How much did I spend on food this month?";

/** The same on-device assistant as the signed-in app, answering from the fictional demo records. */
export function WelcomeTry({ onStart, demo }: { onStart: () => void; demo: boolean }) {
  const [sample] = useState(createDemo);
  const ask = (question: string) => quickReply(sample, "", question, "IDR");

  const [turns, setTurns] = useState<Turn[]>(() => [
    { id: 0, question: first, answer: ask(first) },
  ]);

  const [text, setText] = useState("");
  const thread = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  useEffect(() => {
    // Move only the chat, never the page.
    if (turns.length > 1 && thread.current) {
      thread.current.scrollTop = thread.current.scrollHeight;
    }
  }, [turns]);

  function send(question: string) {
    const input = question.trim();
    if (!input) {
      return;
    }
    const turn = { id: nextId.current++, question: input, answer: ask(input) };
    setTurns(current => [...current.slice(-7), turn]);
    setText("");
  }

  return (
    <div className="panel try-chat">
      <header>
        <span className="glyph" data-tone="orchid">
          <Sparkles size={19} />
        </span>
        <div>
          <h3>Finance assistant</h3>
          <p>Sample records only</p>
        </div>
      </header>
      <div
        className="try-thread"
        ref={thread}
        role="log"
        aria-label="Sample conversation"
        tabIndex={0}
      >
        {turns.map(turn => (
          <div className="try-turn" key={turn.id}>
            <p className="assistant-bubble you">
              <span className="sr-only">You: </span>
              {turn.question}
            </p>
            <div className="assistant-bubble">
              {turn.answer ? (
                <div className="assistant-markdown">
                  <Markdown remarkPlugins={[remarkGfm]}>
                    {turn.answer.previews
                      ? "Here’s your draft. In the app, you check it and then save."
                      : turn.answer.text.replaceAll(" [R1]", "")}
                  </Markdown>
                </div>
              ) : (
                <p>
                  That one needs the AI, which this sample doesn’t use.{" "}
                  {demo ? (
                    <button type="button" className="text-button" onClick={onStart}>
                      Open the demo
                    </button>
                  ) : (
                    <Link href="/ai-demo">Try the AI demo</Link>
                  )}{" "}
                  to see it work.
                </p>
              )}
              {turn.answer?.previews?.map(({ draft, currency, warnings }) => (
                <div className="try-draft" key={draft.id}>
                  <div>
                    <strong>{draft.description}</strong>
                    <strong>{money(parseMoney(draft.amount, currency) ?? 0, currency)}</strong>
                  </div>
                  <p>
                    {[
                      dayLabel(draft.occurred_on),
                      draft.account_id
                        ? accountName(sample, draft.account_id)
                        : "Choose an account",
                      ...(draft.category_id ? [categoryName(sample, draft.category_id)] : []),
                    ].join(" · ")}
                  </p>
                  {warnings.map(warning => (
                    <small key={warning}>{warning}</small>
                  ))}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          send(text);
        }}
      >
        <div className="try-examples" role="group" aria-label="Example questions">
          {examples.map(example => (
            <button type="button" key={example} onClick={() => send(example)}>
              {example}
            </button>
          ))}
        </div>
        <div className="try-input">
          <input
            value={text}
            onChange={event => setText(event.target.value)}
            maxLength={160}
            aria-label="Ask the sample assistant"
            placeholder="Type a question or an expense…"
            autoComplete="off"
          />
          <button className="button primary" aria-label="Send" disabled={!text.trim()}>
            <ArrowUp size={18} />
          </button>
        </div>
      </form>
    </div>
  );
}
