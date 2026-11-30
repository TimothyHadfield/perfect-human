# The Perfect Human — direction

_Tim's intent, from his first message (2026-11-29). **This overrules every other file.** No interview was run: Tim said "Just build", so items marked (assumed) are Claude's defaults, not his answers. Rerun `/kickoff` if the goal changes._

## What it's for
Tim (2026-11-29): "I'm woking on a new project called the perfect human that explores the limits to the human biology. I want to make a website along with this project that shows the different specific sections of each of the parts of the biology and how they look and explains the differences of everything."

First build, his words: "Just build the repository with the simple 3D human design that you can select the specific parts of the body and it will talk to you about it."

- Reading taken: "talk to you about it" = the site shows an explanation of the part you picked (text on screen), not spoken audio. (assumed)
- The project itself is a brainstorm that goes "one ability area at a time, borrowing from real animals as proof that something is biologically possible". His notes so far: [docs/source-notes.md](docs/source-notes.md). The site grows as he adds topics (next options he listed: strength, durability, healing, lifespan, more brain topics).

## Direction added 2026-11-30 (after he saw v1; his words)
- On the body: "i really don't like the 3D design of the human. Is there a way to make it look much much better? I suspect just putting more effore into making it entirely custome by hand won't be enough to satisfy me." → real anatomical model, not hand-built shapes.
- On showing the changes: "could you make very realistic and detailed visuals showing the changes this perfect human has rather than the original human (which also has visuals). Think about my polar plotter and the artifact's I had you make which showed animations, demonstrations, interactable things, etc. Every single change and whatnot should have clear visuals showing everything, not just wording. Bringing the user to different sections of the cite or something could help organize all this. Maybe clicking on the specific organ would enter you into that section and a simple back arrow brings you back."
- Readings taken: every change in his notes gets its own visual (animated or interactive where that shows it better), with the original human shown the same way for comparison; picking an organ opens that organ's own section; one back arrow returns to the body. Wording and numbers still come only from his notes; a visual may draw the mechanism the notes name (how a bird lung flows, where an octopus retina's nerves run) as real science has it, with sources kept in `docs/visual-sources.md`. Where the notes name a change but not what it is ("Redesigned spine / knees / pelvis"), no redesign is invented: ask Tim.

- On the sections (2026-11-30, later): "work hard on the perfect human project. do what you can to improve it and the artifact-like sections throughout the whole thing. improve the animatoins or whatnot so that it's not jsut random drag things." → every screen is an animated story that plays by itself (what happens, where the original fails, what the perfect one does, what it gains); a control stays only where it is a real experiment. Standard and scripts: [docs/story-plan.md](docs/story-plan.md). This covers the whole site, the body page included.

## Who uses it, and where
- Users: public site, no accounts (assumed)
- Devices: iPhone first, laptop too (assumed, same as his other sites)

## Hard constraints
- Money: $0, free tiers only, no card on file. GitHub Pages.
- Data: nothing about the visitor is stored except the last part they picked (their own browser only).
- Facts and wording come from Tim's notes. Don't add science claims he hasn't written or approved.

## Scope, in priority order
1. A simple 3D human you can turn, where you pick a body part and read about it: human today vs the perfect human, which animal it's borrowed from, and the trade-off.
2. New topics added as Tim brainstorms them (content lives in one data file).

## Parking lot (explicitly later / out)
- A "today / perfect" switch that changes how the 3D body looks (bigger skull, radiator ears…) · his description says "how they look", but the first build is the "simple" model; wait for his word
- Spoken audio (read aloud) · only if "talk to you" meant sound
- Pictures of the animals and of each organ · not asked yet
- Accounts, comments, sharing · not asked

## Taste
Not given yet. Built plain and dark (a 3D model reads best on a dark background), one accent colour, following the `design-taste` skill. Visuals, wording and names are Tim's calls.

## Working agreement
- Tim directs, Claude builds. Act on the recommendation, never ask permission, report results.
- Commit and push each finished change; confirm it's live.
