import { LandingContainer } from "./landing-container";

/** Placeholder: the Hero section is built in its own ticket. */
export function Hero() {
  return (
    <section id="hero" aria-label="Hero" className="py-16">
      <LandingContainer>
        <p className="text-14 text-gray-10">Hero</p>
      </LandingContainer>
    </section>
  );
}
