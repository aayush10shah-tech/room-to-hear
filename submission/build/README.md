# Rebuilding the submission assets

Run everything from this folder, with the app built and served by `npx vite preview --port 4181` (from the project root). Use PowerShell, because Playwright here runs in Microsoft Edge (`channel: 'msedge'`).

    npm install
    node footage.mjs                                  # stills, screenshots, playback frames, work/paced.wav
    python tts.py <dir with kokoro-v1.0.int8.onnx and voices-v1.0.bin>
    $env:FFMPEG='<ffmpeg.exe>'; node render.mjs       # silent video, plus events.json and clips.json
    python audio.py <ffmpeg.exe>                      # music, effects and app audio, mixed into work/mix.wav
    ffmpeg -i work/video.mp4 -i work/mix.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart ../RoomToHear_Demo.mp4
    python deck.py                                    # ../RoomToHear_Deck.pptx
    node check.mjs [url]                              # accessibility, keyboard, privacy and offline checks -> work/check-report.json
    node eval.mjs [url]                               # sentence-boundary evaluation -> ../eval-results.json

Python needs `kokoro-onnx`, `soundfile`, `scipy` and `python-pptx`. The film's animation is in `film.html`, the narration is in `script.json`, and `render.mjs --at 10,20` renders spot-check frames.
