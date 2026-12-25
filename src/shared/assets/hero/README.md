# Home page hero pictures

Put the pictures for the home page slideshow in this folder. They show in file name order, so number them:

    01-team.webp
    02-office.webp
    03-families.webp

- Formats: `.webp`, `.jpg`, `.jpeg`, `.png` or `.avif`.
- Shape: the frame is 4:5 (portrait), so use about 800 x 1000 pixels. Other shapes are shown whole, with space around them.
- Keep each under about 200 KB (`.webp` is best); they download on every visit.
- With only one picture there is no slideshow; with none, the frame is left out.
- Add a description for screen readers to `DESCRIPTIONS` in `src/shared/HeroSlideshow.tsx`, keyed by file name.
