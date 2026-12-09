# Room to Hear

**Any recording, played back with room to think between sentences.**

Live: https://aayush10shah-tech.github.io/room-to-hear/

Fast speech doesn't wait for you. People with auditory processing differences, aphasia, ADHD, autism or a brain injury, and people still learning English, often get the next sentence before the last one has sunk in. A speed slider helps a little: it slows the voice, but the sentences still run straight into each other.

Room to Hear takes any recording, such as a lecture, a voicemail, a class announcement or a video, and finds where each sentence ends. Then it plays the recording back in one of two ways:

- **Pause, then go on.** It inserts a silent gap after every sentence (0–6 s). Longer sentences can get longer gaps.
- **Wait until I press Next.** It plays one sentence, then stops until you're ready. You can also repeat a sentence or go back one.

It can also break at commas for shorter pieces, slow the voice while keeping its pitch, show each sentence in large type as it plays, and **export a WAV with the pauses built in**, so a teacher can send a paced version to a student and it will play in any app.

Everything runs in the browser. The recording is never uploaded, and the page's security policy stops it from being sent anywhere.

## How it finds sentence ends without cutting words

1. **Whisper tiny.en** (through transformers.js, in a Web Worker) writes down what is said, with timestamps for each segment.
2. A **pause detector** measures the loudness of every 10 ms frame and finds each quiet stretch of at least 120 ms. Its threshold sits between the room's noise floor and the speech level, so it adapts to quiet and noisy recordings.
3. The transcript is split into sentences, or phrases if you choose. Each sentence end gets an estimated time, worked out from how much of the segment's text comes before it. Digits are counted by their spoken length, because "8447" is short to write but long to say.
4. Each estimated sentence end is **moved to the nearest real pause** within 1 s, with longer pauses preferred, because sentence gaps are usually longer than comma pauses. If no pause is near, the sentence stays joined to the next one. That means a cut always falls in measured silence, never inside a word.
5. If the model can't run, or you press "Start now without words", the app cuts at the longer pauses alone.

## Does it work? Boundary test

Five fictional clips were made with Kokoro text-to-speech. Each sentence was spoken separately and joined with a natural 0.22–0.45 s gap, with room tone added, so the true sentence ends are known exactly. The real app runs the full pipeline in Edge on its `#eval` page, which decodes the MP3, runs Whisper, finds the pauses and aligns them.

| Clips | True sentence ends | Found | Extra breaks | Cuts inside measured silence |
|---|---|---|---|---|
| 3 tuning clips (the in-app samples) | 22 | **22** | 3 | 25 / 25 |
| 2 held-out clips (made after tuning, never used to change a setting) | 14 | **14** | 0 | 14 / 14 |

- **Extra breaks** are cuts that are not at a true sentence end. All 3 came from the bus announcement, at comma pauses where Whisper itself wrote a full stop. One example: "Please listen carefully. Because there are…". Each one still falls in a real pause.
- Two settings were changed after looking at the tuning clips: digits are counted by their spoken length, and longer pauses are preferred. Before those changes the voicemail lost one of its 8 sentence ends to a pause in the middle of a phone number.
- **Limits:** all five clips are synthetic speech with clean gaps. Real recordings have background noise, overlapping talk, "um"s and run-on sentences, so expect lower numbers. Whisper tiny.en is English only and makes transcription mistakes, such as "Ride at least two sentences" for "Write…" and "Ms. Ortega" as "MS, or digga".

To reproduce: `npm run build && npx vite preview`, then `node submission/build/eval.mjs http://localhost:4173/`. The results are in `submission/eval-results.json`.

## Accessibility (WCAG 2.2 AA)

The app is for people who find listening hard, so it has to be easy to use with any input:

- **Keyboard:** every control is a native button, radio, checkbox, slider or select. There is a skip link and visible focus. When a recording is ready, focus moves to the player. Optional single-key shortcuts (Space, N, R, B) only work when focus isn't on a control, and they can be turned off (2.1.4).
- **Screen readers:** status changes are announced politely ("Waiting for you. Press Next when you are ready."). Sentence text is only announced if you ask for it, so the screen reader doesn't talk over the recording. The waveform picture is hidden from assistive technology, and the numbered sentence list does the same job.
- **Seeing and reading:** the text is set in Atkinson Hyperlegible, a typeface designed for low vision. There are four text sizes, three line spacings, and Paper, Night and High-contrast themes. Forced-colours mode is supported. No text pair is below AA, and the default theme's text is at least 7:1.
- **Motion and timing:** reduced motion is respected, and nothing on the page has a time limit.

**Automated checks** (`submission/build/check.mjs`, run in Microsoft Edge):

- axe-core found 0 violations on the home page, in the settings dialog, and on the player in all 3 themes.
- No sideways scrolling at 320 px wide, or at the largest text size with the widest line spacing.
- Every target is at least 24 px.
- A keyboard-only run goes from the first Tab through picking a sample, playing, Next and Back, choosing Step mode and downloading the WAV. The settings dialog opens, Escape closes it, and focus returns to the button.
- Opening a local file sends **no request off the site and no request with a body**.
- The app works **offline** after the first visit.

A manual screen-reader pass with NVDA is listed in `submission/QA_PREP.md`. It has not been run yet, so screen-reader behaviour is designed and checked automatically but not yet confirmed by hand.

## Run it

```
npm install
npm run models     # downloads Whisper tiny.en (about 40 MB) into public/models
npm run dev
npm test           # unit tests: sentence splitting, pause finding, alignment, gaps, WAV export
```

The sample clips are rebuilt with `python scripts/make-samples.py <kokoro dir> <ffmpeg>`, which needs `kokoro-onnx`.

## Made with

TypeScript, React, Vite, the Web Audio API, transformers.js 3 (ONNX Runtime Web), Whisper tiny.en (MIT), the Kokoro TTS model for the fictional sample clips (Apache-2.0), Atkinson Hyperlegible (SIL OFL), Vitest, Playwright and axe-core. Hosted on GitHub Pages.

## How it was made, honestly

The idea for Room to Hear and its code came from **Claude Code**, an AI coding assistant made by Anthropic, working for Aayush Shah, a student. That covers the research on prior work, the design, the app, the tests, the deck and the video. The in-browser Whisper setup is adapted from an earlier project of Aayush's that was also written by Claude Code. That setup covers the model worker, the fix for Whisper dropping the end of a recording (`src/ai/tail.ts`), the security policy and the offline service worker. Everything else was written new for this project. All sample recordings are fictional and synthetic. No real person's voice or data is used.

In Aayush's words: this project was made by Aayush Shah with the assistance of Claude Code. Claude was used to write code and test features.

Room to Hear is a listening aid, not a medical device or a therapy.

## License

MIT
