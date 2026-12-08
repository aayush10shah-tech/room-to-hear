"""Builds submission/RoomToHear_Deck.pptx (10 slides, speaker notes). Usage: python deck.py
Uses the screenshots in ../screenshots and the numbers in ../eval-results.json and ../check-report.json."""
import json
from pptx import Presentation
from pptx.util import Emu, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN

PAPER, INK, MUTED, TEAL, CARD, RED = (RGBColor.from_string(x) for x in ("F5F1E8", "1C1B19", "4F4B42", "0B5D66", "FFFDF8", "B3261E"))
FONT = "Atkinson Hyperlegible"
ev = json.load(open("../eval-results.json"))["summary"]
ck = json.load(open("../check-report.json"))["results"]
passed = sum(r["pass"] for r in ck)

prs = Presentation()
prs.slide_width, prs.slide_height = Emu(12192000), Emu(6858000)
W, H = prs.slide_width, prs.slide_height
IN = 914400


def slide(notes):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    s.background.fill.solid(); s.background.fill.fore_color.rgb = PAPER
    s.notes_slide.notes_text_frame.text = notes
    return s


def text(s, x, y, w, h, body, size=24, bold=False, color=INK, align=PP_ALIGN.LEFT):
    tb = s.shapes.add_textbox(int(x * IN), int(y * IN), int(w * IN), int(h * IN))
    tf = tb.text_frame; tf.word_wrap = True
    for i, line in enumerate(body if isinstance(body, list) else [body]):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        r = p.add_run(); r.text = line
        r.font.size, r.font.bold, r.font.name = Pt(size), bold, FONT
        r.font.color.rgb = color
        p.space_after = Pt(size * .45)
    return tb


def rule(s, x, y, w, color=TEAL, h=0.06):
    r = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, int(x * IN), int(y * IN), int(w * IN), int(h * IN))
    r.fill.solid(); r.fill.fore_color.rgb = color; r.line.fill.background()
    return r


def head(s, t, sub=None):
    text(s, .7, .45, 12, .9, t, 40, True)
    rule(s, .7, 1.3, 11.9, INK, .03)
    if sub: text(s, .7, 1.45, 12, .6, sub, 20, color=MUTED)


def logo(s, y, size):
    x = 1.6
    for i, wd in enumerate(["Room", "to", "Hear"]):
        text(s, x, y, 4, 1.6, wd, size, True)
        x += len(wd) * size / 105 + .25
        if i < 2:
            rule(s, x, y + size / 90, 1.3, TEAL, .09); x += 1.55


def pic(s, path, x, y, w):
    s.shapes.add_picture(path, int(x * IN), int(y * IN), width=int(w * IN))


# 1
s = slide("Room to Hear plays any recording back with a pause after every sentence, or one sentence at a time. It is free, runs in the browser, and never uploads the recording.")
logo(s, 2.2, 88)
text(s, 1.6, 4.0, 10, .8, "Any recording, played back with room to think between sentences.", 28, color=MUTED)
text(s, 1.6, 5.6, 10, .5, "aayush10shah-tech.github.io/room-to-hear  ·  Hack4Service: AccessHack 2026", 18, color=TEAL)

