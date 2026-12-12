# What four letters can tell us after 50, 100 and 150 rounds

A viewer who strongly likes precisely drawn faces may still have no marked preference for colour. Giving that person a complete four-letter code would fill in an answer the study has yet to earn. We tested how often six scoring methods distinguish a clear preference from a weak one, using real panels and simulated responses.

[Run the experiment](../../tools/experiment-art-profiles.mjs) from the repository root with `node tools/experiment-art-profiles.mjs`. Use `--json` to print the measurements and one JSON array per checkpoint. The optional `--proxy` uses the older editorial colour descriptor for comparison. The numbers here use the measured chroma ranks of local previews. The harness never loads personal sessions.

## Which paintings can distinguish the poles?

We prepared a fresh journey with the fixed ID `synthetic-art-profiles`, rated ordinary personal appeal panels at 50 to hold the route constant and marked other activities skipped. At each checkpoint we retained first appearances in discovery panels containing at least two fresh works. A later comparison can reuse a painting, so the number of usable works can fall below the size of the released collection. A different sequence of answers or optional follow-ups can change the opportunities available.

The table gives usable sets and distinct works, followed by **contrasting panels / measured works** for each axis. Each panel contributes at most once to the count per axis. Shared artists and the curated panel designs introduce dependencies even between panels.

| Rounds | Sets | Works | Intimate figures vs nature | Depth vs open space | Precision vs brushwork | Vivid vs muted |
| --- | --- | --- | --- | --- | --- | --- |
| 50 | 18 | 72 | 16 / 72 | 18 / 71 | 13 / 53 | 17 / 72 |
| 100 | 32 | 125 | 28 / 125 | 31 / 121 | 22 / 84 | 30 / 125 |
| 150 | 48 | 179 | 42 / 177 | 44 / 172 | 31 / 116 | 43 / 179 |

We use the difference of two source-bound presence indicators for the first three axes, with both reviews required. A painting with both qualities and one with neither each receive zero on that contrast. The fourth axis uses twice the chroma percentile minus one. A panel must span at least 0.5 on the corresponding scale, equivalent to 25 percentile points of chroma. Opposing endpoints are unnecessary. A group can contrast an intimate portrait with a neutral work without containing a landscape. In the opening, only seven panels directly oppose an intimate figure to a natural setting.

The largest absolute correlation between centred columns is 0.20 at 50, 0.19 at 100 and 0.17 at 150. These are correlations within this panel design. At 50, precision and colour show the largest overlap. The precision axis also lacks 19 of 72 source measurements, so one viewer can have fewer opportunities for that distinction.

## Which scores endure another run?

At each checkpoint we generated 192 synthetic viewers per scenario. In the four-effect scenarios all 16 sign combinations occur equally often. Each simulated score starts at 50, adds the dot product of the four coordinates and planted effects, a shared Gaussian panel shift of standard deviation 12, then independent Gaussian noise. Missing coordinates contribute no planted effect. Scores are rounded to integers and bounded from 0 to 100. A second version keeps the same works and effects and draws fresh noise and panel shifts. Repeating these inputs checks stability under the assumed noise, without measuring the reliability of real visitors.

The **noisy** simulation assigns each axis a signed 12-point effect per coordinate unit and adds noise of standard deviation 20. The **noise-only** simulation has no effects and the same noise. The **single** simulation assigns one axis a signed 16-point effect and uses noise of standard deviation 16. All entries below are percentages.

- **Recovered** counts correct signs out of all planted axes in the noisy run, including unresolved axes in the denominator.
- **Exact code** requires all four noisy directions to be present and correct for that viewer.
- **Retained** counts initially reported noisy directions which survived the second draw unchanged. A later unresolved direction counts as a loss.
- **Noise false** counts directions assigned to axes in the noise-only case. **Single false** counts directions assigned to the three unplanted axes when one genuine preference exists.

