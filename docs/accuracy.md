# How well does "show it three times" work?

Measured 28 December 2026. One person shows an exercise three times; the app learns from that alone and counts **other people**. A count is right when it is within 1 of the true number.

| Test | Right |
|---|---|
| 8 physiotherapy exercises, people 1 to 4 (used to tune the settings) | 117 of 124 (94%) |
| Same exercises, people 5 to 8 | 100 of 113 (88%) |
| 9 other movements, taught by healthy people, done by healthy people | 845 of 936 (90%) |
| The same 9, done by **rehabilitation patients** | 603 of 728 (83%) |

- Lessons the app cannot count itself are refused, and the person is asked to show it again. That happened in 3 of 63 lessons in the first dataset, and those are not in the table. With them included the first two rows are 93% and 83%.
- **Weak: small side steps.** Side taps were right in 131 of 208 cases for healthy people and 73 of 144 for patients. Without them the last two rows are 98% (714 of 728) and 91% (530 of 584).
- **Weak: telling similar movements apart.** An arm raised forwards is counted when raised sideways was taught, and the reverse. Marching is counted when squats were taught. Over all pairs, a wrong exercise was counted more than once in 114 of 1,736 cases (7%).
- In one recording the tracker lost an arm completely, and the app counted nothing rather than guessing.

## What these numbers do not say

- Settings were tuned on people 1 to 4. After the first run on people 5 to 8 one rule was fixed, and after the first run on patients the weight of the feet was reduced, so neither group is a fully unseen test.
- The people in the first dataset were 19 to 21 years old. The second was recorded with a Kinect depth camera, and its separate clips were joined end to end.
- True counts for the first dataset were read by eye from laboratory motion-capture drawings, then checked against the angle of the joint the researchers named. Marching and knee straightening use that angle, with two recordings corrected by eye.
- It counts movement. It does not judge whether the movement is safe or right for a person.

## Data

- Clemente et al. 2023, *Feasibility of 3D Body Tracking from Monocular 2D Video Feeds in Musculoskeletal Telerehabilitation*, CC BY 4.0, https://zenodo.org/records/10408307. The body points come from MediaPipe, the tracker this app uses. Part of it, thinned and rounded, is in `tests/fixtures/physio.json`.
- Miron et al. 2021, *IntelliRehabDS*, CC BY 4.0, https://zenodo.org/records/4610859

Repeat it: unpack both into one folder, then `DATA=<folder> node scripts/accuracy/physio.mjs people=5678` and `DATA=<folder> node scripts/accuracy/patients.mjs`.
