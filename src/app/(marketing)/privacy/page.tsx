import type { Metadata } from "next";
import { LegalList, LegalPage, LegalSection, SupportEmail } from "@/features/landing/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How LeetLog collects, stores and protects your data.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="2026-12-06">
      <LegalSection title="What we collect">
        <p>We only collect what LeetLog needs to work:</p>
        <LegalList
          items={[
            "Your Google account email address, used to sign you in.",
            "What you add to LeetLog: your problems, attempts, templates and patterns.",
            "When you use LeetLog: on which days, about how many minutes and how often you come back, so we can see what helps you practise.",
          ]}
        />
        <p>We do not sell your data or use it for advertising.</p>
      </LegalSection>
      <LegalSection title="Where it is stored">
        <p>
          Your data is stored with Supabase, our database and authentication provider, on servers in
          the European Union.
        </p>
      </LegalSection>
      <LegalSection title="Cookies">
        <p>
          We use one kind of cookie: a session cookie that keeps you signed in. We use no tracking
          or advertising cookies.
        </p>
      </LegalSection>
      <LegalSection title="Your rights">
        <p>You can, at any time:</p>
        <LegalList
          items={[
            "Ask for a copy of the data we hold about you.",
            "Correct data that is wrong.",
            "Delete your account and everything in it.",
          ]}
        />
      </LegalSection>
      <LegalSection title="Contact">
        <p>
          Questions about your privacy? Email <SupportEmail />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
