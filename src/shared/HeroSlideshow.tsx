import { useEffect, useState } from "react";
import fallback from "./assets/home-hero.webp";

// Every image in src/shared/assets/hero/ becomes a slide, in file name order (01-..., 02-...).
// With no images there, the single default photo is shown, so the page never has an empty frame.
const found = import.meta.glob("./assets/hero/*.{png,jpg,jpeg,webp,avif}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const FROM_FOLDER = Object.keys(found).sort().map((k) => found[k]);

export const HERO_IMAGES = FROM_FOLDER.length ? FROM_FOLDER : [fallback];
export const HERO_ALT = "Packages Group: 70 years of building the future";
const SLIDE_MS = 5000;

const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

export function HeroSlideshow({ images = HERO_IMAGES, alt = HERO_ALT, interval = SLIDE_MS }: { images?: string[]; alt?: string; interval?: number }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const many = images.length > 1;

  useEffect(() => {
    // Moves on by itself unless the pointer or keyboard focus is on it, or the person asked for less motion (the dots still work).
    if (!many || paused || prefersReducedMotion()) return;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % images.length), interval);
    return () => window.clearInterval(t);
  }, [many, paused, images.length, interval]);

  return (
    <figure
      className="photo slides"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {images.map((src, i) => (
        <img
          key={src}
          src={src}
          alt={i === index ? alt : ""}
          aria-hidden={i === index ? undefined : true}
          className={i === index ? "slide on" : "slide"}
          loading={i === 0 ? "eager" : "lazy"}
        />
      ))}
      {many && (
        <div className="slide-dots" role="group" aria-label="Choose a picture">
          {images.map((src, i) => (
            <button key={src} type="button" className={i === index ? "dot on" : "dot"} aria-label={`Show picture ${i + 1} of ${images.length}`} aria-current={i === index} onClick={() => setIndex(i)} />
          ))}
        </div>
      )}
    </figure>
  );
}
