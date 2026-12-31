import Link from "next/link";
import { Brand } from "@/components/Brand";
import { AIDemo } from "./AIDemo";

export function AIDemoScreen() {
  return (
    <div className="welcome">
      <header className="welcome-header">
        <Link href="/" aria-label="Finance Studio home">
          <Brand />
        </Link>
        <Link href="/" className="button secondary">
          Finance Studio home
        </Link>
      </header>
      <main className="ai-demo-page">
        <h1>Finance Studio AI demo</h1>
        <p className="muted">
          Live AI, fictional financial records, and a review step before submission.
        </p>
        <AIDemo />
      </main>
      <footer className="welcome-footer">
        <span>Finance Studio @whiteeorangee</span>
        <Link href="/privacy">Privacy</Link>
      </footer>
    </div>
  );
}
