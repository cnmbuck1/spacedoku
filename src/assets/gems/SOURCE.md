# Gem and compartment renders from BLOQ

Copied unchanged from `cnmbuck1/bloq`, branch `build-5` (which carries Build 8), `src/assets/gems/`.
They are path-traced in Blender Cycles by BLOQ's `tools/render/crystal_scene.py`. `SOURCE.sha256` holds their checksums.

| Spacedoku color | BLOQ render |
|---|---|
| Red | ruby.webp |
| Orange | amber.webp |
| Yellow | topaz.webp |
| Green | emerald.webp |
| Teal | aqua.webp |
| Blue | sapphire.webp |
| Violet | amethyst.webp |
| Pink | pink.webp (pink sapphire) |
| White | diamond.webp |
| Lime (10×10 only) | diamond.webp, tinted yellow-green at load by `src/render/gems.ts` (no new file; replaced Onyx 2026-12-16) |
| board cell | compartment.webp (one recessed cell, tiled) |

Loaded by `src/render/gems.ts` (inlined into the bundle with Vite `?inline`).
