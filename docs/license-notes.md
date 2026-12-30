# License details

## License

MIT No Attribution ([MIT-0](../LICENSE)). You don't need to credit this project — but if you do, a link back is appreciated.
Use it, fork it, ship it; no notice has to be kept. Releases up to 0.2.0 were MIT.

The Python dependencies are permissive too (MIT, BSD, Apache-2.0, PSF) with one exception worth
naming: `pystray`, which draws the tray icon, is **LGPL-3.0**. It is an unmodified dependency
installed by pip and imported at runtime, which is the arrangement the LGPL is written for, and
it does not reach into this project's own terms. If you redistribute a bundled or frozen build
that embeds it, the LGPL's relinking obligation is yours to satisfy. `pypdf` (BSD-3-Clause)
reads PDF attachments.

Third-party components are listed in [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md): the
vendored marked (MIT), DOMPurify (Apache-2.0 or MPL-2.0) and highlight.js (BSD-3-Clause) in
`src/chatforge/web/static/ui-theme/vendor/` (each with its LICENSE); the code adapted from StudioForge, DisPatch_Chat and
CrucibleForge (MIT, LaserLloyd); the ThemeForge `ui-theme` bundle (MIT-0, LaserLloyd, a public
repo); OpenVINO Model Server and the Qwen models, which are downloaded at run time under Apache-2.0 and not redistributed here; and the data
services the tools call (Open-Meteo data is CC BY 4.0 and credited in every weather result,
Wikipedia text CC BY-SA 4.0).
