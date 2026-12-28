# Video: 2:36, limit 3:00

The picture is finished: `recordings/film/haan-beta.mp4`. It only needs your voice.

## Record your voice

1. Use your phone's voice recorder in a quiet room, phone about 20 cm away. No music.
2. Make **one recording per number below**. Read it the way you would tell a friend. Your own words are fine, Hindi words too.
3. **Number 2 must keep the words "AWS Amplify Your Ideas competition".** The rules require it to be spoken.
4. Put the files in `recordings/film/voice/` as `1.m4a` to `10.m4a`, then `node scripts/film/cut.mjs`. If you talk longer than a scene, the scene waits for you. It warns if the video gets near 3 minutes.

### 1. (7 seconds, starts 0:00)

“Papa, did you do your exercises?” “Haan beta, kar li.” Yes dear, done. But was it?

### 2. (15 seconds, starts 0:07)

This is Haan Beta, my entry for the AWS Amplify Your Ideas competition. After a fall or a bad knee, the physiotherapist gives exercises. At home, nobody knows which ones were really done.

### 3. (34 seconds, starts 0:22)

There is no list of exercises to choose from. You stand in front of the phone and show the movement, three times. It works out which part of the body moves, and how far. Nobody told it that this is standing up from a chair. Then it checks itself: can I count the three I just saw? If it can’t, it asks you to show it again.

### 4. (6 seconds, starts 0:56)

Papa gets a private link. No app, no account. One big button.

### 5. (25 seconds, starts 1:02)

It counts out loud, in Hindi or English. When it can’t see you well, it says so, and it does not guess. The video never leaves the phone. The family gets the count, and a moving figure. And if something hurts, there is always a button to stop.

### 6. (15 seconds, starts 1:27)

This is what the counter sees. It learned from one person, and now it is counting somebody else, with a different body and a different speed. Each red dot is one counted.

### 7. (14 seconds, starts 1:42)

And this is what I see. Today’s answer first, then the month. A tick is a full day, half a circle is half. A red dot means it hurt, so I call.

### 8. (19 seconds, starts 1:56)

I tested it on published recordings of other people. For healthy people, 90 percent of sets were within one of the true count. For rehabilitation patients, 83 percent. Small side steps are its weak spot. And no parent or physiotherapist has tested it yet, so I won’t pretend they have.

### 9. (14 seconds, starts 2:15)

It runs on AWS Amplify: the site, the API and the Postgres database, deployed with one command, on the free plan. The two links are separate, so Papa’s link can never read the history.

### 10. (7 seconds, starts 2:29)

Haan Beta. The next time they say “kar li”, you both know.

## Upload

- YouTube, **Public**, not made for kids. Also upload `recordings/film/haan-beta.srt` as English subtitles.
- Title: `Haan Beta: show an exercise three times, and Papa's phone counts it`
- Description, exactly this order (the tag must come first):

```
#AWSAmplifyCompetition
Made for the AWS Amplify Your Ideas competition.

"Papa, did you do your exercises?" "Haan beta, kar li."
Show any exercise to the camera three times. Your parent's phone counts it aloud, and you both know what was really done.

Try it: https://haan-beta.amplify.app
Code: https://github.com/BinaryBhakti/haan-beta

Person on camera: Junkes-Cunha M, Cardozo G, Boos C, de Azevedo F (2014), BioMedical Engineering OnLine, doi 10.1186/1475-925X-13-98, CC BY 2.0 (https://creativecommons.org/licenses/by/2.0/), cropped and enlarged.
Movement recordings: Clemente et al. 2023, https://zenodo.org/records/10408307, CC BY 4.0.
Accuracy test also uses IntelliRehabDS, https://zenodo.org/records/4610859, CC BY 4.0.
```

## Record the screens again (after a design change)

`node scripts/film/record.mjs <site address>`, then `node scripts/film/cut.mjs`. The recording makes a test plan and deletes it. The chair-test card is hidden in one shot, because it names a hospital and the rules allow no third-party names.
