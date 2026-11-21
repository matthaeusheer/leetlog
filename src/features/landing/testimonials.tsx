import { LandingContainer } from "./landing-container";
import { type Testimonial, testimonials } from "./testimonials-data";

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function TestimonialCard({ testimonial }: { testimonial: Testimonial }) {
  return (
    <figure className="flex flex-col gap-3 rounded-card border border-gray-6 bg-gray-2 p-4">
      <figcaption className="flex items-center gap-3">
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gray-4 font-medium text-12 text-gray-11"
        >
          {initials(testimonial.name)}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-14 text-gray-12">{testimonial.name}</span>
          <span className="truncate text-13 text-gray-10">@{testimonial.handle}</span>
        </span>
      </figcaption>
      <blockquote className="text-14 text-gray-11">{testimonial.quote}</blockquote>
    </figure>
  );
}

/** A wall of short quotes from people using LeetLog, in balanced columns. */
export function Testimonials() {
  return (
    <section id="testimonials" aria-labelledby="testimonials-title" className="py-16">
      <LandingContainer className="flex flex-col gap-8">
        <h2 id="testimonials-title" className="font-medium text-20 text-gray-12 tracking-tight">
          Notes from the grind
        </h2>
        <ul className="columns-1 gap-4 sm:columns-2 lg:columns-3">
          {testimonials.map((testimonial) => (
            <li key={testimonial.handle} className="mb-4 break-inside-avoid">
              <TestimonialCard testimonial={testimonial} />
            </li>
          ))}
        </ul>
      </LandingContainer>
    </section>
  );
}
