import type { Metadata } from "next";
import { LegalList, LegalPage, LegalSection, SupportEmail } from "@/features/landing/legal-page";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms for using LeetLog.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="2026-11-21">
      <LegalSection title="The service">
        <p>
          LeetLog helps you practice LeetCode: log your problems and attempts, and connect them with
          templates and patterns. By using LeetLog you agree to these terms.
        </p>
      </LegalSection>
      <LegalSection title="Accounts">
        <p>
          You sign in with a Google account. You are responsible for keeping that account secure and
          for everything done with your LeetLog account.
        </p>
      </LegalSection>
      <LegalSection title="Plans and payments">
        <p>
          Details on Plans, billing and refunds will be added here before paid Plans are offered.
        </p>
      </LegalSection>
      <LegalSection title="Acceptable use">
        <p>You agree not to:</p>
        <LegalList
          items={[
            "Break the law or anyone else's rights while using LeetLog.",
            "Attempt to access other people's data or disrupt the service.",
            "Scrape, resell or copy the service.",
          ]}
        />
      </LegalSection>
      <LegalSection title="Liability">
        <p>
          LeetLog is provided as is, without warranties. To the extent the law allows, we are not
          liable for indirect losses or for lost data.
        </p>
      </LegalSection>
      <LegalSection title="Changes">
        <p>
          We may update these terms. When we do, we change the date at the top of this page, and for
          significant changes we let you know by email.
        </p>
      </LegalSection>
      <LegalSection title="Contact">
        <p>
          Questions about these terms? Email <SupportEmail />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
