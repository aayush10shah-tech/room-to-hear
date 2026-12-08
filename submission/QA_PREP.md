# Room to Hear: questions judges might ask, and a manual screen-reader check

## Likely questions

**Isn't this just a speed slider?**
No. Slowing the voice stretches every word, but the sentences still run into each other. Room to Hear keeps the voice natural and adds a gap after each sentence, or waits for you. You can also slow the voice on top of that.

**How do you know where a sentence ends?**
Whisper tiny.en writes the transcript in the browser, with rough timestamps. A separate pause detector finds where the speaker was actually quiet. Each sentence end is moved to the nearest real pause within 1 s, preferring longer pauses, so a cut never lands inside a word.

**How accurate is it?**
It was tested on 5 fictional clips with known breaks. It found 36 of 36 sentence ends, including 14 of 14 on two clips held out until after tuning. All 39 of 39 cuts were in silence. There were 3 extra breaks, where Whisper wrote a full stop at a comma pause. These are synthetic voices with clean gaps, so real recordings will be harder.

**Is there evidence that pauses help?**
Some. Liles & Brookshire (1975) found that adding pauses helped adults with aphasia carry out spoken instructions. Later studies found the benefit varies from person to person. That's why the app lets each listener choose the gap length or step mode, and doesn't impose one setting. It's a listening aid, not a therapy.

**What about privacy?**
The recording never leaves the device. The page's Content-Security-Policy only allows connections to its own origin, and an automated check opens a real file and confirms that no request leaves the site and none sends data.

**Why Whisper tiny.en and not a bigger model?**
It's about 40 MB and runs on ordinary laptops and phones in the browser. The pause detector, not the model, decides exactly where to cut, so a small model's rough timing is enough.

**Does it work in other languages?**
Not yet. Whisper tiny.en is English only. The multilingual Whisper models would work with the same pipeline, and that's the next step for English learners.

**Who made it?**
[Answer in your own words.] Be clear that Claude Code, an AI coding assistant, proposed the idea and wrote the code.

## Manual NVDA check (about 10 minutes; do this before claiming screen-reader testing)

1. Start NVDA. Open https://aayush10shah-tech.github.io/room-to-hear/ in Edge or Chrome.
2. Press Tab once. You should hear "Skip to the player, link".
3. Press H a few times. You should hear the headings "1 Choose a recording", "2 Listen at your pace" and "3 Take it with you".
4. Tab to "Bus changes", then press Enter. Wait. You should hear "Ready: Bus changes." Focus should land on "2 Listen at your pace".
5. Press Insert+Space if NVDA is in browse mode, then press Space. The recording plays and NVDA should stay quiet while it plays.
6. Tab to "Wait until I press Next" and select it with the arrow keys. After the current sentence, you should hear "Sentence … done. Waiting for you. Press Next when you are ready."
7. Tab to Next and press Enter. The next sentence plays.
8. Open "Reading and keys". NVDA should say it's a dialog called "Reading and keys". Turn on "Read each sentence to my screen reader too", then close the dialog with Escape. Each sentence should now be read as it plays.
9. Tab through the sentence list. Each item should be read as "Play from N: <sentence>". The current one should be read as "current".

Write down anything that sounded wrong. Then update the README line "[Edit this line once you have run it.]".
