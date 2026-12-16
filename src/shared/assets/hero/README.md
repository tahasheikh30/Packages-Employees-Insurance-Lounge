# Home page hero pictures

Put the pictures for the home page slideshow in this folder. They show in file name order, so number them:

    01-team.webp
    02-office.webp
    03-families.webp

- Formats: `.webp`, `.jpg`, `.jpeg`, `.png` or `.avif`.
- Shape: the frame is 4:3, so use about 1200 x 900 pixels. Other shapes are cropped to fill it.
- Keep each under about 200 KB (`.webp` is best); they download on every visit.
- No code change is needed. With only one picture there is no slideshow; with none, the default photo (`../home-hero.webp`) is shown.
- Every picture gets the same description for screen readers, set in `src/shared/HeroSlideshow.tsx` (`HERO_ALT`).
