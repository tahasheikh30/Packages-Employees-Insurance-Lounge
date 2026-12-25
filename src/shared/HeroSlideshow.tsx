import { useEffect, useState } from "react";

export type Slide = { src: string; alt: string };

// Every image in src/shared/assets/hero/ becomes a slide, in file name order (01-..., 02-...).
const found = import.meta.glob("./assets/hero/*.{png,jpg,jpeg,webp,avif}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

// The posters carry their message as text inside the picture, so each one is put into words for screen readers.
const DESCRIPTIONS: Record<string, string> = {
  "01-life-vitality.webp": "IGI Life Vitality: a world of rewards, a healthier way to live. Earn coins in the app and use them with reward partners. Call +92 21 111 111 711 or visit igilife.com.pk.",
  "02-motor-insurance.webp": "IGI General Takaful motor insurance: before you hit the road, think beyond the drive. Call +92 111 308 308 or write to contact.center@igi.com.pk.",
  "03-third-party-cover.webp": "IGI General Takaful: third-party cover pays for third-party injury, death and property damage. Comprehensive cover includes your own insured vehicle too. Call +92 111 308 308.",
  "04-travel-insurance.webp": "IGI General Travel Sure: emergency medical cover, baggage and passport protection and travel assistance. Benefits vary by plan. Call +92 111 308 308.",
};

const HERO_SLIDES: Slide[] = Object.keys(found).sort().map((path) => ({
  src: found[path],
  alt: DESCRIPTIONS[path.slice(path.lastIndexOf("/") + 1)] ?? "IGI and Packages Group",
}));
const SLIDE_MS = 5000;

const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

export function HeroSlideshow({ slides = HERO_SLIDES, interval = SLIDE_MS }: { slides?: Slide[]; interval?: number }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const many = slides.length > 1;

  useEffect(() => {
    // Moves on by itself unless the pointer or keyboard focus is on it, or the person asked for less motion (the dots still work).
    if (!many || paused || prefersReducedMotion()) return;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % slides.length), interval);
    return () => window.clearInterval(t);
  }, [many, paused, slides.length, interval]);

  if (!slides.length) return null;
  return (
    <figure
      className="slides"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="photo">
        {slides.map(({ src, alt }, i) => (
          <img
            key={src}
            src={src}
            alt={i === index ? alt : ""}
            aria-hidden={i === index ? undefined : true}
            className={i === index ? "slide on" : "slide"}
            loading={i === 0 ? "eager" : "lazy"}
          />
        ))}
      </div>
      {many && (
        <div className="slide-dots" role="group" aria-label="Choose a picture">
          {slides.map(({ src }, i) => (
            <button key={src} type="button" className={i === index ? "dot on" : "dot"} aria-label={`Show picture ${i + 1} of ${slides.length}`} aria-current={i === index} onClick={() => setIndex(i)} />
          ))}
        </div>
      )}
    </figure>
  );
}
