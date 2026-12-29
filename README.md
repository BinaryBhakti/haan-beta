# Haan Beta

"Papa, did you do your exercises?" "Haan beta, kar li." (Yes dear, done.)

Show any exercise to the camera three times. The app works out which part of the body moves and how, and your parent's phone can then count it, aloud, in Hindi or English. You see what was really done on a wall calendar. No app to install, no account, and the video never leaves the phone.

![Home page, counting, and the family calendar](docs/img/screens.png)

**Try it without a camera:** open https://haan-beta.amplify.app and press "See the demo". It learns from one recorded person and counts another, live in your browser.

**Watch (2:36):** https://youtu.be/77yiVfxbnt4 · **Read the story:** https://builder.aws.com/project/3OABs90ZKgRhtANiwgAcb9MvYGM

## What is unusual

There is no list of supported exercises. `src/lib/move.ts` (about 200 lines, no training) turns body points into bone directions, finds the movement that was repeated, checks that it can count its own lesson, and then counts other people from their own starting position. Tested on published recordings of people and rehabilitation patients: **[docs/accuracy.md](docs/accuracy.md)**, including where it fails.

## Run it

Node 24, Docker and the AWS CLI.

```sh
npm install
aws amplifygen3 local run   # database, API and site on this computer
npm test                    # learning, counting, and who may see what
npx playwright test         # the whole app in Chrome and Safari's engine
```

Deploy: `aws amplifygen3 deploy -e preview`. How everything fits together: open [docs/architecture.html](docs/architecture.html).

## Limits

It counts; it does not judge whether an exercise is safe or right for someone. Use exercises from a doctor or physiotherapist. "Stop, it hurts" is shown on the family's page but is not an emergency alert. Small side steps and very similar movements are its weak spots.

## Licences

Code: MIT. Body tracking: MediaPipe Pose Landmarker (Apache 2.0). Fonts: Khand and Mukta (OFL 1.1). Test, starter and demo recordings: Clemente et al. 2023, CC BY 4.0, https://zenodo.org/records/10408307 (thinned and rounded). Film: person on camera from Junkes-Cunha et al. 2014, CC BY 2.0, doi 10.1186/1475-925X-13-98 (the clip itself is not in this repo).

Built for the AWS Amplify Your Ideas competition with the AWS Amplify skill from the AWS Agent Toolkit: [docs/proof](docs/proof).