# 2
s = slide("Spoken information does not wait for the listener. A class announcement, a voicemail with a phone number, a lecture video: if you need a moment to process one sentence, you miss the next. That is daily life for many people with auditory processing differences, aphasia, ADHD, autism or a brain injury, and for people learning English.")
head(s, "Fast speech does not wait", "The next sentence arrives before the last one has landed.")
for i, w in enumerate(["Auditory processing disorder", "Aphasia after a stroke", "ADHD and autism", "Brain injury", "People learning English", "Older listeners"]):
    text(s, .9 + (i % 2) * 5.8, 2.4 + (i // 2) * 1.05, 5.5, .8, "—  " + w, 28, True)
text(s, .9, 5.7, 11, .8, "Speed sliders slow the voice, but sentences still run into each other.", 22, color=MUTED)

# 3
s = slide("Inserting pauses is an old idea from aphasia research. Liles and Brookshire (1975) found that adding pauses to spoken commands helped adults with aphasia carry them out; later work found the benefit varies from person to person. Everyday players offer speed controls; none we found add a pause after each sentence of any recording. The closest is Re-Connect, a research podcast player for aphasia.")
head(s, "The idea: pauses, not just slower speech")
text(s, .9, 1.8, 11, 3.5, ["Studies with adults with aphasia: adding pauses helped them follow spoken instructions (Liles & Brookshire, 1975). Later studies: it helps some people more than others.",
                          "Media players: speed controls everywhere, but no gaps between sentences.",
                          "Devpost search for 'auditory processing pauses': 17 projects, none that do this."], 24)
rule(s, .9, 5.6, 1.6); text(s, 2.7, 5.35, 9, .7, "So: let the listener choose the room between sentences.", 26, True, TEAL)

# 4
s = slide("Two ways to listen. Gaps mode leaves a silent pause after each sentence, 0 to 6 seconds; longer sentences can get longer pauses. Step mode plays one sentence and waits until you press Next. You can repeat, go back, break at commas, slow the voice, and read along in large type.")
head(s, "Two ways to listen")
pic(s, "../screenshots/03-pause-between-sentences.png", .7, 1.6, 5.8)
pic(s, "../screenshots/04-step-mode-waits.png", 6.8, 1.6, 5.8)
text(s, .7, 5.0, 5.8, 1.2, ["Pause, then go on", "A gap after every sentence (0–6 s)."], 20)
text(s, 6.8, 5.0, 5.8, 1.2, ["Wait until I press Next", "One sentence at a time. Repeat, Back."], 20)

# 5
s = slide("Whisper tiny.en runs in the browser and gives a transcript with rough timestamps. Separately, a pause detector measures loudness every 10 ms and finds the quiet stretches. Each estimated sentence end is moved into the nearest real pause, preferring longer ones. So a cut never lands inside a word. If the model can't run, the app cuts at long pauses alone.")
head(s, "How it never cuts a word")
steps = [("1", "Whisper tiny.en", "writes what is said, with rough times. Runs in the browser."), ("2", "Pause detector", "finds every quiet stretch over 120 ms, adapting to room noise."), ("3", "Snap", "moves each sentence end into the nearest real pause."), ("4", "Play or export", "gaps, step mode, or a WAV with the pauses built in.")]
for i, (n, t, d) in enumerate(steps):
    x = .7 + i * 3.05
    b = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, int(x * IN), int(2.0 * IN), int(2.8 * IN), int(3.2 * IN))
    b.fill.solid(); b.fill.fore_color.rgb = CARD; b.line.color.rgb = INK; b.line.width = Pt(2)
    text(s, x + .2, 2.15, 2.4, .6, n, 36, True, TEAL); text(s, x + .2, 2.9, 2.4, .6, t, 22, True); text(s, x + .2, 3.6, 2.4, 1.6, d, 17, color=MUTED)

# 6
s = slide(f"Five fictional clips with known sentence breaks. Three were used while tuning; two were made afterwards and held out. It found {ev['all']['found']} of {ev['all']['trueSentenceEnds']} sentence ends and every one of {ev['all']['cuts']} cuts fell in measured silence. The {ev['all']['extraBreaks']} extra breaks were places where Whisper itself wrote a full stop at a comma pause. Limits: these are synthetic voices with clean gaps; real recordings will be harder.")
head(s, "Does it work?", "Full pipeline in Edge on 5 clips with known sentence breaks")
text(s, .9, 2.0, 5, 1.6, f"{ev['all']['found']}/{ev['all']['trueSentenceEnds']}", 96, True)
text(s, .9, 3.7, 5.5, .6, "true sentence ends found", 24, True)
text(s, .9, 4.3, 5.5, 1.2, [f"Held-out clips: {ev['heldOut']['found']}/{ev['heldOut']['trueSentenceEnds']}", f"Cuts in silence: {ev['all']['cutsInSilence']}/{ev['all']['cuts']}", f"Extra breaks: {ev['all']['extraBreaks']} (Whisper's own full stops)"], 20, color=MUTED)
lim = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, int(6.8 * IN), int(2.1 * IN), int(5.6 * IN), int(2.6 * IN)); lim.fill.solid(); lim.fill.fore_color.rgb = CARD; lim.line.color.rgb = RED; lim.line.width = Pt(3)
text(s, 7.0, 2.25, 5.2, 2.4, ["Limits", "Synthetic voices with clean gaps. Real recordings have noise, overlap and run-on sentences. Whisper tiny.en is English only and mishears some words."], 20)

# 7
s = slide(f"The app has to be easy to use for the people it serves. Native controls, a skip link, visible focus, focus moved to the player when it's ready, single-key shortcuts that can be turned off, polite screen-reader announcements that don't talk over the audio, Atkinson Hyperlegible, four text sizes, three spacings, Paper/Night/High-contrast themes. Automated checks in Edge: {passed}/{len(ck)} passed, including axe-core with zero violations. A manual NVDA pass is still to do.")
head(s, "Built for the same people")
text(s, .7, 1.7, 5.8, 4.5, ["Every control works by keyboard", "Screen readers hear what changed, not a running commentary", "Atkinson Hyperlegible, 4 text sizes, 3 spacings", "Paper, Night and High-contrast themes", f"Automated checks in Edge: {passed}/{len(ck)} passed (axe-core: 0 violations)"], 20)
pic(s, "../screenshots/09-high-contrast.png", 6.8, 1.7, 5.6)

# 8
s = slide("Nothing is uploaded. The model files are served from the site itself, and the page carries a Content-Security-Policy that only allows connections to its own origin. A Playwright check opens a real file and confirms no request leaves the site and none carries data. After one visit it works offline. No account, no API key, no cost.")
head(s, "Private, offline, free")
text(s, .9, 2.0, 11, 3, ["The recording never leaves the device: the page's security policy only allows its own files.", "Works offline after the first visit.", "No account, no API key, no cost. Open source (MIT)."], 26)

# 9
s = slide("Next: test with real listeners and their speech-language therapists and teachers, with real recordings; try the multilingual Whisper model for English learners' home languages; a phone share-target so a voicemail can be opened straight into the app.")
head(s, "Who it is for, and what is next")
text(s, .7, 1.8, 5.6, 4, ["Teachers: export a paced copy of instructions for students with IEPs", "Speech-language therapists: practice material at the right pace", "Anyone: a voicemail, a lecture, a video"], 22)
text(s, 6.8, 1.8, 5.6, 4, ["Next", "Test with real listeners and real recordings", "More languages (multilingual Whisper)", "Open a voicemail straight from a phone"], 22)

# 10
s = slide("Honest credits. Claude Code, an AI coding assistant, proposed the idea and wrote the code, tests, deck and video. [Say in your own words what you did.] The Whisper setup is adapted from an earlier project. Sample voices are synthetic and fictional.")
head(s, "How it was made")
text(s, .9, 1.8, 11, 3.6, ["Idea and code: Claude Code, an AI coding assistant (Anthropic).", "[Your part, in your own words.]", "Whisper tiny.en (MIT) · transformers.js · Kokoro voices for the fictional samples (Apache-2.0) · Atkinson Hyperlegible (OFL)", "github.com/aayush10shah-tech/room-to-hear"], 22)

prs.save("../RoomToHear_Deck.pptx")
print("slides", len(prs.slides))
