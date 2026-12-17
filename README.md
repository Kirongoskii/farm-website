# Meadowlay Farm (v10)

A single-page site for a fictional Colorado pasture-raised egg farm.

## Run

```bash
npm install
npm run dev      # Vite dev server
npm run build    # static build to dist/
```

The single-file build is produced by `meadowlay-tools/make-single-v10.py`, which inlines CSS, JS, fonts, images, the hero video and the HDRI into one HTML file that works over file://.

## Sections

1. Hero: a dimmed, blurred hen video (poster fallback) behind an animated 3D hen (walks in, pecks, follows the cursor with her head, reacts to clicks, walks off on scroll), one headline, nav with Order and cart count.
2. The eggs: a scroll-driven exploded 3D carton (lid opens and lifts, tray separates, eggs rise with labels, then it reassembles), followed by an order card (dozen or two dozen, brown or white, add to cart).
3. Hens and pasture, with facts and a day on the farm.
4. Delivery.
5. The family.
6. Footer.

3D appears only in the eggs section. Lenis handles smooth scroll; GSAP ScrollTrigger drives the carton and a few image reveals. `prefers-reduced-motion` and no-WebGL both fall back to a static layout with an image.

## Licences

See [CREDITS.md](CREDITS.md).


## v11 changes

- Hen: starts unconditionally once the model loads; with prefers-reduced-motion she stays put and idles (breathing, pecks, head-follow) instead of freezing; a rAF watchdog, a visibility check that defaults to visible and a ResizeObserver cover stalled or zero-size iframes; if WebGL or the model fails an animated 2D SVG hen takes over. About 72% of v10 size on desktop. Warm rim light and lifted exposure for contrast; clamped neck; faster walk-in (about 2.3 s); optional synthesized cluck on click.
- Carton section: callouts sit outside the carton, collision-free and clamped inside the stage; when space is tight they become a list under the carton; the camera fits the space left of the order card; the open lid has moulded ribs and a lip.
- Delivery: Anime.js route drawing on scroll with an egg marker; animated beams between the three steps.
- Liquid-glass navigation and order card.
- Build: npm run build, then python3 make-single-v11.py inlines everything into one HTML file.


## v12 changes

- Reduced motion no longer freezes the Delivery route or beams: the route draws with scroll and the egg marker travels, and the beams pulse (slower and softer). Route progress is computed from the map position on scroll, resize and a timer, finishes before the map leaves the screen, and auto-plays once if the map is on screen and nothing scrolls for about 1.6 s.
- Reduced motion now uses the pinned carton sequence, so the carton explodes on scroll. Lenis smooth scrolling, the hero video loop and photo clip reveals also run under reduced motion; image parallax stays off there.
- Step captions stay visible on short and compact layouts as a smaller version, placed above the legend.
