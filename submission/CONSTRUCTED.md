Title: Room to Hear
Tagline: Plays any recorded lesson back with a pause after every sentence, or one sentence at a time, so English learners and students with APD get time to process what they heard.
Built with: typescript, react, vite, web-audio-api, transformers.js, whisper, vitest, github-pages
Links: https://aayush10shah-tech.github.io/room-to-hear/ , https://github.com/aayush10shah-tech/room-to-hear
Video: https://youtu.be/Oy3_KJTcVpQ
---
**Suggested tracks:** App/Software Development · Machine Learning/AI Workflow · Support and Empower

## The educational problem

A lot of school arrives as continuous speech: lectures, recorded lessons, video explanations, announcements and listening tests. Understanding speech is a race. The listener has to split the sound into words, hold them in working memory and build meaning before the next sentence lands.

Many students lose that race even though their ears work fine. That includes English learners listening in a second language, and students with auditory processing disorder (APD), ADHD or a brain injury. They hear every word, but the next sentence arrives before they have processed the last one. The standard fixes don't solve this. Slowing playback distorts the voice, and the sentences still run straight into each other. Captions shift the load to reading speed. Pausing by hand means hunting for the end of each sentence. What these students need is **time between units of meaning**.

## Inspiration

Good teachers do this naturally when they talk to a student who is struggling: they say one sentence, stop, check, and go on. Recordings never stop.

## The solution

Room to Hear takes any recording and plays it back one sentence at a time:

- **Pause mode** waits a set time after each sentence (adjustable), then continues.
- **Step mode** plays one sentence and waits until you press Next. You can repeat a sentence or go back one.
- An optional **reading view** shows the current sentence. You can also export a WAV with the pauses built in, to share with a class.
- Large-text, night and high-contrast themes, and full keyboard control.

It does not change the speaker's voice or speed. It gives back control of pacing, which is the thing the struggling listener lost.

## How I made it

- **Whisper tiny.en** runs in the browser through transformers.js in a Web Worker and transcribes the audio with timestamps. **Nothing is uploaded.** The model runs on the device, so a school can use it with student or classroom audio without a privacy review of a cloud service.
- Whisper's sentence ends are rough, so an energy-based pause detector (Web Audio) snaps every cut into a real silent gap. Sentences are never cut mid-word.
- If the model can't run, the app falls back to pause detection alone.
- React, TypeScript and Vite on GitHub Pages, with a Content-Security-Policy.

## Evaluation

I built a test set where the right answer is known exactly. Five fictional clips (25 to 35 seconds each) were made with Kokoro text-to-speech, each sentence spoken separately and joined with natural gaps. I tuned on three clips and kept two **held out**.

- **Sentence ends found: 36 of 36.** That is 22/22 on the tuning clips and **14/14 on the held-out clips**.
- **Cuts landing in silence: 39 of 39.** No sentence was cut mid-word.
- **Extra breaks: 3,** all on one clip, at comma pauses where Whisper wrote a full stop. These are reported in the README as failure cases.
- **Speed:** transcription took 3.1 to 9.6 seconds per clip in Microsoft Edge.
- **Automated live-site checks: 24 of 24 passed.** These cover axe accessibility scans in all three themes (0 violations), reflow at 320 px, keyboard-only use, that no request leaves the site or sends data, and offline use after the first visit.
- **14 unit tests pass.**

What I have **not** measured: the clips are synthetic, clean speech. Real classroom recordings with noise and "um"s will score lower. A manual NVDA screen-reader pass has not been run yet. Room to Hear has **not been tested with English learners or students with APD**, and it is a listening aid, not a medical device or a therapy.

**Planned learning evaluation.** With an ESL teacher, students hear two comparable recorded passages: one played normally and one through Room to Hear (the order is counterbalanced). Afterwards they answer comprehension questions and rate the listening effort. Success means higher comprehension and lower effort with pauses. Separately, I would build a second evaluation set from real, noisy classroom-style recordings to measure accuracy outside the lab.

## Challenges

- **Accurate cuts.** Whisper's timestamps alone often landed mid-word. Snapping to measured silence fixed it.
- **Honest testing.** I needed audio where the true sentence ends are known, which is why the test clips were assembled sentence by sentence.
- **No server at all.** Running the model on the device keeps classroom audio private, but it meant designing a fallback (pause detection only) for devices where the model can't run.

## Future plans

- Real-recording evaluation and the ESL comprehension study above.
- A teacher mode that prepares a lesson recording once and shares a link, with pauses, to the whole class.
- Multilingual Whisper models for listening practice in languages other than English.

## Links

- Live: https://aayush10shah-tech.github.io/room-to-hear/
- Code: https://github.com/aayush10shah-tech/room-to-hear
- Video: https://youtu.be/Oy3_KJTcVpQ

**Also entered in Hack4Service: AccessHack (Devpost, December 2026).** ConstructEd welcomes projects made before the submission period. Room to Hear was built on Dec 8, 2026.

## AI statement

This project was made by Aayush Shah with the assistance of Claude Code. Claude was used to propose the idea, write the code and test features, and draft the write-up, slides and demo video. The app itself runs Whisper tiny.en (OpenAI, MIT licence) in the browser through transformers.js. The sample clips and the video narration use Kokoro text-to-speech.
