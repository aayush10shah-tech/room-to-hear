# Room to Hear: abstract

Spoken information doesn't wait for the listener. For people with auditory processing disorder, aphasia, ADHD, autism or a brain injury, and for people learning English, the next sentence often arrives before the last one has been understood. Media players can slow speech down, but slowed sentences still run together. Room to Hear is a free web app that plays any recording back with a silent pause after each sentence, or one sentence at a time. In step mode it waits until the listener presses Next. It can also export an audio file with the pauses built in.

Whisper tiny.en runs entirely in the browser and makes the transcript and rough sentence timings. A separate energy-based pause detector then moves each sentence end into the nearest real silence, so a cut never falls inside a word. On five fictional test clips with known sentence breaks, two of them held out until after tuning, the full pipeline found all 36 sentence ends, and all 39 of its cuts fell in measured silence. These were synthetic voices, and real recordings are expected to be harder.

The app is built to WCAG 2.2 AA. Every control works from the keyboard, and screen-reader announcements don't talk over the audio. It uses a typeface designed for low vision, offers several text sizes and three themes, and passed 24 of 24 automated accessibility, privacy and offline checks on the live site. Recordings never leave the device.

The idea and code came from Claude Code, an AI coding assistant.
