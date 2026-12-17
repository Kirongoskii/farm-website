# Credits

Meadowlay Farm is a fictional brand. The farm, family, prices and numbers on the page are invented. The photographs are free stock photos used as illustration; the people and hens in them are not Meadowlay's.

## Photography (Pexels, free to use under the Pexels License)

| Used for | File | Photo | Photographer |
| --- | --- | --- | --- |
| Hens and pasture, large photo | pasture-hen.webp | https://www.pexels.com/photo/36660076/ | Rahime Gül |
| The flock | flock.webp | https://www.pexels.com/photo/34433157/ | Alexas Fotos |
| Hen close-up | hen-close.webp | https://www.pexels.com/photo/40907289/ | Erwin Bosman |
| Barn at sunrise | barn-sunrise.webp | https://www.pexels.com/photo/18846486/ | Robert Schrader |
| Delivery | delivery-door.webp | https://www.pexels.com/photo/13432250/ | Mizuno K |
| Family in the field | family-field.webp | https://www.pexels.com/photo/36395962/ | celal keser |
| Feeding the hens | woman-hens.webp | https://www.pexels.com/photo/7782867/ | RDNE Stock project |

Photos were resized and re-encoded to WebP. Nothing else was changed apart from cropping.

## Video

- Hero loop (hens on grass, trimmed, scaled to 720p, cross-faded into a seamless loop, muted) and its poster frame: https://www.pexels.com/video/32864188/ by James Cheney (Pexels License).

## 3D hen (hero)

- "Hen" by vinish.dev, https://vinish.dev/free-3d-models/chickens-ducks-and-geese , licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Rigged with Idle, Walk, Peck, Call and Fly clips.
- Changes made: the Glide clip was removed, animation keyframes were resampled, textures were re-encoded to WebP, and the mesh was welded, quantised and meshopt-compressed with glTF-Transform (2.5 MB to about 0.8 MB). The plumage colour is brightened slightly in code. Behaviour (walk-in, pecking, head-follow, click reactions) is custom code in `src/hen.js`. The synthesized cluck (`src/cluck.js`, WebAudio) and the 2D SVG fallback hen (`src/hen2d.js`, animated with GSAP) are original to this project; there is no audio file.

## Lighting

- HDRI environment map `bloem_field_sunrise_1k.hdr` from [Poly Haven](https://polyhaven.com/a/bloem_field_sunrise), CC0.

## Fonts (SIL Open Font License 1.1, subset and inlined as woff2)

- [Fraunces](https://github.com/undercasetype/Fraunces) via @fontsource-variable/fraunces
- [Inter](https://github.com/rsms/inter) via @fontsource-variable/inter
- [DM Mono](https://github.com/googlefonts/dm-mono) via @fontsource/dm-mono

## Libraries

- [Three.js](https://github.com/mrdoob/three.js), MIT
- [GSAP](https://github.com/greensock/GSAP) and ScrollTrigger, GSAP standard licence (free to use)
- [Lenis](https://github.com/darkroomengineering/lenis), MIT
- [Vite](https://github.com/vitejs/vite), MIT
- [Anime.js](https://github.com/juliangarnier/anime) v5 by Julian Garnier, MIT (copyright 2025 Julian Garnier). Draws the delivery route on scroll and moves the egg along it (`src/route.js`), bundled inline.

## Ideas ported from open-source UI kits (MIT)

- **Animated Beam** from [Magic UI](https://github.com/magicuidesign/magicui), MIT (copyright Magic UI). The idea (a gradient that travels along a curved SVG path between two nodes) is re-implemented in vanilla JS, SVG and GSAP in `src/beams.js` to connect the Collected, Packed and Delivered steps. No React code is included.
- **Liquid glass** from [KokonutUI](https://github.com/kokonut-labs/kokonutui), MIT (copyright 2025 kokonutUI). The idea (backdrop blur and saturation, specular highlights, and a subtle SVG displacement filter) is re-written as plain CSS plus one inline SVG filter, and used on the navigation bar and the order card. No React code is included.

## The carton and eggs

The 3D carton is built procedurally in Three.js (a heightfield tray, a lofted lid, lathe-turned eggs, canvas-generated pulp and shell textures). It uses no purchased or downloaded models and no AI-generated images. The static fallback image `carton-exploded.webp` is a render of that same scene.
