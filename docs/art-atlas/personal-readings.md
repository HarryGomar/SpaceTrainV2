# What changes a reading?

The first paragraph now tests a possible explanation for a recurring preference. It can reveal a disagreement between liking and admiration, agreement between those judgements, or a preference that carries across two different kinds of scene. The two named works illustrate the finding. Open **What gave it away** for the original scores, a looking exercise, and the sets that support or complicate the idea.

## Reproduce the examples

Run `node scripts/serve-art-atlas.mjs --preview-reading --port 56383` and open [the six examples](http://127.0.0.1:56383/art-atlas/sample.html?compare). The fixtures and their entry point live outside the public site. The preview reads no account history and saves no answers.

The first three use the same 100 rounds, five favourites and appeal scores. The second replaces each admiration score with 100 minus its original value. The third sets every admiration score to 50. Flat admiration scores give no evidence about technique, so the example instead examines strokes inside and outside landscapes.

The last three use the same 34 fresh appeal sets. The fixture blends 32% of each original rating with 68% of a deliberately strong preference for depth, proximity or distortion. The target is 82 when the feature is present, 18 when absent and 50 when uncertain. Follow-ups from the old history are excluded. These examples illustrate how wording changes. They cannot establish whether the interpretation fits a real visitor.

## Evidence rules

Choose one eligible feature from the existing appeal analysis before looking at the admiration scores. Seven features have authored interpretations. Require a repeated positive direction across at least six sets, two thirds of eligible sets and four artists. Skip a challenged interpretation. Only reviewed evidence can distinguish presence from absence.

* For technique, compare group means within the two questions separately. Require gaps of at least 15 points on both, a consistent pattern in at least four groups and three quarters of the eligible groups, and at least three artists per side among the supporting groups. Count each fresh group once. Reassign the same admiration scores within each group and calculate the fraction of assignments with an equally large or larger absolute sum of mean gaps. Withhold the claim above 2%. This is a conditional check on a fixed feature.
* For transfer across settings, compare the feature within each of two predefined settings. A set can contribute to one side only. Require at least three supporting sets and three artists with the feature per setting, at least 75% support on each side, and at least eight supporting sets overall. Each example must have earned at least 60 and exceeded the mean of the works without the feature by 15 or more.
* Artworks also differ in other ways. A repeated association is a reason to look again. It cannot establish the cause of a person's preference. Existing readings remain available when the test is inconclusive.

Run `node tools/experiment-art-readings.mjs 1000` for seeded sensitivity checks. The admiration shuffle preserves appeal and can therefore still produce a reading across settings. The joint shuffle reassigns appeal scores within discovery sets and reassigns intact pairs of scores within technique maps. It refits the appeal analysis without reusing old follow-ups. The jitter checks perturb both map coordinates, leaving the discovery scores alone. All runs share one constructed history and the checks informed the wording thresholds. They do not estimate accuracy on new people.

## How to read the page

Two visual qualities can lead the page when they recur across enough independent appeal sets. The first supplies the technique or subject comparison. The second has its own set count in the explanation. A favourite selection can describe those specific paintings, and can still provide an opening when evidence from the rest of the quiz is sparse. A declared contrast between favourites and dislikes retains priority.

The reading and image export use the same supporting answers. They show one additional finding at a time. Each question keeps its own scale.

| Question | How an example qualifies |
| --- | --- |
| Attention | A work scored at most 35 for appeal and at least 75 for attention on the same map. |
| Connection | Two paintings from the same map are within 12 points for understanding. One scored at least 65 for connection, the other at most 35. |
| Worth another look | Both return ratings are at least 75. One painting felt calm and one tense, with tension scores at most 35 and at least 65 respectively. |
| Interpretation | The existing repeated comparison identifies a clearer scene and a scene with more possible meanings. |
| Background stories | One sourced note increased appreciation and another left it unchanged. Uncertain responses are excluded. |
| Familiarity | Two previously seen paintings elicited opposite personal reactions in separate preference responses. |

Only examples that have been earned appear in the export menu. The visual qualities, favourite selection, arrangements, ratings, repeat answers, later checks and suggestions retain separate roles. Opening a section or changing an image export never changes the answers.

The regression test in `tests/art-atlas/personal-reading.test.mjs` drops both favourite rounds and checks that the full example keeps its visual headline and interpretation. It also holds the favourites fixed while levelling attention, which removes just that finding.
