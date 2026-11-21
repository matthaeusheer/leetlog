import { LandingContainer } from "./landing-container";

/** Placeholder: the Demo section is built in its own ticket. */
export function Demo() {
  return (
    <section id="demo" aria-label="Demo" className="py-16">
      <LandingContainer>
        <p className="text-14 text-gray-10">Demo</p>
      </LandingContainer>
    </section>
  );
}
