# Room to Hear: submission kit for Hack4Service: AccessHack

This file has everything for the Devpost form. Copy each block into the field it's labelled for. Lines in **[square brackets]** are for you to rewrite in your own words before you submit. Don't submit them as they are.

---

## 1. Quick facts

| Field | Value |
|---|---|
| Hackathon | [Hack4Service: AccessHack](https://hack4service-neurohack.devpost.com/) |
| **Deadline** | **Fri Dec 18, 2026, 2:00 pm PST** (5:00 pm EST). Checked Dec 8. Look again on the page before you submit. |
| Who can enter | Ages 13+, students only. Solo entries are allowed. |
| Project name | Room to Hear |
| Tagline | Any recording, with room to think between sentences. |
| Live project (required) | https://aayush10shah-tech.github.io/room-to-hear/ |
| Source code (required) | https://github.com/aayush10shah-tech/room-to-hear (public, MIT) |
| Screenshots (required, at least 3) | `submission/screenshots/`, 10 PNGs. Upload them in the order listed in section 5. |
| Demo video (optional, 1–5 min) | `submission/RoomToHear_Demo.mp4` (2:21, 1080p, narrated, with captions burned in). Upload it to YouTube as **Unlisted** with embedding allowed, then paste the link: ________ |
| Slide deck (not required; useful if judges ask) | `submission/RoomToHear_Deck.pptx` (10 slides with speaker notes) |
| Team | Aayush Shah (solo) |
| Made | Dec 8, 2026, inside the hackathon window (Dec 7–18). |

### What the rules say (read Dec 8)

- AI tools, coding assistants and AI-generated content are allowed (Rules tab). The rules don't require a disclosure, but section 4 discloses anyway.
- Entries must be "original projects developed or meaningfully adapted by the participants". The in-browser Whisper setup was adapted from an earlier project of yours (Tell Me Again), and section 4 says so.
- Judging has four criteria: Impact & Relevance, Creativity & Originality, Execution & Functionality, and Accessibility & Inclusive Design. The Rules tab also mentions "relevance to neurodiversity", so the description names neurodivergent listeners.
- Prizes: $20 / $10 / $5 cash.

---

## 2. Elevator pitch (Devpost's short field, 200 characters max)

> Plays any recording back with a pause after every sentence, or one sentence at a time. For listeners who need a moment: APD, aphasia, ADHD, autism, English learners. On-device; nothing uploaded.

(194 characters)

---

## 3. Project description ("About the project", paste as Markdown)

```markdown
## The problem
Spoken information doesn't wait for you. A class announcement, a voicemail with a phone number, a lecture video: if you need a moment to take in one sentence, you miss the next one. That happens every day to people with **auditory processing disorder, aphasia, ADHD, autism or a brain injury**, and to **people still learning English**. Speed sliders help a little: they slow the voice, but the sentences still run straight into each other.

Research on aphasia points at a different fix. Adding **pauses** helped adults with aphasia carry out spoken instructions (Liles & Brookshire, 1975), though later studies found the benefit varies from person to person. Everyday media players don't offer it.

## What it does
**Room to Hear** takes any recording (an MP3, a WAV, a voicemail, a lecture video) and finds where each sentence ends. Then you choose how to listen:

- **Pause, then go on:** a silent gap after every sentence, from 0 to 6 seconds. Longer sentences can get longer gaps.
- **Wait until I press Next:** it plays one sentence, then waits for you. You can also repeat it or go back.
- **Break at commas** for shorter pieces, or **slow the voice** while keeping its pitch.
- **Read along:** the current sentence is shown in large type.
- **Take it with you:** download a WAV with the pauses built in. A teacher can send a paced copy to a student, and it plays in any app.

## How it works
1. **Whisper tiny.en** runs in the browser (transformers.js, in a Web Worker). It writes down what is said, with rough timestamps.
2. A **pause detector** measures loudness every 10 ms and finds each quiet stretch of at least 120 ms. It adapts to the room's noise level.
3. Each sentence end is **moved to the nearest real pause**, preferring longer pauses. Digits are weighted by how long they take to say, because "8447" is short to write but long to say. **A cut always lands in silence, never inside a word.**
4. If the model can't run, the app falls back to cutting at the longer pauses.

## Does it work?
I tested the full pipeline in Microsoft Edge on 5 fictional clips with known sentence breaks:
- **36 of 36** true sentence ends found, including **14 of 14** on two clips held out until after tuning
- **39 of 39** cuts landed in measured silence
- 3 extra breaks, all where Whisper itself wrote a full stop at a comma pause

**Limits:** these are synthetic voices with clean gaps. Real recordings, with noise, overlapping talk and run-on sentences, will be harder. Whisper tiny.en is English-only and mishears some words. The method and raw results are in the README and `submission/eval-results.json`.

## Accessibility of the app itself
The app is for people who find listening hard, so the app itself has to be easy to use:
- Every control is a native element and **works from the keyboard**. There's a skip link and visible focus. Optional single-key shortcuts (Space, N, R, B) **can be turned off**.
- **Screen readers** hear what changed ("Waiting for you. Press Next when you are ready."). The sentence text is only read aloud if you turn that on, so the screen reader doesn't talk over the recording.
- The font is **Atkinson Hyperlegible**, with 4 text sizes and 3 line spacings. There are **Paper, Night and High-contrast** themes, and it supports reduced motion and forced colours.
- **Automated checks** run in Edge on the live site: **24 of 24 passed**. They include axe-core (0 violations in all 3 themes), reflow at 320 px, 24 px targets, a full keyboard-only run, no data sent anywhere, and offline use.

## Privacy
Your recording **never leaves your device**. The model is served from the site itself, and the page's Content-Security-Policy only allows connections back to its own origin. It works offline after the first visit. There's no account, no API key and no cost.

## Who it's for, and what's next
Students, people with APD or aphasia, English learners, and teachers and speech-language therapists who prepare listening material. Next steps: test with real listeners and real recordings, add the multilingual Whisper model, and let people open a voicemail straight from their phone.

## How it was made
The idea and the code came from **Claude Code**, an AI coding assistant (Anthropic). That covers the research on prior work, the app, the tests, the deck and the video. The in-browser Whisper setup is adapted from my earlier project, Tell Me Again; everything else is new. All sample recordings are fictional and synthetic (Kokoro text-to-speech).
[Add a sentence or two in your own words about what you did: what you tested, decided, chose or changed.]
```

> Note: the description uses "I tested…" in one place, because the tests ran on your behalf for your entry. If you'd rather not claim that, change it to "The full pipeline was tested…".

---

## 4. AI and reuse disclosure (paste into any "AI tools used" or "notes for judges" field, or at the end of the description)

> **AI use:** Claude Code (an AI coding assistant by Anthropic) proposed this project idea and wrote the code, tests, README, slide deck and demo video. **Reused work:** the in-browser Whisper setup (model worker, a fix for Whisper dropping the end of a recording, the security policy and the offline service worker) is adapted from my earlier project Tell Me Again, which Claude Code also wrote. **Models and assets:** Whisper tiny.en (MIT) through transformers.js; Kokoro TTS (Apache-2.0) for the fictional sample clips and the narration; Atkinson Hyperlegible (SIL OFL). The music and sound effects in the video are synthesized from code. No real person's voice or data is used.

---

## 5. Screenshots (upload in this order; captions are optional)

| File | Caption |
|---|---|
| `01-home.png` | Open any recording, or try a made-up example. Nothing is uploaded. |
| `03-pause-between-sentences.png` | Gaps mode: a pause after every sentence. The tape shows the room between sentences. |
| `04-step-mode-waits.png` | Step mode: one sentence at a time. It waits until you press Next. |
| `02-player-ready.png` | The player: Back, Repeat, Play, Next, and keyboard shortcuts. |
| `05-settings-and-sentence-list.png` | Choose the pause length, break at sentences or commas, and slow the voice. |
| `06-break-at-commas.png` | Break at commas for shorter pieces. |
| `07-reading-and-keys.png` | Reading options: text size, line spacing, colours, shortcuts and screen-reader settings. |
| `08-night-large-text.png` | Night theme with large text. |
| `09-high-contrast.png` | High-contrast theme. |
| `10-phone.png` | Works on a phone. |

---

## 6. "Built with" tags

`typescript` `react` `vite` `web-audio-api` `transformers.js` `onnx-runtime-web` `whisper` `webassembly` `web-workers` `service-worker` `github-pages` `vitest` `playwright` `axe-core` `wcag` `accessibility`

---

## 7. "Try it out" links

- https://aayush10shah-tech.github.io/room-to-hear/
- https://github.com/aayush10shah-tech/room-to-hear

---

## 8. Before you press Submit

1. Register on the hackathon page (Join hackathon) if you haven't yet.
2. Open the live site in your own browser and try one sample. The first load downloads about 40 MB once.
3. Run the NVDA check in `QA_PREP.md` (about 10 min). Then change the README line "[Edit this line once you have run it.]" to say what you found. If you skip it, leave screen-reader testing out of your claims. The automated checks don't cover it.
4. Rewrite every **[bracketed]** line in sections 3 and 4, in the README, and on slide 10 of the deck.
5. Upload the video to YouTube (Unlisted, embedding allowed) and paste the link into Devpost.
6. Upload the screenshots in the order in section 5, paste sections 2, 3 and 6, then submit before **Dec 18, 2:00 pm PST**.
