# Uthak Baithak

How strong are your legs? Sit and stand for 30 seconds in front of a camera. The app counts proper stands on your own device.

**Status:** testing whether the counting is reliable. The app itself is not built yet.

```sh
npm install
npm test            # counting rules
npx vite            # then open /bench.html to record labelled test runs
```

Needs Node 24. Test videos go to `recordings/`, which git ignores. How it works: open `docs/architecture.html`. Licence: MIT. Body tracking: MediaPipe Pose Landmarker (Apache 2.0).
