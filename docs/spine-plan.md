# Spine: the redesign, its sources and its costs (2026-12-01)

**Tim's words** (his, not ours): notes: "Fix human design flaws: … redesign spine, knees, and pelvis (the conflict between birth and upright walking)". 2026-12-01: "spine, pelvis, and knees still don't have any visuals or many details on them". Key theme: trade-offs.
**Everything else here is ours, awaiting his OK.** He never described the redesign. It is assembled from papers read on 2026-12-01 (PubMed / Europe PMC abstracts, full text where marked FT). No finished "best spine" exists in the literature: the sources support the single points, and the combination is ours.

## The flaws today
1. **The curve makes vertebrae slide.** Castillo & Lieberman 2015, Evol Med Public Health, PMC4315061 (FT): "Lumbar curvature (lordosis) is one factor that generates shearing between adjacent vertebrae and at intervertebral joints." Most often "between the last lumbar and the sacrum".
2. **Bending squeezes discs.** Wilke 1999, Spine 24(8):755, PMID 10222525: "relaxed standing, 0.5 MPa; standing flexed forward, 1.1 MPa; … lifting a 20-kg weight with round flexed back, 2.3 MPa". One 70 kg man, one L4-L5 disc ("single-subject design").
3. **Discs have no blood supply.** Urban 2004, Spine 29(23):2700, PMID 15564919: "The disc is avascular, and the disc cells depend on diffusion from blood vessels at the disc's margins"; "oxygen and glucose concentrations are lowest in the center of the nucleus"; "Loss of nutrient supply can lead to cell death".
4. **Arching back can crack the lowest arch (spondylolysis).** Ward & Latimer 2005, Spine 30(16):1808, PMID 16103848: facets of L4 and S1 "impinging on adjacent sides of the par interarticularis during hyperlordosis".

## Candidate changes
| Change | Support (quote) | Cost | Verdict |
|---|---|---|---|
| Wider discs, same height | Natarajan & Andersson 1999, Spine (finite-element model; areas 1060 / 1512 / 1885 mm2, heights 5.5 / 8.5 / 10.5 mm): "Discs with a ratio of small disc area to disc height were more prone to larger motion, higher anular fiber stresses, and larger disc bulge." Wren 2018, PMID 29095410: "patients with spondylolysis have increased LL and smaller vertebral CSA". | Same paper: small area to height = "larger motion", so a wider disc moves less | **Taken.** Drawn as the paper's 1512 → 1885 mm2 (each way x sqrt(1885/1512) = 1.117), same height |
| More blood vessels behind each disc | Boubriak 2013 (cow tails), PMID 23311982: "The density of blood vessels supplying the discs was markedly greater for the largest disc than the smallest disc"; disc height "had no significant effect on cell density" | Lotz 2013, PMC3854605 (FT): "Thin, porous end plates may favor disk health and thick, impermeable end plates favor vertebral integrity." | **Taken, speculative in people** |
| Joints set wider from L4 to the sacrum | Ward & Latimer 2005: "Individuals with adequate increase in interfacet distances from L4 through S1 are less likely to develop or maintain defects." | none found | **Taken** (it is what healthy people already have more of) |
| Extra interlocking joints (armadillo) | Oliver 2016, J Exp Biol 219:2991, PMID 27473436: xenarthrous articulations do "the dual role of stiffening the vertebral column and increasing mobility". Gaudin & Biewener 1992: stiffer "for both dorsal and lateral bending"; "some, but not all" of it due to the extra joints | Stiffer back; evolved for digging | **Taken, speculative in people** |
| Stay in the middle of the human shape range | Plomp 2019, PMC6916256 (FT): hernia-linked vertebrae have a body "more circular and more ventrally wedged, relatively short pedicles". Plomp 2020 ("overshoot hypothesis"), PMC7053264 (FT): cracked-arch vertebrae show "increased dorsal wedging, narrower inter-facet distances, and zygapophyseal facets that are more coronally oriented" | either end has its own failure | **Taken as the trade-off screen** |
| Flatten the curve | less shear | Castillo & Lieberman: the curve's benefits are "positioning the upper body's center of mass over the hips, stabilizing the trunk and decreasing the costs of upright posture" | **Rejected: the curve stays** |
| Thicker discs (Olshansky, Carnes & Butler 2001, Scientific American. Its running text was read in the 2023 reprint: "lower vertebrae have grown bigger to cope with the increased vertical pressure"; "these fixes do not ward off an array of problems that arise from our bipedal stance". Its drawing notes were not: only search excerpts and the Newswise summary) | "thicker disks", from a search excerpt only | Natarajan: "Discs with the most height and smallest area are exposed to much higher risk of failure" | Rejected |
| Forward-tilting torso, curved neck (Newswise summary of the same article) | pictured there | no test of it found; no longer looks like us | Rejected |
| Hero shrew spine (Cullinane 2000) | "5 times more resilient to simple axial torsion per body mass unit"; "no creep relaxation … a rigid construct" | a rigid back; purpose "remains unknown" | Rejected, too rigid |

## What is speculation, and how the screen says so
- Wider discs: the paper is a computer model → the perfect side says **Computer model**. Its pressure bar is our arithmetic (measured pressure x 1512/1885) and says **Estimate**.
- More vessels, interlocking joints: proven in cows / armadillos only → **Untested in people**.
- How far things slide, bulge, pinch or lean is drawn by us, larger than life, not from data → **Exaggerated** at those steps. The bone crack is shown as the outcome of the worst case.
- Perfect not cracking in the joints story is **reasoned**: Ward & Latimer support only the wider joints ("less likely"), and nobody has tested the combination.
- Slide and squeeze arrows: weight split along and across the model's own L5-S1 disc (angle measured from its vertices, no number printed).
- Vessel and cell counts, and the fading of the center, are illustrative.

## Cleared for the screen
Only numbers and animals on this list may be shown in the Spine section besides those in Tim's notes (read by tests/data.test.mjs).
- 0.5 MPa, 1.1 MPa, 2.3 MPa: Wilke 1999, measured.
- 0.4 MPa, 0.9 MPa, 1.8 MPa: the same x 1512/1885, shown only with "Estimate".
- Armadillo: interlocking joints, Oliver 2016. Cow: blood vessels behind discs, Boubriak 2013.
