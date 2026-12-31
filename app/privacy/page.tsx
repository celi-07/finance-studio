import type { Metadata } from "next";
import { PrivacyScreen } from "@/screens/Privacy";

export const metadata: Metadata = {
  title: "Privacy Policy | Finance Studio",
  description:
    "How Finance Studio uses and protects your account information and financial records.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return <PrivacyScreen />;
}
