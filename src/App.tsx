import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { decode, onModel, startModel, transcribe, type Decoded, type ModelState } from './ai/client';
import { align, fallbackSegments, type Chunk, type Segment } from './audio/align';
import { findPauses, type Pause } from './audio/pauses';
import { Player, type Mode, type PlayerState } from './audio/player';
import { gapFor, timeline } from './audio/schedule';
import type { Level } from './audio/text';
import { bake, encodeWav } from './audio/wav';
import { Tape, envelope } from './Tape';
import SAMPLES from './samples.json';

type Settings = { size: number; spacing: number; theme: 'paper' | 'night' | 'contrast'; keys: boolean; speak: boolean };
const DEFAULTS: Settings = { size: 1, spacing: 1.6, theme: 'paper', keys: true, speak: false };
const KEY = 'room-to-hear-settings';
const load = (): Settings => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return DEFAULTS; } };
const MAX_WORDS_SEC = 15 * 60; // longer files skip the transcript and use pauses only

type Rec = { name: string; url: string; video: boolean; dec: Decoded; pauses: Pause[]; env: Float32Array; chunks: Chunk[] | null; note?: string };

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const base = (n: string) => n.replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-').slice(0, 40) || 'recording';

export default function App() {
  const [settings, setSettings] = useState<Settings>(load);
  const [model, setModel] = useState<ModelState>({ progress: 0, ready: false });
  const [rec, setRec] = useState<Rec | null>(null);
  const [busy, setBusy] = useState<string>('');
  const [error, setError] = useState('');
  const [mode, setMode] = useState<Mode>('gaps');
  const [seconds, setSeconds] = useState(2);
  const [adaptive, setAdaptive] = useState(true);
  const [level, setLevel] = useState<Level>('sentence');
  const [rate, setRate] = useState(1);
  const [ps, setPs] = useState<PlayerState>({ index: 0, phase: 'idle', gapLeft: 0, gapTotal: 0 });
  const [announce, setAnnounce] = useState('');
  const [drag, setDrag] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<Player | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listenRef = useRef<HTMLHeadingElement>(null);
  const skipRef = useRef<() => void>(() => undefined);
  const gap = useMemo(() => ({ seconds, adaptive }), [seconds, adaptive]);

  useEffect(() => onModel(setModel), []);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode: settings last for this visit only */ }
    const r = document.documentElement;
    r.dataset.theme = settings.theme;
    r.style.setProperty('--scale', String(settings.size));
    r.style.setProperty('--leading', String(settings.spacing));
  }, [settings]);

  const segs: Segment[] = useMemo(() => {
    if (!rec) return [];
    return rec.chunks ? align(rec.chunks, rec.pauses, rec.dec.duration, level) : fallbackSegments(rec.pauses, rec.dec.duration);
  }, [rec, level]);

  // One player per media element; it is rebuilt when the recording switches between audio and video.
  useEffect(() => {
    const el = rec?.video ? videoRef.current : audioRef.current;
    if (!el || !rec) return;
    const p = new Player(el, setPs);
    playerRef.current = p;
    return () => p.stop();
  }, [rec]);
  useEffect(() => { playerRef.current?.load(segs); }, [segs]);
  useEffect(() => { if (playerRef.current) playerRef.current.mode = mode; }, [mode, rec]);
  useEffect(() => { if (playerRef.current) playerRef.current.gap = gap; }, [gap, rec]);
  useEffect(() => { playerRef.current?.setRate(rate); }, [rate, rec]);

  // Screen-reader announcements: state changes always; sentence text only when the listener asks for it.
  useEffect(() => {
    if (!segs.length) return;
    if (ps.phase === 'waiting') setAnnounce(`Sentence ${ps.index + 1} of ${segs.length} done. Waiting for you. Press Next when you are ready.`);
    else if (ps.phase === 'done') setAnnounce('End of the recording.');
    else if (ps.phase === 'playing' && settings.speak) setAnnounce(segs[ps.index]?.text || `Part ${ps.index + 1}`);
  }, [ps.phase, ps.index, segs, settings.speak]);

  const open = useCallback(async (blob: Blob, name: string, url: string, video: boolean) => {
    playerRef.current?.stop();
    setError(''); setRec(null); setBusy('Reading the recording…');
    try {
      const dec = await decode(blob);
      const pauses = findPauses(dec.s16k, 16000);
      const env = envelope(dec.s16k);
      const base: Rec = { name, url, video, dec, pauses, env, chunks: null };
      if (dec.duration > MAX_WORDS_SEC) {
        setRec({ ...base, note: 'This recording is over 15 minutes, so pauses are placed at the longer silences and there is no transcript.' });
        setBusy(''); return;
      }
      setBusy('Finding the sentences…');
      let skipped = false;
      const fallback = new Promise<null>((res) => { skipRef.current = () => { skipped = true; res(null); }; });
      const got = await Promise.race([transcribe(dec.s16k).then((r) => r.chunks).catch(() => null), fallback]);
      if (got && got.some((c) => c.text.trim())) setRec({ ...base, chunks: got });
      else setRec({ ...base, note: skipped ? 'Started without the transcript. Pauses are placed at the longer silences.' : 'The speech model could not run here, so pauses are placed at the longer silences and there is no transcript.' });
      setBusy('');
      setAnnounce(`Ready: ${name}.`);
      requestAnimationFrame(() => listenRef.current?.focus());
    } catch {
      setBusy('');
      setError('This file could not be opened. Try an MP3, WAV, M4A, MP4 or WebM file.');
    }
  }, []);

  const openFile = (f: File | undefined) => {
    if (!f) return;
    if (!/^(audio|video)\//.test(f.type) && !/\.(mp3|wav|m4a|aac|ogg|oga|opus|webm|mp4|mov|flac)$/i.test(f.name)) { setError('That file is not audio or video. Try an MP3, WAV, M4A, MP4 or WebM file.'); return; }
    startModel();
    void open(f, f.name, URL.createObjectURL(f), f.type.startsWith('video/') || /\.(mp4|mov|webm)$/i.test(f.name) && !f.type.startsWith('audio/'));
  };
  const openSample = async (id: string, title: string) => {
    startModel();
    const url = `./samples/${id}.mp3`;
    try { const b = await (await fetch(url)).blob(); await open(b, title, url, false); } catch { setError('The sample could not be loaded.'); }
  };

  // Single-key shortcuts (can be turned off in Settings, WCAG 2.1.4). They never fire while focus
  // is on a control, so they cannot clash with typing or with a button's own Space key.
  useEffect(() => {
    if (!settings.keys) return;
    const h = (e: KeyboardEvent) => {
      const p = playerRef.current;
      if (!p || !segs.length || e.ctrlKey || e.metaKey || e.altKey || dialogRef.current?.open) return;
      if ((e.target as HTMLElement).closest('input,select,textarea,button,a,[contenteditable],summary')) return;
      const k = e.key.toLowerCase();
      if (k === ' ') p.toggle(); else if (k === 'n') p.next(); else if (k === 'r') p.repeat(); else if (k === 'b') p.back(); else return;
      e.preventDefault();
    };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [settings.keys, segs]);

  const download = (blob: Blob, name: string) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const exportWav = () => {
    if (!rec) return;
    const t = timeline(segs, gap);
    download(new Blob([encodeWav(bake(rec.dec.mono, rec.dec.sr, t.pieces, t.total), rec.dec.sr)], { type: 'audio/wav' }), `${base(rec.name)}-with-pauses.wav`);
    setAnnounce('Download started: the recording with pauses built in.');
  };
  const exportTxt = () => {
    if (!rec?.chunks) return;
    download(new Blob([segs.map((s) => s.text).join('\n\n') + '\n'], { type: 'text/plain' }), `${base(rec.name)}-transcript.txt`);
    setAnnounce('Download started: the transcript.');
  };

  const p = playerRef.current;
  const cur = segs[ps.index];
  const outLen = segs.length ? timeline(segs, gap).total : 0;
  const playLabel = ps.phase === 'playing' ? 'Pause' : ps.phase === 'gap' || ps.phase === 'waiting' ? 'Go on now' : ps.phase === 'done' ? 'Play again' : 'Play';

  return (
    <>
      <a className="skip" href="#listen">Skip to the player</a>
      <header className="top">
        <div className="wrap top-in">
          <p className="mark" aria-hidden="true"><span>Room</span><span className="mark-gap" /><span>to</span><span className="mark-gap" /><span>Hear</span></p>
          <h1 className="visually-hidden">Room to Hear</h1>
          <p className="lede">Any recording, played back with room to think between sentences.</p>
          <button type="button" className="ghost" onClick={() => dialogRef.current?.showModal()}>Reading and keys</button>
        </div>
      </header>

      <main className="wrap">
        <section aria-labelledby="pick-h" className="pick">
          <h2 id="pick-h"><span className="num">1</span> Choose a recording</h2>
          <div className={drag ? 'drop on' : 'drop'}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); openFile(e.dataTransfer.files[0]); }}>
            <label className="file">
              <input type="file" accept="audio/*,video/*,.mp3,.wav,.m4a,.mp4,.webm,.ogg,.flac,.mov" onChange={(e) => { openFile(e.target.files?.[0]); e.target.value = ''; }} />
              <span className="btn">Open a file…</span>
            </label>
            <p className="hint">A lecture, a voicemail, a class announcement, a video. Or drop it here.<br />The file stays on this device. Nothing is uploaded.</p>
          </div>
          <p className="or" id="samples-h">Or try a made-up example:</p>
          <ul className="samples" aria-labelledby="samples-h">
            {SAMPLES.map((s) => (
              <li key={s.id}>
                <button type="button" className="sample" aria-pressed={rec?.name === s.title} onClick={() => void openSample(s.id, s.title)}>
                  <span className="s-title">{s.title}</span>
                  <span className="s-kind">{s.kind}, {s.sentences.length} sentences</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="listen-h" id="listen" className="listen">
          <h2 id="listen-h" ref={listenRef} tabIndex={-1}><span className="num">2</span> Listen at your pace</h2>
          <div className="status" role="status" aria-live="polite">
            {busy && (
              <div className="busy">
                <p>{busy}</p>
                {busy.startsWith('Finding') && (
                  <>
                    {!model.ready && <p className="small">Getting the speech model ready on this device (first time only, about 40 MB): {Math.round(model.progress * 100)}%</p>}
                    <button type="button" className="ghost" onClick={() => skipRef.current()}>Start now without words</button>
                  </>
                )}
              </div>
            )}
            {error && <p className="error">{error}</p>}
            {!busy && !error && rec && <p className="small">{rec.name}: {segs.length} {rec.chunks ? (level === 'sentence' ? 'sentences' : 'phrases') : 'parts'}, {fmt(rec.dec.duration)} long, {fmt(outLen)} with pauses.{rec.note ? ` ${rec.note}` : ''}</p>}
            {!busy && !error && !rec && <p className="small">Choose a recording above to start.</p>}
          </div>

          <video ref={videoRef} src={rec?.video ? rec.url : undefined} hidden={!rec?.video} className="vid" playsInline preload="auto" aria-label="Video" />
          <audio ref={audioRef} src={rec && !rec.video ? rec.url : undefined} preload="auto" />

          {rec && segs.length > 0 && (
            <>
              <Tape segs={segs} env={rec.env} duration={rec.dec.duration} gap={gap} current={ps.index} onPick={(i) => p?.playFrom(i)} player={p} el={rec.video ? videoRef.current : audioRef.current} />

              <div className={`now phase-${ps.phase}`}>
                <p className="now-where">{rec.chunks ? (level === 'sentence' ? 'Sentence' : 'Phrase') : 'Part'} {ps.index + 1} of {segs.length}</p>
                <p className="now-text" lang="en">{cur?.text || (rec.chunks ? '' : 'No transcript for this recording.')}</p>
                <p className="now-state">
                  {ps.phase === 'gap' && <>Pause: {ps.gapLeft.toFixed(1)} s<span className="meter" aria-hidden="true"><span style={{ transform: `scaleX(${ps.gapTotal ? ps.gapLeft / ps.gapTotal : 0})` }} /></span></>}
                  {ps.phase === 'waiting' && 'Waiting for you. Press Next when you are ready.'}
                  {ps.phase === 'done' && 'End of the recording.'}
                  {ps.phase === 'playing' && 'Playing…'}
                  {ps.phase === 'idle' && 'Ready.'}
                </p>
              </div>

              <div className="transport" role="group" aria-label="Player">
                <button type="button" onClick={() => p?.back()} disabled={ps.index === 0}><span aria-hidden="true">⟨⟨ </span>Back</button>
                <button type="button" onClick={() => p?.repeat()}>Repeat</button>
                <button type="button" className="primary" onClick={() => p?.toggle()}>{playLabel}</button>
                <button type="button" onClick={() => p?.next()} disabled={ps.index >= segs.length - 1}>Next<span aria-hidden="true"> ⟩⟩</span></button>
              </div>
              {settings.keys && <p className="keys small">Keys: <kbd>Space</kbd> play or pause, <kbd>N</kbd> next, <kbd>R</kbd> repeat, <kbd>B</kbd> back.</p>}

              <div className="controls">
                <fieldset>
                  <legend>After each {level === 'sentence' ? 'sentence' : 'phrase'}</legend>
                  <label><input type="radio" name="mode" checked={mode === 'gaps'} onChange={() => setMode('gaps')} /> Pause, then go on</label>
                  <label><input type="radio" name="mode" checked={mode === 'step'} onChange={() => setMode('step')} /> Wait until I press Next</label>
                </fieldset>
                <fieldset disabled={mode === 'step'}>
                  <legend>Pause length</legend>
                  <label className="range">
                    <span>Pause</span>
                    <input type="range" min={0} max={6} step={0.5} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} aria-valuetext={`${seconds} seconds`} />
                    <output>{seconds} s</output>
                  </label>
                  <label><input type="checkbox" checked={adaptive} onChange={(e) => setAdaptive(e.target.checked)} /> Longer sentences get longer pauses</label>
                </fieldset>
                <fieldset disabled={!rec.chunks}>
                  <legend>Break at</legend>
                  <label><input type="radio" name="level" checked={level === 'sentence'} onChange={() => setLevel('sentence')} /> Ends of sentences</label>
                  <label><input type="radio" name="level" checked={level === 'phrase'} onChange={() => setLevel('phrase')} /> Commas too (shorter pieces)</label>
                </fieldset>
                <fieldset>
                  <legend>Speed</legend>
                  <label className="sel">
                    <span>Voice speed</span>
                    <select value={rate} onChange={(e) => setRate(Number(e.target.value))}>
                      <option value={1}>Normal</option>
                      <option value={0.9}>A little slower (0.9×)</option>
                      <option value={0.8}>Slower (0.8×)</option>
                      <option value={0.7}>Much slower (0.7×)</option>
                    </select>
                  </label>
                </fieldset>
              </div>

              <h3 id="list-h">All {rec.chunks ? (level === 'sentence' ? 'sentences' : 'phrases') : 'parts'}</h3>
              <ol className="list" aria-labelledby="list-h">
                {segs.map((s, i) => (
                  <li key={i}>
                    <button type="button" aria-current={i === ps.index ? 'true' : undefined} onClick={() => p?.playFrom(i)}>
                      <span className="visually-hidden">Play from {i + 1}: </span>
                      <span className="li-text">{s.text || `Part ${i + 1}`}</span>
                      <span className="li-meta">{fmt(s.start)}{mode === 'gaps' && i < segs.length - 1 ? ` · then ${gapFor(s, gap)} s pause` : ''}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>

        <section aria-labelledby="take-h" className="take">
          <h2 id="take-h"><span className="num">3</span> Take it with you</h2>
          <p>Save a copy with the pauses built in, to play in any app or to send to a student. It uses the pause settings above.</p>
          <div className="row">
            <button type="button" onClick={exportWav} disabled={!rec || !segs.length}>Download with pauses (.wav)</button>
            <button type="button" onClick={exportTxt} disabled={!rec?.chunks}>Download the transcript (.txt)</button>
          </div>
        </section>

        <section aria-labelledby="why-h" className="why">
          <h2 id="why-h">Why pauses?</h2>
          <p>Fast speech does not wait. For people with auditory processing differences, aphasia, ADHD, autism or a brain injury, and for people still learning English, the next sentence often arrives before the last one has sunk in. Slowing the voice down is one fix. Another is to leave a gap after each sentence. One study with adults with aphasia found that adding pauses helped them carry out spoken instructions (Liles &amp; Brookshire, 1975), though later studies found it helps some people more than others. Room to Hear adds those pauses to any recording, or waits for you after every sentence.</p>
          <h2 id="how-h">How it works</h2>
          <p>A small speech model (Whisper tiny.en) writes down what is said and roughly where each sentence ends. A second check measures where the speaker was actually quiet. Every sentence end is moved into the nearest real silence, so no word is ever cut. All of it runs in your browser. The page has a security policy that stops it from sending your recording anywhere.</p>
          <p className="small">Room to Hear is a listening aid, not a medical device or therapy. Transcripts are made by a small model and will have mistakes.</p>
        </section>
      </main>

      <footer className="wrap foot">
        <p>Free and open source (MIT). <a href="https://github.com/aayush10shah-tech/room-to-hear">Source code on GitHub</a>. The idea and code came from Claude Code, an AI coding assistant; see the README for details.</p>
      </footer>

      <div className="visually-hidden" aria-live="polite">{announce}</div>

      <dialog ref={dialogRef} aria-labelledby="set-h" className="settings">
        <form method="dialog">
          <h2 id="set-h">Reading and keys</h2>
          <fieldset>
            <legend>Text size</legend>
            {[[1, 'Normal'], [1.2, 'Large'], [1.45, 'Larger'], [1.75, 'Largest']].map(([v, l]) => (
              <label key={l}><input type="radio" name="size" checked={settings.size === v} onChange={() => setSettings({ ...settings, size: v as number })} /> {l}</label>
            ))}
          </fieldset>
          <fieldset>
            <legend>Line spacing</legend>
            {[[1.6, 'Normal'], [1.9, 'Wide'], [2.3, 'Wider']].map(([v, l]) => (
              <label key={l}><input type="radio" name="spacing" checked={settings.spacing === v} onChange={() => setSettings({ ...settings, spacing: v as number })} /> {l}</label>
            ))}
          </fieldset>
          <fieldset>
            <legend>Colours</legend>
            {([['paper', 'Paper'], ['night', 'Night'], ['contrast', 'High contrast']] as const).map(([v, l]) => (
              <label key={v}><input type="radio" name="theme" checked={settings.theme === v} onChange={() => setSettings({ ...settings, theme: v })} /> {l}</label>
            ))}
          </fieldset>
          <fieldset>
            <legend>Keys and screen readers</legend>
            <label><input type="checkbox" checked={settings.keys} onChange={(e) => setSettings({ ...settings, keys: e.target.checked })} /> Single-key shortcuts (Space, N, R, B)</label>
            <label><input type="checkbox" checked={settings.speak} onChange={(e) => setSettings({ ...settings, speak: e.target.checked })} /> Read each sentence to my screen reader too</label>
          </fieldset>
          <button type="submit" className="primary">Done</button>
        </form>
      </dialog>
    </>
  );
}