| Rounds | Method | Recovered | Exact code | Retained | Noise false | Single false |
| --- | --- | --- | --- | --- | --- | --- |
| 50 | votes | 52.3 | 7.8 | 55.2 | 4.2 | 2.6 |
| 50 | capped | 76.7 | 32.3 | 82.9 | 15.6 | 10.1 |
| 50 | ridge | 91.4 | 69.8 | 91.2 | 16.4 | 6.4 |
| 50 | guarded | 86.8 | 57.3 | 88.5 | 11.7 | 5.9 |
| 50 | strict | 71.2 | 25.5 | 68.7 | 4.4 | 2.6 |
| 50 | permuted | 51.7 | 4.7 | 50.1 | 2.3 | 0.5 |
| 100 | votes | 52.7 | 4.2 | 60.5 | 1.2 | 1 |
| 100 | capped | 81.5 | 43.2 | 85.5 | 4.8 | 3.3 |
| 100 | ridge | 96.2 | 84.9 | 96.2 | 6.1 | 2.3 |
| 100 | guarded | 95.8 | 83.3 | 95.9 | 6 | 2.3 |
| 100 | strict | 88 | 58.9 | 89.9 | 2.7 | 1.2 |
| 100 | permuted | 80.2 | 34.4 | 83.9 | 3 | 0.2 |
| 150 | votes | 49.3 | 6.3 | 62 | 0 | 0 |
| 150 | capped | 83.7 | 49.5 | 85.7 | 1.7 | 1.4 |
| 150 | ridge | 99 | 95.8 | 98.8 | 4.4 | 0.7 |
| 150 | guarded | 99 | 95.8 | 98.7 | 4.4 | 0.7 |
| 150 | strict | 97.5 | 90.1 | 97.1 | 1.7 | 0.5 |
| 150 | permuted | 93.9 | 76 | 93.3 | 2.5 | 0.3 |

In the strong scenario with effect 16 and noise 12, strict recovered the entire code in 99% of opening runs. With small effects of 6 and noise 20, that dropped to 0.5%. For those weak effects, only 25.9% of initially reported directions were retained on the second draw. A partial code or a reading about a specific comparison is often a better description of the available evidence.

## What each method computes

We subtract each panel's mean response and cap deviations at ±40. We centre each artwork coordinate on the works with measured values within that panel. Unknowns have zero direct leverage on that coordinate. Columns with insufficient spread have zero leverage throughout the panel. All methods require at least five informative discovery sets per axis.

1. **Votes** takes one sign per informative panel when its univariate slope reaches magnitude 8. The net vote must reach 40% of all informative sets.
2. **Capped** averages those univariate slopes after clipping each at ±20. It requires magnitude 5.
3. **Ridge** fits all four columns jointly. Each panel contributes its cross-products divided by the number of artworks in that panel. We add an identity matrix to their summed Gram matrix and require coefficient magnitude 5.
4. **Guarded** and **strict** use that joint fit and require, respectively, 1.8 or 2.5 times the root sum of squared panel residual contributions to the coefficient, with a floor of 5. Each contribution is the appropriate row of the regularised inverse Gram matrix applied to a panel's residual cross-products.
5. **Permuted** uses the analytic standard deviation of a coefficient under independent random reorderings of each panel's responses. The variance is the sum over panels of sample response variance times the squared norm of that panel's coefficient weights. The magnitude must exceed both 5 and 2.25 times this standard deviation.

All methods abstained on exact ties at 2, 50 and 98, and on nearly tied groups with large shifts in the group average. Both strict and permuted abstained when one panel contained a single 100 and every other response was 50, tested with each panel as the outlier.

## Implications for presentation

Plain ridge recovers many directions but invents one in roughly one in six noise-only axes early on. The strict variant allows more early discoveries than the permutation rule. The latter is especially cautious when several preferences coexist, because randomly reordering all responses also breaks the signal from the other three axes. It has the lowest early false assignment rate in the single-effect scenario. Treat a weak direction as an invitation to compare again. Keep the actual scores, missing reviews and examples available.

These are independent experimental estimators, separate from the production code and any additional promotion or artist checks. A linear data generator favours linear estimators by construction. Actual visitors may change their minds, react differently to a familiar artist or value a feature only in certain subjects. Neither these simulations nor the 16 editorial names establish population types, confidence levels or psychometric validity.
