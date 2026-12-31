import type { Metadata } from "next";
import { AIDemoScreen } from "@/screens/AIDemo";

export const metadata: Metadata = {
  title: "AI Portfolio Demo | Finance Studio",
  description:
    "Try live Gemini finance summaries, sample PDF interpretation and editable transaction previews with fictional data.",
  alternates: { canonical: "/ai-demo" },
};

export default function AIDemoPage() {
  return <AIDemoScreen />;
}
