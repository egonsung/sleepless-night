# 失眠夜 BGM prompts

Three instrumental loops. The game is already wired for them (`src/game/audio.ts`):

| File | Plays | How it's used |
|---|---|---|
| `public/audio/bgm_title.mp3` | Title, summary, shop | Loops on its own |
| `public/audio/bgm_calm.mp3` | During a round | Starts with `bgm_restless` at the same instant; full volume while Calm is high |
| `public/audio/bgm_restless.mp3` | During a round | Fades in from about 20% chaos and takes over near wake-up |

Calm and restless are **crossfaded live**, so they must share the same key, the same tempo and roughly the same length. That's why both pin **G** and **76 BPM**. G also matches the game's level-up and dawn chimes.

## Direction: a cozy pixel-game soundtrack, not spa music

The first round of results sounded like massage-spa music. That comes from words like *sleep music, ambient, breathing, rain, pad* and from having no melody. These prompts aim for **a video game's night-level music** instead:

- **Game instruments**: chiptune (square and triangle waves), 16-bit console-style sounds, FM synth, music box, soft marimba. The pixel art and the synthesized sound effects are retro, so the music should be too.
- **A clear melody you could hum**, in a loop with an A section and a B section, like a level theme. Spa music has none.
- **Still sleepy**: slow (76 BPM), soft, low volume, no sudden hits. Very light percussion is fine.
- **Always exclude** *spa, meditation, new age, nature sounds, singing bowls*. That keeps the tool away from relaxation playlists.
- Don't name real games or composers in prompts. Several tools block it, and the brief forbids borrowing the original's music anyway.

## How to generate

- Works with Suno, Udio, ElevenLabs Music, Stable Audio and similar. Turn on **Instrumental**.
- For Suno: paste **Style** into the style box and **Exclude** into exclude styles. For tools with one prompt box, paste **Full prompt**.
- Aim for **1:30 to 2:30**. Make 2–3 versions of each and keep the one with the catchiest melody and the fewest surprises.
- Generate calm and restless **in the same session**, back to back, so they come out closer in sound. If your tool can extend or remix a track, make restless as a variation of the calm track you picked.
- Don't worry about clean loop points. Send me the files (MP3 or WAV) and I'll trim them, match their loudness, make the loop seamless and drop them in with `ffmpeg`.
- **License:** use a plan that allows commercial use, and note the tool, plan and date. The brief asks for every asset's source and license. Free tiers of several music tools are non-commercial only.

---

## 1. `bgm_title`: title screen at 11 PM

**Mood:** the title theme of a cozy pixel game set at night. Warm, a little nostalgic, catchy enough to remember after one listen.

**Style**
```
cozy pixel art video game title theme, 16-bit chiptune, soft square wave lead melody, triangle bass, music box, gentle FM electric piano, nostalgic, nighttime, catchy looping melody, 80 BPM, G major, instrumental
```

**Exclude**
```
spa, meditation, new age, ambient drone, nature sounds, rain, singing bowls, flute, vocals, orchestral epic, heavy drums, EDM drop
```

**Full prompt**
```
Instrumental title theme for a cozy pixel-art mobile video game about trying to fall asleep at night. 16-bit console-era chiptune sound: a soft, rounded square-wave lead plays a simple, catchy melody in G major, over a warm triangle-wave bass line and gentle FM electric piano chords. A music box doubles the melody on the second pass. Light, soft chip percussion only (a quiet shaker or brushed hi-hat). 80 BPM, nostalgic and warm, like the menu music of a cozy retro game at midnight. Clear A and B sections that loop seamlessly. No vocals, no spa or meditation sound, no nature sounds. 2 minutes.
```

## 2. `bgm_calm`: in-round, mind at ease

**Mood:** the music of a peaceful night level. A lullaby written for a retro console. It plays most of the time, under constant sound effects, so the melody is gentle and sits in the middle range.

**Style**
```
video game lullaby, cozy chiptune night level music, music box melody, soft square wave, triangle bass, gentle marimba, dreamy, calm, simple memorable loop, 76 BPM, G major, instrumental
```

**Exclude**
```
spa, meditation, new age, ambient drone, nature sounds, rain, singing bowls, flute, vocals, loud drums, sudden notes, key change, tempo change
```

**Full prompt**
```
Instrumental background music for a calm night level in a cozy pixel-art video game. A video-game lullaby: a music box and a soft, rounded square wave share a slow, simple, memorable melody in G major, with a warm triangle-wave bass and gentle marimba chords underneath. 76 BPM, steady, dreamy and safe, like exploring a quiet dream world. Very light or no percussion. Even volume, no build-ups, no key or tempo changes, loops seamlessly. Retro game soundtrack, not spa or meditation music. No vocals, no nature sounds. 2 minutes.
```

## 3. `bgm_restless`: in-round, thoughts creeping in

**Mood:** the same night level when something is wrong. Think of a retro game's tense "the timer is running out" variation, kept soft and quiet. It plays *on top of* the calm track, so it uses open fifths on G (no major or minor third) to fit with it at any mix.

**Style**
```
tense chiptune video game music, restless night level, fast arpeggiated square wave on G and D, ticking clock percussion, pulsing triangle bass, slightly detuned music box, uneasy but soft, 76 BPM, instrumental, loopable
```

**Exclude**
```
spa, meditation, new age, ambient drone, horror, screams, jump scare stingers, vocals, heavy drums, EDM drop, key change, tempo change, major third, minor third
```

**Full prompt**
```
Instrumental tension music for a cozy pixel-art video game, the anxious variation of a night level at 76 BPM. Fast 16th-note chiptune arpeggios on open fifths G and D only, with no clear major or minor chord, so it can layer over a calm G major track. A pulsing triangle-wave bass on every beat, a soft ticking-clock click as percussion, and a slightly detuned music box repeating a short, unresolved figure. Restless and urgent, like the timer running out in a retro game, but still quiet and soft, never scary. No vocals, no horror stingers, no build-ups, no key or tempo changes. Loops seamlessly. 2 minutes.
```

---

## Optional extras (not wired yet)

- **Dawn stinger** (5–8 s, plays on reaching 7 AM): `chiptune victory jingle, soft and warm, music box and square wave, sunrise, G major, resolving, 6 seconds, instrumental`
- **Alarm stinger** (2–3 s, plays on waking up): the game already synthesizes a digital beep, which works well as the "you lost" sound.
