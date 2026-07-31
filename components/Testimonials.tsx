import Reveal from "@/components/Reveal";
import { TESTIMONIALS } from "@/lib/testimonials";

/*
 * Renders nothing until there are real testimonials to render — see
 * lib/testimonials.ts for why the list starts empty. A "testimonials
 * coming soon" placeholder would advertise having no customers, which
 * is the one thing this section exists to avoid.
 */
export default function Testimonials() {
  if (TESTIMONIALS.length === 0) return null;

  return (
    <section className="section section-gray">
      <div className="container" style={{ textAlign: "center" }}>
        <div className="eyebrow" style={{ justifyContent: "center", display: "flex" }}>
          From sellers using it
        </div>
        <h2 className="h2" style={{ marginBottom: "2.5rem" }}>
          What it changed for them.
        </h2>
        <div className="testimonial-grid">
          {TESTIMONIALS.map((t, i) => (
            <Reveal key={t.name} delay={i * 80}>
              <figure className="testimonial-card">
                <blockquote>{t.quote}</blockquote>
                <figcaption>
                  <strong>{t.name}</strong>
                  <span>{t.context}</span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
