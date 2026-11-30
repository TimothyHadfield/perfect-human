# Research: what already exists (2026-11-29)

Web research only, about 12 searches and 25 page reads. Everything below is from pages actually opened unless marked "not confirmed" or "search result only".

## Bottom line

**Nothing found does what Tim wants.** The two halves exist separately: (1) 3D body explorers where you turn a body and click a part, but they only describe today's human and are built for medical students; (2) "redesigned human" projects (Alice Roberts' Perfect Body, Graham, the Scientific American "built to last" article, Lents' book), but they are a sculpture, a magazine article or a book, with a short list of 8-10 changes and no body you can turn and click. The closest single thing is Meet Graham's website (a 360-degree view of a redesigned human with a note per feature), but it covers one goal only (surviving a car crash) and is a photo-style view of a sculpture, not a full body. Two searches for an interactive "upgraded human, click a part, see the animal it borrows from" site found none. Tim's version is different because it joins the two: a turnable 3D human where every part has a "today vs. redesigned" note, covering flaws, animal borrowings and physical limits together.

## Group 1: free interactive 3D body explorers

| Name | Free? | What's good | What's missing vs. Tim's idea | How it makes money |
|---|---|---|---|---|
| [Zygote Body](https://www.zygotebody.com/) | Yes, "Lite" at $0. Full orbit rotation and panning are marked premium-only. | Drag to turn, scroll to zoom, opacity slider peels layers, click a part to select, search box. Male and female. | Today's human only. No "why is this a flaw" or redesign text. Free tier restricts rotation. | Subscriptions: Premium from $4/month, Professional from $98/month (image rights). |
| [BioDigital Human](https://www.biodigital.com/product/the-biodigital-human) | Limited: free Personal plan = 10 model views per month and 5 saved models. | Over 14,000 structures, 600+ conditions in 3D, runs in the browser and on phones, quiz and tour builders. | Medical focus, today's human only. Free limit is very tight. Far more detail than a casual reader needs. | School and Business plans (prices not shown on the page). |
| [Human Atlas (open source)](https://github.com/ashemag/human-atlas) ([live demo](https://human-atlas-seven.vercel.app)) | Yes, fully. Code MIT, model data CC BY 4.0. | Built with React + three.js. 2,234 clickable meshes. Has mobile layouts. Shows a small team can do this for free. | Today's human only, adult male only. About 33 MB of geometry (heavy on a phone). README says not tested on real phones. | Nothing (hobby/open-source project). |
| [Innerbody anatomy explorer](https://www.innerbody.com/htm/body.html) | Appears free (no price shown; not confirmed in words on the page). | Organised by 12 body systems, plain-language text per part. Good model for short readable part descriptions. | Illustrations you click through, not a body you turn. Today's human only. | Page links to its own supplement shop and product-review pages (affiliate/ads not confirmed). |
| [Open Anatomy](https://www.openanatomy.org/) | Yes. | Free atlases from a Harvard-affiliated hospital lab, open-source software. | Separate organ atlases (brain, knee, liver...), not one whole body. Desktop browsers only; mobile viewer "planned". Licence not stated on the page. | Research grants (US NIH); also seeking sponsors. |

Also seen: [Visible Body](https://www.visiblebody.com/) is a paid product for students and schools (prices not confirmed; free extras are flashcards and lesson plans, not the 3D app). [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy) is a free Blender atlas, not a website. "Somakine" (three.js anatomy viewer) appeared in search results only, not opened.

## Group 2: "redesigned / perfect human" projects

| Name | Free? | What it is / what's good | What's missing vs. Tim's idea | How it makes money |
|---|---|---|---|---|
| [Meet Graham](https://www.meetgraham.com.au/) (Australian TAC, 2016) | Yes (site returned "403 blocked" to my reader, so its current state is not confirmed). | A sculpture of a human built to survive car crashes, by artist Patricia Piccinini with a trauma surgeon and a crash expert. Flat face, bigger skull, airbag-like ribs, thick skin, knees that bend all ways. Website is a 360-degree tool for exploring his features; about 1.5 million visitors in week one. | One goal only (crashes). A fixed sculpture, about 8 features, no animal sources, no "pick any body part". | Nothing: government road-safety campaign (about AU$200,000, zero paid ads). |
| [Alice Roberts' Perfect Body](https://blog.sciencemuseum.org.uk/making-the-perfect-body/) (BBC Four / Science Museum, 2018) | Blog post is free. | Closest in spirit. Each change names its source animal: octopus-style retina (no blind spot), cat ears, bird lungs (one-way airflow), dog-style heart arteries, chimp spine (4 lumbar vertebrae), marsupial pouch, ostrich legs, colour-changing skin. | A physical 3D-printed sculpture plus a TV show. No interactive online version mentioned. About 9 changes, no numbers, no "physical limits" angle. | TV programme and museum exhibit. |
| [If Humans Were Built to Last](https://www.scientificamerican.com/article/if-humans-were-built-to-last/) (Olshansky, Carnes, Butler; Scientific American, March 2001) | Paywall likely (full text not shown to me; not confirmed). Free summary [here](https://sciencedaily.com/releases/2001/02/010213071023.htm). | Redesign for one goal: a healthy 100 years. Forward-tilted torso, padded joints, thicker bones, shorter body, backward-bending knees, big mobile ears, rewired eyes. Each fix tied to a real ageing problem. | Magazine article with drawings. Not interactive. Only about ageing. | Magazine subscriptions. |
| [Human Errors](https://sciencebasedmedicine.org/human-flaws-demonstrate-evolution-not-intelligent-design/) (book by Nathan Lents, 2018; link is a review) | No (a book). | The fullest list of flaws: backwards retina, upward-draining sinuses, looping laryngeal nerve, weak knees/ankles/discs, shared food-and-air tube, broken vitamin C gene, needy diet, difficult childbirth. Good source material. | Lists flaws only; proposes no fixes (per the review). No visuals, no 3D. | Book sales. |
| [Your Inner Fish: Explore Your Inner Animals](https://www.pbs.org/your-inner-fish/interactives/explore-your-inner-animals) (PBS) | Yes. | Click a body part (eyes, teeth, back, brain, ears, legs, hands) and meet the ancestor animals behind it. Same "click a part, read a short story" pattern. | Looks backward (where parts came from), not forward (how to improve). 7 parts. 2D vs 3D not confirmed; whether the interactive still runs is not confirmed. | Nothing (public TV). |

## Ideas worth borrowing (as ideas only, Tim decides)

1. **Name the source animal on every change** (Alice Roberts does this: "octopus retina", "bird lungs"). It is the most memorable part of her project.
2. **Tie each fix to a real problem** people know (back pain, choking, hearing loss), the way the "built to last" article does.
3. **Layer slider** to peel skin, muscle, bone (Zygote Body's opacity slider) so inside changes like lungs and heart can be seen.
4. **Design goals as modes**: Graham = crash-proof, Olshansky = lasts 100 years. A switch between goals (longevity, strength, senses) would show that "perfect" depends on what for.
5. **Honest trade-offs**: critics noted Roberts' design gives things up (search result only, not opened). A short "cost" line per change would answer the obvious objection.

## Free 3D models that could be used later (nothing downloaded)

- **Whole-body low-poly human:** [Quaternius Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html), CC0, glTF/FBX/OBJ, about 13k triangles each (part of the pack is free, the rest paid). [MakeHuman](https://static.makehumancommunity.org/about/license.html) core assets are CC0 (program code is AGPL).
- **Organs and bones:** BodyParts3D 4.0, CC BY 4.0 (credit required), as used by [Human Atlas](https://github.com/ashemag/human-atlas); it is detailed (33 MB compressed for the full set), not low-poly, so it would need trimming.
- **Avoid for now:** [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy) is CC BY-SA 4.0 (share-alike: anything built from it must carry the same licence).

## Sources

Opened and read:
- https://www.zygotebody.com/
- https://www.zygotebody.com/pricing
- https://www.biodigital.com/product/the-biodigital-human
- https://pricing.biodigital.com/
- https://www.visiblebody.com/
- https://www.innerbody.com/htm/body.html
- https://www.openanatomy.org/
- https://github.com/ashemag/human-atlas
- https://github.com/Z-Anatomy/Models-of-human-anatomy
- https://blog.sciencemuseum.org.uk/making-the-perfect-body/
- https://www.ksl.com/article/40800465/meet-graham-a-human-designed-to-survive-a-car-crash
- https://www.contagious.com/news-and-views/insight-strategy-meet-graham
- https://en.wikipedia.org/wiki/Graham_(sculpture)
- https://www.scientificamerican.com/article/if-humans-were-built-to-last/ (summary line only)
- https://sciencedaily.com/releases/2001/02/010213071023.htm
- https://sciencebasedmedicine.org/human-flaws-demonstrate-evolution-not-intelligent-design/
- https://www.pbs.org/your-inner-fish/interactives/explore-your-inner-animals
- https://quaternius.com/packs/universalbasecharacters.html
- https://static.makehumancommunity.org/about/license.html

Tried but blocked (nothing read from them):
- https://www.meetgraham.com.au/ (403)
- https://www.tac.vic.gov.au/about-the-tac/media-room/news-and-events/2016/introducing-graham (403)
- https://www.smithsonianmag.com/smart-news/horrifying-sculpture-depicts-human-evolved-survive-car-crash-180959878/ (403)
- https://livescience.com/62895-building-the-perfect-body.html (403)
- https://www.biodigital.com/pricing (404)
