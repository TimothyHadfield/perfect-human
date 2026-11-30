# The Perfect Human — chat log (for Claude)

_One entry per session, newest at the bottom, capped at 60 KB. Older entries are in `docs/archive/chat-archive.md`. The current state is in `progress.md`._

## 2026-11-29 · kickoff + v1 build (from the portfolio manager chat)
- **Asked:** "I'm woking on a new project called the perfect human that explores the limits to the human biology. I want to make a website along with this project that shows the different specific sections of each of the parts of the biology and how they look and explains the differences of everything." + his brainstorm notes + "Just build the repository with the simple 3D human design that you can select the specific parts of the body and it will talk to you about it."
- **Decided (Claude, no interview because he said "Just build"):** public repo + GitHub Pages, $0, no accounts; "talk to you" taken as on-screen explanation; 13 fixed body parts; content only from his notes; three.js 0.170.0 vendored; figure built from simple shapes (no downloaded model, no licence risk).
- **Built (two builders in parallel, merged by the manager 2026-11-30):** `js/scene.js` (see-through figure, 13 tappable parts, e67c5ba) and the page + content + tests (c591a8a); `docs/research.md`.
- **Verified how:** builders: data test 7/7, ui-flow 20/20 scenarios (each check seen failing on a broken copy), scene-ui 83/83 in WebKit and Chrome. Manager, 2026-11-30: the real 3D inside the real page via phone-view (WebKit 393×659: home view and Eyes picked; desktop 1440×900: Spine picked), no page scroll, no console errors, screenshots looked at.
- **Open:** Tim to look at v1; wording and looks he didn't specify are listed in progress.md "Open for Tim"; real iPhone touch not verified.
