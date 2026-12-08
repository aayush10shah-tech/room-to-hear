# Room to Hear: video script

`RoomToHear_Demo.mp4`: 2:21, 1920x1080, 30 fps. The narration is Kokoro TTS (voice af_heart). Captions are burned in. The music and sound effects are synthesized from code. The two app-audio clips are the app's own sample file and the app's own "Download with pauses" export of it.

Rebuild it from `submission/build`: `node footage.mjs` → `python tts.py <kokoro dir>` → `node render.mjs` (FFMPEG=…) → `python audio.py <ffmpeg>` → mux with ffmpeg (see README in that folder).

| Time | Scene | Narration / sound |
|---|---|---|
| 0:00.0 | fast | *[The bus announcement at full speed, 17.6 s]* Did you catch all three bus changes? For a lot of people, the next sentence arrives before the last one has landed. |
| 0:25.8 | who | That includes people with auditory processing disorder, aphasia, ADHD or autism, people recovering from a brain injury, and anyone still learning English. |
| 0:36.9 | fix | Slowing the voice down helps a little. But the sentences still run into each other. What helps more is room: a pause after every sentence. |
| 0:45.8 | title | This is Room to Hear. |
| 0:48.3 | open | Open any recording, like a lecture, a voicemail or a video, or try an example. A small speech model, running right in your browser, finds where each sentence ends. Here is that announcement again, with room. |
| 1:01.0 | paced | *[The same announcement, played by the app with pauses (the real app audio and footage), 17.3 s]* |
| 1:19.3 | step | Or tell it to wait. It plays one sentence, then stops until you press Next. Repeat and Back are one key away. |
| 1:26.8 | how | Here is the trick. Whisper says roughly where a sentence ends. Then the app measures where the speaker actually went quiet, and moves every cut into that silence. So no word gets clipped. |
| 1:38.7 | proof | On five test clips with known sentence breaks, two of them held back until the very end, it found all thirty-six. Every cut landed in silence. These are synthetic voices, so real recordings will be harder. |
| 1:52.4 | access | The app itself is made for the same people. Everything works from the keyboard. Screen readers hear what changed, without talking over the recording. And there is large text, wide spacing and high contrast. |
| 2:05.5 | export | Teachers can download a copy with the pauses built in, and send it to any student. |
| 2:10.9 | privacy | It is free, it works offline, and your recording never leaves your device. |
| 2:16.0 | close | Room to Hear. Because understanding takes a moment. |
