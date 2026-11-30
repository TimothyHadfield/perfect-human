# The Perfect Human — project rules

Live: https://timothyhadfield.github.io/perfect-human/ · repo `TimothyHadfield/perfect-human` (public, GitHub Pages from `main`).

- Read `progress.md` first, then `direction.md` (it overrules everything).
- **Facts and wording come from Tim's notes** ([docs/source-notes.md](docs/source-notes.md) and whatever he adds later). Never add a science claim he hasn't written or approved. All content lives in `data/parts.js`.
- Plain HTML/CSS/JS, ES modules, no build step. three.js is vendored and pinned in `vendor/` (no CDN at runtime).
- The 3D module (`js/scene.js`) and the page (`js/app.js`) talk only through the contract in [docs/v1-plan.md](docs/v1-plan.md). Part ids are fixed there.
- Bump `version.json` and the `?v=` stamps in `index.html` on every change Tim will look at.
- Run git from this folder only (the parent folder's repo is a different project).
