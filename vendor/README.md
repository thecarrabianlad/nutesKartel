# Vendored third-party code

These files are served from this site instead of a CDN, so the Content-Security-Policy in
`index.html` can allow scripts from `'self'` only. Do not edit them; to upgrade, download the new
package from the npm registry, check its `dist.integrity` hash, and replace the folder.

| Folder | Package and version | Source | Files taken from the package |
|---|---|---|---|
| `supabase-js-2.120.1/` | `@supabase/supabase-js@2.120.1` (same version as `package-lock.json`) | https://registry.npmjs.org/@supabase/supabase-js/-/supabase-js-2.120.1.tgz | `dist/umd/supabase.js` (single-file build; defines the global `supabase`), `LICENSE` |
| `three-r128/` | `three@0.128.0` (three.js r128) | https://registry.npmjs.org/three/-/three-0.128.0.tgz | `build/three.min.js` (defines the global `THREE`), `LICENSE` |
| `katex-0.16.11/` | `katex@0.16.11` | https://registry.npmjs.org/katex/-/katex-0.16.11.tgz | `dist/katex.min.css`, `dist/katex.mjs`, `dist/contrib/auto-render.mjs`, `dist/fonts/*.woff2`, `LICENSE` |

Only the `.woff2` KaTeX fonts are included: every browser the app supports loads them first, and
the CSS simply skips the missing `.woff` / `.ttf` fallbacks.

## Package hashes (npm `dist.integrity`, checked when downloaded)

- supabase-js 2.120.1: `sha512-l1a9R/CWyEzjoxhEiYOr80RnX2znPHOZBJetxDjOV/CqJx+O0KPLXY9plsahFL7rs0OgNYQB4gOfijDAL7x9QQ==`
- three 0.128.0: `sha512-i0ap/E+OaSfzw7bD1TtYnPo3VEplkl70WX5fZqZnfZsE3k3aSFudqrrC9ldFZfYFkn1zwDmBcdGfiIm/hnbyZA==`
- katex 0.16.11: `sha512-RQrI8rlHY92OLf3rho/Ts8i/XvjgguEjOkO1BEXcU3N8BqPpSzBNwV/G0Ukr+P/l3ivvJUE/Fa/CwbS6HesGNQ==`

## File hashes (SHA-256, first 16 hex digits)

| File | SHA-256 |
|---|---|
| `katex-0.16.11/LICENSE` | `766ccc1f306c885a…` |
| `katex-0.16.11/contrib/auto-render.mjs` | `42d3240990d45436…` |
| `katex-0.16.11/fonts/KaTeX_AMS-Regular.woff2` | `0cdd387c9590a1a9…` |
| `katex-0.16.11/fonts/KaTeX_Caligraphic-Bold.woff2` | `de7701e42cf1f4cf…` |
| `katex-0.16.11/fonts/KaTeX_Caligraphic-Regular.woff2` | `5d53e70ad607c235…` |
| `katex-0.16.11/fonts/KaTeX_Fraktur-Bold.woff2` | `74444efd593c005e…` |
| `katex-0.16.11/fonts/KaTeX_Fraktur-Regular.woff2` | `51814d270d06ff02…` |
| `katex-0.16.11/fonts/KaTeX_Main-Bold.woff2` | `0f60d1b897938ec9…` |
| `katex-0.16.11/fonts/KaTeX_Main-BoldItalic.woff2` | `99cd42a3c072d918…` |
| `katex-0.16.11/fonts/KaTeX_Main-Italic.woff2` | `97479ca6cce906ab…` |
| `katex-0.16.11/fonts/KaTeX_Main-Regular.woff2` | `c2342cd8b869e017…` |
| `katex-0.16.11/fonts/KaTeX_Math-BoldItalic.woff2` | `dc47344dbb6cb5b6…` |
| `katex-0.16.11/fonts/KaTeX_Math-Italic.woff2` | `7af58c5ec8f132a2…` |
| `katex-0.16.11/fonts/KaTeX_SansSerif-Bold.woff2` | `e99ae51144bf1232…` |
| `katex-0.16.11/fonts/KaTeX_SansSerif-Italic.woff2` | `00b26ac825e20950…` |
| `katex-0.16.11/fonts/KaTeX_SansSerif-Regular.woff2` | `68e8c73ef42afd3c…` |
| `katex-0.16.11/fonts/KaTeX_Script-Regular.woff2` | `036d4e95149b69ff…` |
| `katex-0.16.11/fonts/KaTeX_Size1-Regular.woff2` | `6b47c40166b6dbe2…` |
| `katex-0.16.11/fonts/KaTeX_Size2-Regular.woff2` | `d04c54219f9eaec6…` |
| `katex-0.16.11/fonts/KaTeX_Size3-Regular.woff2` | `73d591271b160496…` |
| `katex-0.16.11/fonts/KaTeX_Size4-Regular.woff2` | `a4af7d414440a1c1…` |
| `katex-0.16.11/fonts/KaTeX_Typewriter-Regular.woff2` | `71d517d67827787c…` |
| `katex-0.16.11/katex.min.css` | `717bc9ae7853b61f…` |
| `katex-0.16.11/katex.mjs` | `3de582c88577c17a…` |
| `supabase-js-2.120.1/LICENSE` | `334dd6820e2eaeab…` |
| `supabase-js-2.120.1/supabase.js` | `cd6b2c20154d569a…` |
| `three-r128/LICENSE` | `7dddf7c5b8fd10ee…` |
| `three-r128/three.min.js` | `9274bbcec8d96168…` |
