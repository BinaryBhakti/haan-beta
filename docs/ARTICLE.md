# "Haan beta, kar li": teaching a phone to count any exercise by showing it three times

> Draft. Two places in **[brackets]** need you. Do not publish with brackets left in. Category tag: `#social-good`. Also add `#aws-amplify`.

"Papa, did you do your exercises?"

"Haan beta, kar li." Yes dear, done.

**[Optional: two true sentences about someone in your own family. If there is nothing true to say, delete this line.]**

Every family with an older parent knows this conversation. After a fall, a knee problem or a surgery, the physiotherapist gives a few exercises to do at home. Then everyone goes back to their own city, and all that is left is the question and the answer.

I built **Haan Beta** for that gap. You show an exercise to your phone's camera three times. It works out which part of the body moves and how. Your parent opens a private link, presses one button, and their phone counts out loud in Hindi or English. You see on a wall calendar what was really done.

- **Live app:** https://haan-beta.amplify.app (the demo needs no camera and no account)
- **Code:** https://github.com/BinaryBhakti/haan-beta
- **Video:** **[YouTube link]**
- **Category:** Social Good

## Why it matters

Home exercises are the part of physiotherapy nobody sees. One review reports that 50 to 70 percent of patients do not fully follow them ([PMC9527092](https://pmc.ncbi.nlm.nih.gov/articles/PMC9527092/)). In India there is well under one physiotherapist for every 10,000 people ([World Physiotherapy](https://world.physio/)), so nobody is going to visit and check.

Good apps already count exercises with a camera. The ones I found work from a list of exercises somebody prepared. But a physiotherapist does not hand your father item 14 from a list. They say "lift it like this, but only up to here, because of the shoulder". I wanted that exact movement to be the one that is counted.

## The aha moment

I started the usual way, writing rules: a squat is when the knee bends past this angle. Every new exercise needed new rules, and the rules broke on real people.

Then I turned it around. **If someone shows a movement three times, the repetition itself is the information.** Whatever goes out and comes back three times is the exercise. Whatever stays still does not matter.

So the app never learns what a squat is. It turns the body into directions of bones, finds the pattern that repeated, and remembers two positions: the start, and as far as you showed. Counting is then one question: how far along that path is this person now? It is about 200 lines of TypeScript, with no training and no server doing the thinking. Google's open-source MediaPipe finds the body points; everything after that is the app's own.

It also takes its own exam. Before accepting a lesson, it tries to count the three repeats it just watched. If it cannot, it asks you to show it again.

In the demo you can watch this happen: one recorded person shows the movement, a different person does it, and a line shows what the counter sees.

## Does it work? Mostly, and here is where it does not

I tested it on published recordings: one person teaches, other people are counted, and a set is right if the count is within one.

| Who was counted | Right |
|---|---|
| Healthy people, 9 movements | 845 of 936 (90%) |
| Rehabilitation patients, same 9 | 603 of 728 (83%) |

Small side steps are weak, and it confuses close relatives, such as an arm raised to the front and to the side. Some settings were adjusted along the way, so this is not a perfectly blind test. The method and every failure are in the repo.

**No parent and no physiotherapist has tested it yet.** I had nobody available, and I would rather say so than invent a happy quote. That is the first thing I would change.

## Three bugs that taught me something

**The leg that was not there.** A sideways view is best for standing up from a chair, but one leg hides the other. My 30-second chair test waited politely for both legs and never started. Now one clearly seen thigh is enough. Lesson: test with a real person on video, not only with perfect data.

**Somebody else was being told.** I had written "the video never leaves the phone". That was true, but when I watched the network, the body-tracking library was sending usage reports to Google. No video, but not what my users would expect either. The app now answers those requests itself, and the page's security policy blocks them a second time. Lesson: do not promise privacy until you have watched the traffic.

**The limit that could be dodged.** Each plan may save 60 results a day. My check used the date the phone claimed, so results dated last week were never counted. A review with one question, "what if the phone lies?", found it. There is now a test that failed before the fix and passes after it.

## How AWS Amplify helped

I installed the AWS Amplify skill from the AWS Agent Toolkit and built with it from the first migration to production. The site, the API and a Postgres database live in one project. `aws amplifygen3 local run` gives me all of it on my laptop, and `aws amplifygen3 deploy` puts it online, first to a preview address and then to production, in about half a minute.

There are no accounts. Each plan has two secret links, and the database stores only their fingerprints. The tables cannot be reached at all; everything goes through a few small Postgres functions that check which link you hold. Papa's link can add results, and delete them, but can never read the history.

**A tip for other builders:** open your browser's network panel on the *deployed* site. Mine showed that the two big body-tracking files were being sent uncompressed, about 20 MB. I now pack them during the build and unpack them in the browser with `DecompressionStream`, which every modern browser has. The first use is about 9 MB instead, for a few lines of code.

## What it costs to run

So far, **$0.00**. It runs on the Amplify free plan, and I set a budget alert at one cent to be sure. The heavy work, watching the body, happens on the phone, so more users mean very little more server. The free database is 1 GB and sleeps when nobody uses it, so replays are kept for seven days and there are daily limits.

## What I learned, and what I would do differently

I built other ideas before this one and dropped them. They worked, but I could not picture a real person opening them twice. Next time I would spend the first day on that question.

I would also find one physiotherapist and one parent *before* writing the counter. I have measured the counting. I have not measured whether anybody wants to be counted, and that matters more. It is why the parent sees exactly what is shared, can delete it, and why there are no streaks, no scores and no scolding.

Haan Beta counts. It does not say whether an exercise is safe or right for you; that is your doctor's or physiotherapist's job.

But the next time someone says "haan beta, kar li", you can both know that it is true.

*Built for the AWS Amplify Your Ideas competition. Recordings: Clemente et al. 2023 and IntelliRehabDS, both CC BY 4.0. Person in the video: Junkes-Cunha et al. 2014, CC BY 2.0.*
