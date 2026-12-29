---
name: pixel-trailer
description: Makes a cinematic pixel-art trailer or launch video entirely in code, with voices, music and sound effects. Use when asked for a trailer, teaser, promo or launch film for a product, or to change one made with this skill.
---

# Pixel trailer

The film is a program. Each frame depends only on its time, so any moment can be drawn again, looked at and fixed.

```text
cuts.js ─┬─ film.js   scenes ─── engine.js + lens.js ─ shoot.mjs ─┐
         └─ sound.mjs effects, voice, music ─ sound-kit.mjs ──────┴─ out/film.mp4
```

## Start

Copy [`starter/`](starter/) into the video's own folder, outside any repository unless the user names one, then:

```sh
npm install
node shoot.mjs sheet out/sheet.jpg    # look at frames; more forms at the top of the file
node sound.mjs                        # sound.wav
node shoot.mjs render out/film.mp4    # joins picture and sound, checks the frame count and flashes
```

It needs Node, ffmpeg and Chrome. The starter is a finished 10-second trailer: run it once, read `film.js`, then replace its scenes, `cuts.js` and `sound.mjs`. Change `engine.js` only when a scene can't do what it needs.

## 1. Know what is true

Read the product and what it says about itself. List what it does today, what makes it different, and who it is for. Exaggerate the feeling, never the feature: anything not built yet carries "coming next" on screen, in the same shot. Skip words such as "always" and "only" unless you checked them.

## 2. Tell one story

A list of features is forgettable at any level of polish. Build one line that each feature serves:

| Beat | Question it answers |
| --- | --- |
| Problem | What does the viewer already suffer? Show it in the first 2 seconds |
| Character | Who arrives to help? |
| Promise | What is the one rule or idea? |
| Temptation | What goes wrong without it? This is the peak |
| Payoff | How does the promise win? |
| Name | What is it called, and where is it? |

- A feature that serves no beat stays out, or gets one line in a fast montage near the end.
- Every scene needs one idea, and the voice names what the picture shows at that moment.
- Put a quiet moment before the loudest one, and a joke after it.

Write a time table with one row per scene: seconds, picture, words on screen, voice, sound. Send it to the user and wait for a yes before drawing.

## 3. Voice before picture

Speech sets the length of a scene, so make the voices first and put their real durations in `cuts.js`. Without voices, give the words on screen 0.3 seconds each plus half a second, counted from the end of the fade in, and one text at a time.

`eleven.mjs` makes voices from `lines.json` and music from a plan. It needs an ElevenLabs key in a file outside the project, given by the user through a private prompt where there is one. Ask before spending credits. Without a key, make the film with words on screen and the effects in `sound-kit.mjs`.

- Choose voices from the account's list. Pauses come from "…", emphasis from capitals.
- Ask for one music cue per scene, a little longer than the scene, and start each on its cut. A cut in the music sells the cut in the picture.
- Check the [music API](https://elevenlabs.io/docs/api-reference/music/compose) for the plan's shape. Two requests at a time is the limit on small plans. This works:

```json
{ "model_id": "music_v2_5", "composition_plan": { "chunks": [{
  "text": "[Dark, then massive]", "duration_ms": 9200, "context_adherence": "high",
  "positive_styles": ["instrumental", "film score", "dark techno, deep analog bass, 128 BPM", "starts instantly on the beat"],
  "negative_styles": ["vocals with words", "lyrics", "fade in", "long intro"] }] } }
```

Keep a `SOURCES.md` with the origin and licence of every voice, song, font and picture; the starter's fonts are OFL-1.1, from Fontsource. Use nothing whose licence you couldn't read.

## 4. Draw, look, fix

Draw one scene, make a sheet, open it and look at every frame before starting the next. Use the range form for anything that moves.

- One subject per frame, big, in a palette that changes with each scene.
- Vary the shots: close, wide, silhouette. Change the camera or the light at least every 2 seconds.
- Put shake, flash and sound on the same frame as the hit, then let them die away.
- Raise a scene's haze, zoom and glitch together to build pressure. A lens turned up everywhere impresses nowhere.
- Use the product's own art and real screens where it has them.

What goes wrong, and is only visible on the sheet: words or heads under the black bars, words or characters on a background of the same colour, dark scenes that read as black, sprites drawn at a scale that isn't whole, a picture that covers another, text nobody has time to read.

## 5. Finish

1. Run `sound.mjs`, then `render`. Read what they print: loudness near -16 LUFS, peak under -1 dBFS, and at most 3 flashes in a second.
2. Look at the finished file itself: `ffmpeg -i out/film.mp4 -vf fps=2,scale=480:-1,tile=4x8 out/check-%d.jpg`.
3. You can't hear the mix or judge the rhythm. Say so, and ask the user to listen.
4. Give the user the file, `SOURCES.md`, and one line for the post saying that it is an animation if it shows the product.

One minute of film takes about 100 MB and up to 3 minutes to render. Run it in the background, and delete old renders you made.
