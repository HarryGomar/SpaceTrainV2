# Reading a four-letter Art Atlas profile

The four letters summarise preferences in the paintings a visitor has rated for personal appeal. In **NDBV, The Wayfarer**, three recurring preferences point to landscapes, depth and visible marks. A fourth points to strong colour. Change the last letter to **M** and the same landscape becomes **The Tonalist**, a reading about distance created through small tonal shifts. **NDB·** leaves the colour question open.

A visitor can explore [all sixteen readings](../../public/art-atlas/taste-types.mjs) at `profiles.html?types`, try the sliders at `profiles.html?examples` and see evidence requirements at `profiles.html`. The gallery illustrations are selected by hand. An individual profile uses the visitor's own comparisons. The letter names and profile titles are editorial choices.

## What goes into each comparison

| Position | Positive end | Negative end | An ambiguous case |
| --- | --- | --- | --- |
| Subject | I · Intimate figures | N · Natural settings | A foreground figure in a landscape can have both qualities. |
| Space | D · Layers of depth | O · Open space | A long view may also contain an expansive sky. |
| Surface | P · Precise edges | B · Visible brushwork | Deliberate contours and visible paint marks can coexist. |
| Colour | V · Vivid | M · Muted | A picture can have many different hues of low intensity. |

The first three coordinates subtract two reviewed indicators. A work with both or neither scores zero. An unknown review stays unknown. Colour uses twice the percentile of measured RGB channel separation minus one. The [measurements and sensitivity checks](reproduction-measures.md) describe which changes can result from the reproduction itself. The gallery allows searches across the two collections for any of the 16 reviewed qualities and for the extremes of eight measured properties. Only the outer quarters get searchable measurement labels.

[Iigaya and colleagues](https://pubmed.ncbi.nlm.nih.gov/34017097/) studied combinations of image features in art preference. [Corradi and colleagues](https://pubmed.ncbi.nlm.nih.gov/31587262/) studied how the importance of visual features differs between observers. Those ideas motivate joint scoring within one person's answers. [MacCallum and colleagues](https://pubmed.ncbi.nlm.nih.gov/11928888/) discuss information loss when continuous quantities are split into categories. Here each estimate stays continuous underneath the display. The research does not validate these four axes, their cutoffs, the names or a theory of sixteen kinds of people.

## From responses to letters

The existing personal appeal pipeline supplies validated discovery sets. Repeated works and follow-ups cannot accumulate extra discovery votes. Admiration, understanding, attention and emotional connection remain distinct responses in [close readings](close-readings.md). No answer in the example gallery enters the study.

1. Work within a set. Centre each coordinate over the measured works. Below a spread of 0.5, ignore that coordinate for this set. Missing values carry zero direct weight. Centre appeal within the set and cap deviations at 40 points in either direction.
2. Fit the four coordinates together using ridge regression with a unit diagonal penalty. Divide each set's cross-products by its size. The coefficient must reach both five points and 2.5 times its scatter across sets. [The experiment report](profile-experiments.md) defines the scatter and compares six alternatives.
3. Pick one pair per set by visual contrast with a penalty for other differences, before looking at the scores. Require five informative sets, three wins by at least ten points with at least three known winning artists, and more wins than losses of that size. At least two winning works must lie on the reported side by 0.2 or more. A pattern of rejecting landscapes alone cannot earn a preference for intimate figures.
4. Withhold a letter when the existing checks flag conflicting contexts or reversals, or a supporting pair reverses by at least ten points on its explicit return. Keep the comparisons visible. These rules are editorial safeguards and have no calibrated probability interpretation.
5. Offer at most one extra observation from the other seven image measurements. The high and low works need at least 35 percentile points of separation in six or more sets. The highlighted direction must lead by 12 appeal points in at least five sets and three quarters of eligible comparisons, across at least three artists. This is an exploratory observation selected from several candidates. It cannot supply another letter.
6. When an extra observation qualifies, fit the model again with that measurement as a fifth coordinate. If the extra effect clears the same scatter and magnitude thresholds, exceeds the original effect and reduces the original direction below five points, leave that letter open. The first version assigned vivid colour when we planted only lightness. After this check, none of the seven additional measurements alone produces a letter on the opening panels. Planting only colour still gives V. This diagnostic covers a strong rival explanation, and weaker or unmeasured influences can remain.

## Checks and limits

Run `node --test tests/art-atlas/taste-signature.test.mjs` from the project root. A deterministic fixture assigns each work a baseline appeal of 50 plus 17 times each signed coordinate, rounded and clipped to the response scale. All 16 sign combinations recovered their intended codes on the first 18 eligible panels. Removing one panel at a time preserved all 288 strong cases. The test also covers blank, tied and near-tied scores, isolated high ratings, contradictory follow-ups, missing measurements, the rendered result, gallery navigation and sharing.

The [independent simulation](profile-experiments.md) uses noise and includes weaker, single-effect and noise-only cases. The strict estimator recovered a complete correct code in only 25.5% of the noisy 50-round runs. The additional presentation checks can withhold more letters. Neither test estimates real visitor reliability. The next useful check would compare consenting visitors' first readings against newly rated works and later repeat visits, reporting the fraction left unresolved as well as the fraction reversed.

## How the profile fits into results

[Readme’s own description](https://apps.apple.com/us/app/readme-date-in-your-own-words/id6762884615) uses a memorable archetype as a way into a fuller account. [Bustle’s walkthrough](https://www.bustle.com/life/readme-dating-app-readers-books-costar) describes comparisons between passages and the difficulty of understanding why those passages were paired. For Art Atlas, a visitor should be able to trace the name back to a choice, challenge it with a counterexample and see what would change under a different preference.

The original headline, favourite paintings, thread links and evidence dialogs keep their jobs. A new link beside the threads leads to the four preferences under the paintings. Each control shows its own comparison, with the same colour used for the corresponding letter in the explorer. The painting note refers to the higher-rated example in a supporting pair. For colour it describes the reproduction. A close comparison means the two works were less than ten points apart.

With three letters resolved, both matching names appear as possibilities. With all four, the nearby profile differs only on the axis with the smallest ratio of fitted magnitude to reporting threshold. This is an illustration of what a letter changes, with no claim to be the visitor’s second most likely type. Switching letters in the explorer changes the example and leaves the visitor’s responses alone.

To evaluate this with visitors, first ask them which specific choice explains their reading, then invite them to find an exception. After a fresh set of paintings, check whether the letter they expected to change was actually the one that moved. Record how often visitors correctly distinguish an example they explored from a preference they earned.

## Trying a complete example

Run `node scripts/serve-art-atlas.mjs --preview-reading --port 56383` and visit `/art-atlas/sample.html` on that loopback server. The fixture lives outside the public app and the normal server returns 404. The counts above the title open the study statistics. The original reading comes before visual preferences. The 100 simulated responses cover 37 distinct preference sets, 131 works in those sets, five favourites, 19 response maps and six curatorial exercises.

The sample uses the normal analysis and view modules. Its entry point loads only the catalogue and a synthetic study. It never starts the app session or account synchronisation. Run `node tools/generate-art-atlas-sample.mjs 2` to rebuild both blocks of 50 rounds and `node --test tests/art-atlas/sample-profile.test.mjs` to verify the restored questions, responses and controls.

The sample leaves space unresolved. A forecast favoured *In the Omnibus*, while the simulated ratings favoured *Early Morning After a Storm at Sea*. That pair tests an earlier prediction about open space. The counts below it come from the widest visual contrast in each eligible set. These can be different pairs from the same set. The forecast contributes no additional vote.
