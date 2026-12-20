# 失眠夜 BGM prompts

Three instrumental loops. The game is already wired for them (`src/game/audio.ts`):

| File | Plays | How it's used |
|---|---|---|
| `public/audio/bgm_title.mp3` | Title, summary, shop | Loops on its own |
| `public/audio/bgm_calm.mp3` | During a round | Starts with `bgm_restless` at the same instant; full volume while Calm is high |
| `public/audio/bgm_restless.mp3` | During a round | Fades in from about 20% chaos and takes over near wake-up |

Calm and restless are **crossfaded live**, so they must share the same key, the same tempo and roughly the same length. That's why every prompt below pins **G** and **60 BPM**. G also matches the game's level-up and dawn chimes.

## What makes music help sleep (and what to avoid)

The prompts are built around the common traits of sleep and relaxation music:

- **Slow, steady pulse around 60 BPM**, close to a resting heart rate, with no tempo changes.
- **Predictable and repetitive**: no drops, builds or key changes, so the brain stops paying attention to it.
- **Low and warm**: soft pads, felt piano, low strings. Nothing bright or piercing above the mids.
- **Even volume**: no sudden loud notes or hits.
- **No vocals, no lyrics, no drums.** Words and beats pull attention.
- **Space**: few notes, long sustains, room for breathing.

The restless track keeps these rules, because it's still a sleep game, and adds unease through texture instead: ticking, a heartbeat-like pulse, slight detune. It never gets loud or fast.

## How to generate

- Works with Suno, Udio, ElevenLabs Music, Stable Audio and similar. Turn on **Instrumental**.
- For Suno: paste **Style** into the style box and **Exclude** into exclude styles. For tools with one prompt box, paste **Full prompt**.
- Aim for **1:30 to 2:30**. Make 2–3 versions of each and keep the one with the fewest surprises.
- Generate calm and restless **in the same session**, back to back, so they come out closer in sound.
- Don't worry about clean loop points. Send me the files (MP3 or WAV) and I'll trim them, match their loudness, make the loop seamless and drop them in with `ffmpeg`.
- **License:** use a plan that allows commercial use, and note the tool, plan and date. The brief asks for every asset's source and license. Free tiers of several music tools are non-commercial only.

---

## 1. `bgm_title`: bedroom at 11 PM

**Mood:** cozy, a little wistful, a warm lamp in a dark room. It should make you want to press start and lie down at the same time.

**Style**
```
lo-fi sleep music, soft felt piano, warm analog pad, faint vinyl crackle, gentle rain, slow, intimate, cozy bedroom at night, 60 BPM, G major, instrumental, loopable
```

**Exclude**
```
vocals, drums, beat, bass drop, bright synth lead, strings swell, sudden changes, key change
```

**Full prompt**
```
Instrumental lo-fi sleep music for a cozy pixel-art game's title screen. Soft felt piano playing a simple, slow four-chord progression in G major at 60 BPM, over a warm analog synth pad. Faint vinyl crackle and very light rain in the background. Intimate and calm, like a bedside lamp in a dark bedroom at 11 PM. Even volume throughout, no drums, no vocals, no build-ups or drops, no key change. Gentle and repetitive so it can loop seamlessly. 2 minutes.
```

## 2. `bgm_calm`: drifting off

**Mood:** almost asleep. Floating, weightless, safe. This is what the player hears most of the time, so it must stay out of the way of the sound effects.

**Style**
```
ambient sleep music, soft warm synth pad, distant music box, slow breathing swells, deep night, dreamy, very sparse, no percussion, 60 BPM, G major, instrumental, seamless loop
```

**Exclude**
```
vocals, drums, beat, piano solo, bright lead melody, crescendo, sudden notes, key change, tempo change
```

**Full prompt**
```
Instrumental ambient sleep music in G major at a slow 60 BPM feel. A soft, warm synth pad that slowly swells and recedes like calm breathing, every 8 seconds or so. A distant, quiet music box plays a few sparse notes from the G major pentatonic scale, with long silences between them. Low and warm, no bright high frequencies. No percussion, no vocals, no melody that demands attention. Floating, safe and dreamlike, the feeling of drifting off to sleep in the middle of the night. Constant gentle volume, no build-ups, loops seamlessly. 2 minutes.
```

## 3. `bgm_restless`: thoughts creeping in

**Mood:** you're tired but your mind won't stop. A clock ticking too loudly, your own heartbeat in the pillow. Uneasy, never loud. It plays *on top of* the calm track, so it uses open fifths on G (no major or minor third) to fit with it at any mix.

**Style**
```
uneasy ambient, ticking clock, soft low heartbeat pulse, slightly detuned music box, sustained low strings, open fifths drone on G and D, restless insomnia, 60 BPM, instrumental, seamless loop
```

**Exclude**
```
vocals, drums, loud hits, horror stingers, screams, fast tempo, bright synth lead, key change, tempo change, major third, minor third
```

**Full prompt**
```
Instrumental uneasy ambient music for the anxious layer of a sleep game, 60 BPM. A quiet clock ticks on every beat. A soft, low heartbeat-like pulse on beats 1 and 3. A slightly detuned music box repeats a short, unresolved figure. Underneath, a sustained drone of low strings on open fifths G and D only, with no clear major or minor chord, so it can be layered over a calm G major pad. It should feel like lying awake at 3 AM when your thoughts won't stop: restless and tense, but still quiet and soft, never scary. No drums, no vocals, no loud hits or horror stingers, no build-ups. Constant volume, loops seamlessly. 2 minutes.
```

---

## Optional extras (not wired yet)

- **Dawn stinger** (5–8 s, plays on reaching 7 AM): `gentle morning chime, soft bells, birdsong, warm sunrise, G major, resolving, instrumental, 6 seconds`
- **Alarm stinger** (2–3 s, plays on waking up): the game already synthesizes a digital beep, which works well as the "you lost" sound.
