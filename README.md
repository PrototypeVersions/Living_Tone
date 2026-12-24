# Aftertone

[Open the studio](https://prototypeversions.github.io/Living_Tone/) · [Run silent audio checks](https://prototypeversions.github.io/Living_Tone/tests/render.html)

Aftertone is a guitar instrument for Chrome. Play into it, leave a little space, and listen for another voice picking up the rhythm of your phrase. All audio and preset processing happens in the tab. There are no external scripts, cloud uploads or account requirements.

## Odyssey · play an existing project

[Open Odyssey](https://prototypeversions.github.io/Living_Tone/?mode=odyssey) · [Run silent audio checks](https://prototypeversions.github.io/Living_Tone/tests/otherworlds.html)

1. Click **Open in Odyssey** and select a saved `.aftertone` project with one or more takes. Press **Play**. The browser reads the original layers locally and keeps their timing, gain, mute, pan and solo settings. You can leave the TMP disconnected. A mixed WebM is a single audio file and cannot restore separate layers.
2. The first 80 bars at 60 BPM last 5 minutes 20 seconds. First light opens with the guitar. Undertow brings in low swells. Prisms scatters short notes. Still water leaves room for the reverb to decay. Recollection features one player before Slow waves and Open sky build the choir. Return brings back the original phrasing. Leave it playing for a different route on the next pass.
3. **Hear original** bypasses the arrangement. Select **Ascension** in Otherworlds to go back to that sound. **Sessions → Open project** always restores the saved mode. Use **Save project** for a separate editable copy or **Record mix** to capture playback.
4. Each passage follows a reproducible score. Stop and restart to hear the same opening. The next arc changes its interior sequence, durations, and lead roles according to its index. Changing the bar count alters the pace. Short samples play once with tapered edges. Longer clouds use overlapping resynthesized spectra. The memory passages choose ringing material from the first 16 source bars at the current playback rate, including a soft fifth against a single featured voice. No generated accompaniment is mixed into playback.

## Otherworlds · Slow Drift

[Open the guided experiment](https://prototypeversions.github.io/Living_Tone/?mode=otherworlds) · [Run silent audio checks](https://prototypeversions.github.io/Living_Tone/tests/otherworlds.html)

1. Use headphones. The link opens Cathedral in E minor, 60 BPM, eight bars. It sends no MIDI. The suggestion assumes the customized TMP slot 155. A clean sound with gentle reverb also works. Check the actual preset on your unit.
2. Keep Backing on Otherworlds. Guide defaults to Bass & drums, with Click only and Off available. Press Play with no takes to rehearse the moving fretboard with a bass pulse on beats 1 and 3, a rim on 2 and 4, and a fill before each chord change. Open Play guide for all four diagrams. Stop to return to Em. Connect input separately from MIDI and verify that the meter responds only to the guitar.
3. Press R once while stopped. After four clicks, hold Em, Cmaj7, G and Dsus2 for eight beats each. Pick the highlighted string on beats 1–6, then let it ring. The timed take loops automatically after 32 seconds. The guide stops at the loop boundary and returns for new takes. The count-in and guide go directly to your headphones and stay out of the recorded layer and Record mix. Avoid device loopback or a room microphone.
4. Leave the guitar alone. Select another sound in Otherworlds. The new texture enters on an upcoming bar while the existing tail decays. Hear original bypasses the transformations and hall. The playback rate, reverse, fader, pan and any hardware effects already recorded remain. Record mix captures the performance. Save project keeps your source and settings. Projects reopen stopped with processing enabled.
5. To use existing recordings, open the project first, then choose Backing → Otherworlds. This keeps its key, tempo and takes. The four-chord exercise is tied to the first soundscape in E minor. You can also import audio. Changing in or out of this mode resets transport.

Cathedral freezes the magnitude spectrum of several moments of a bar and overlaps inverse FFT frames with different phases. Gravity reverses the ringing strings one and two octaves lower. Mirage scatters tiny fragments at octave speeds. Erosion rearranges longer fragments, varies tape speed and reduces sample resolution. Ascension combines low, suspended and high copies with bursts of grains across a slow arc. Each uses a filtered feedback delay and a shared stereo hall. The engine does not listen to live input or change a pedal. It works from the saved audio in the tab. It makes no claim to emulate a specific hardware algorithm. Up to four layers receive new fragments each bar, rotating on larger projects. Muting a layer cuts its direct and processed voices. Shared reverb can ring out.

## Hands-free recording

[Start Silver Tide with bass and drums](https://prototypeversions.github.io/Living_Tone/?practice=silver) · [Check the recorder without hardware](https://prototypeversions.github.io/Living_Tone/tests/recording.html)

1. Use headphones. Connect your guitar input, check the meter, and choose **8 bars**. Leave playback stopped for a fresh start on Dm.
2. Press **R** or **Record guitar** once. Count four clicks and play on the next beat. A fixed take stops and loops automatically. Another press of R cancels an unfinished fixed take. In Free mode press R to start and finish.
3. Hold Dm, B♭, F and C for eight beats each. The bass changes with the chords. Two short drum taps cue a change. On the chord diagram, the top line is high e. Hold all marked positions and pick the white dot. Finger numbers run from index (1) to pinky (4). An open circle is an open string.
4. [Open the Silver Tide melody](https://prototypeversions.github.io/Living_Tone/?practice=silver&cue=melody). Melody spaces eight notes evenly across the selected fixed take. With 8 bars, play one note every four beats. With 4 bars, play one every two beats. The last and first notes are both B string fret 3, so pick it again when the highlight wraps to 1. Swell uses the original 8-bar timing. On those diagrams the white dot shows the fret number. Stop playback first to begin on the first chord again. When already playing, recording starts at the next bar with room for a full count-in and remembers that position.
5. Choose **Original WAV** in a layer’s three-dot menu for mono audio of that take before fader, tape speed, reverse or studio processing. The recording includes any effects already present at the guitar input. Keep the USB return out of the input. Bass & drums and Click only are monitor guides, excluded from Record mix too. Practice modes mute the studio synths, space and automated movement. Return to Full studio to bring them back.

The processor captures a fixed number of frames on the audio thread. Fixed loops share the backing clock, including after pause and project restore. Tempo changes alter their speed and pitch. No automatic hardware latency calibration is applied. Free takes and imported clips keep their own duration.

**Optional foot control.** A dedicated momentary switch must send a MIDI CC or note to an input visible in Chrome. Try CC 80, value 127 on press and 0 on release. In Footswitch select Find MIDI inputs, choose the port, click Learn footswitch and press once. Verify the learned message, close the panel and press again. A learned footswitch cannot interrupt a timed take. It works only with the tab visible, a connected audio input and no dialog open. For safety the listener ignores bank select, the app’s output CCs, channel mode, program changes and releases. No MIDI is transmitted by learning. A TMP hardware assignment and USB transmission have not been verified on the owner’s unit.

## Ascend · guitar only

[Open Rise](https://prototypeversions.github.io/Living_Tone/?mode=ascend) · [Open Wander](https://prototypeversions.github.io/Living_Tone/?mode=ascend&path=wander) · [Silent performance checks](https://prototypeversions.github.io/Living_Tone/tests/ascent.html)

Record layers with your preferred guide first. Save them in **Sessions → Save project** before refreshing. Open the project in the updated studio and choose **Backing → Ascend · guitar only**. Press Play if stopped. Switching in or out of Ascend restarts the transport. You can also import audio. Without a recorded or imported layer the performance is silent.

- **Rise** starts with the first audible take. The others gather, thin out and crest together roughly four fifths of the way through the cycle. Try **Hear peak** to advance the arrangement. Stop resets it.
- **Wander** lets different layers surface independently, with shorter swells and occasional reversed answers. Try **Next section**. **Hold here** keeps the current blend while the loops and overlapping textures continue. Resume arc releases it. Changes take effect on upcoming bars.
- The bars menu sets the length. At 68 BPM, 20 bars take about 71 seconds, 80 bars about 4 minutes 42 seconds. The mix breathes across repeat boundaries. **Movement** changes how strongly parts move in level and stereo. **Sustain** trades some direct attack for overlapping fragments. **Hall** controls a separate stereo reverb.
- This mode skips the score, synth replies, rhythm guides and automatic EXP follow. The four original tracks keep their settings for Full studio. A fixed recording still has a monitor-only count-in. The source is everything audible among your recordings and imports, including effects or other sounds printed into those files. Muted takes stop feeding the hall. Existing tails decay naturally.
- Each bar, the engine looks for a ringing segment in the same bar of the playing take. It overlaps softly faded copies with small pitch variations, lower and upper octaves and occasional reversed swells. No chord or pitch recognition is assumed. A short staccato note may give little material. Use a sustained first layer and let it ring. Up to six layers feed the texture at a time, rotating on larger projects. The source recordings stay unchanged.
- Path and sliders travel with saved projects. Hold and performance position reset on open. Use **Record mix** for the evolving sound.

## First session

1. Use headphones. Press **Play** in **Silver Tide**. Open **Play guide** and try a few white root notes against the changing chords. Tap any note for a reference pitch.
2. Choose **Connect input**. Grant microphone access and select the Tone Master Pro USB input. If Chrome hides names at first, reopen **Input on** after granting access. Check the meter with the backing playing and your strings muted. If it still responds, check the USB return routing before recording. Monitor on the hardware.
3. Play sparse notes on the top three strings. Try **Keep last 15s**. Choose **Free** for a deliberate take of arbitrary length. Press **Record guitar** or **R** to start and press again to finish. For a long take, use the three dots and **Keep phrase** to cut a bar-length or two-bar fragment and mute the full take.
4. Add a contrasting second take. Try a reverse swell at half speed. Leave **Conductor** on with Movement near 75, Space near 60 and Memory near 80. Try 20 bars first. For a longer performance select **One hour** from the bar menu after choosing your tempo. At a fixed tempo the arc lasts an hour, then the next cycle starts. Leave Chrome active and the Mac awake.
5. **Sessions → Save project** downloads an editable .aftertone file. Reopen it in Sessions. For a listening copy, use **Record mix** and **Finish mix**. The browser records its own output, including played loops. The direct guitar monitor is outside that mix. Save before closing the tab.

## How it listens

- Four synthesized voices play a minor-key score. Each of five worlds has its own harmonic form, picking pattern, tempo and rig recipe. Synth waveforms illustrate the parts. Recorded waveforms come from the audio.
- The five chapters are Arrival, Bloom, Undertow, Dissolve and Return. The conductor varies dynamics, density, stereo position and filtering. It shifts the foreground between multiple takes, then reunites them. Input activity makes room in the backing.
- Memory ranks up to eight non-overlapping or lightly overlapping passages using energy, attack contrast and quiet boundaries. It plays fragments in reverse or at octave speeds with tapered envelopes. It also maps accents and relative brightness into a new chord-based response. Listen for inverted contours in Undertow and backwards rhythms in Return. This is a musical interpretation, not pitch transcription. It does not infer the key or tempo of a recording.
- Turn off Conductor to keep the mix steady and stop new memory events. The score still plays. Mute the four synth layers to hear your recordings alone. Press Escape to exit focus mode.
- Capture uses the first input channel, no software monitoring and a 15-second rolling memory while connected. Disconnect to release the input. Free takes end at 15 minutes. Imports are mixed down to mono. Up to 12 audio layers fit alongside the four generated parts. Long recordings, reversing and saving use additional RAM. A project contains float PCM and mix settings, without hardware or private ZIP data.

## Suggested presets and Rig

The strip below the landscape recommends a sound for each soundscape. Click it or **Rig**. For [Silver Tide](https://prototypeversions.github.io/Living_Tone/?practice=silver), choose **8 bars** and record Chords, Melody, then Swell. Each cue changes the playing tip and suggested expression positions. Record one pass at a time. The AT Silver Tide preset can stay loaded for all three. Changing tones affects new input, leaving existing audio intact.

1. **Get this preset** builds files locally from your original Fender v2 and Yamaha THR30II ZIPs. Aftertone reads selected JSON data and templates, checks ZIP integrity and never runs the bundled scripts. Reloading clears the packs. Keep the ZIPs, catalogs, presets and sessions private.
2. Import AT files in a spare slot at low volume using Fender Pro Control or THR Remote. Fender builds include a series chain, cab-equipped amp, four expression lanes and a dual hall mix/decay assignment on EXP 3. These builds have no footswitch assignments. Yamaha uses the v5 template. The builders have software checks only.
3. Type the actual My Presets number (1–504) into Rig. **Remember** stores just this soundscape’s slot number in the current browser. Use Forget to unlink. There is no assumed slot for an AT preset. Save, recall and connection are separate actions.
4. On TMP enable USB receive for MIDI PC and CC on channel 1 or Omni. **Connect TMP** opens the Tone Master Pro Control output on channel 1. **Recall slot** asks for confirmation, sends bank and program changes, and clears the live controls. Save edits first. Always check the hardware display. The last command may be stale. Audio input has a separate connection.
5. **Expression & motion** shows EXP 1–4 positions relative to the preset’s heel and toe settings. Verify EXP Assign on the unit and enable live controls. Send the suggested positions together or move individual sliders. **Breathing hall** moves EXP 3 from 24–59% in 74 seconds. **Slow drift** independently moves EXP 2, 3 and 4 over 83, 151 and 117 seconds. Neither moves gain. They work with or without playback. **Follow conductor** needs Full studio playback. All three target live hardware. Stop motion, pause, stop, manual slider changes, recall, disconnect or hiding the page stop movement. Last sent values remain on the unit.
6. **Switches & preset labels** uses eight-effects mode. Read a .preset to label the controls without transmitting. After a recall of #155 the default labels reflect the owner's customized FX Pedal Board 2. Other slots have generic switch labels until a file is read. Commands provide no state readback.
7. **Customize a Fender preset** takes an exported .preset with G1 Large Hall mix on MIDI EXP 3. It downloads a separate copy with a new ID, preserved graph and switches, and an additional decay assignment of 35–55% or 35–70%. The site rejects unsupported assignments, duplicates and full lanes. Import and audition in a spare slot. This is an experimental file transformation. MIDI recall does not install files.

There is no THR live control, Chase Bliss integration or hardware looper automation here.

## Development

Static HTML, CSS and classic JavaScript. No build step. Serve the root over HTTPS or localhost. Run the following from the repo with Node 24.

```sh
node tests/check.cjs
node tests/studio.cjs
node tests/loops.cjs
node tests/cues.cjs
node tests/rig.cjs
node tests/check.cjs /path/to/thr30ii-presets.zip /path/to/tone-master-pro-presets_v2.zip
```

The optional private tests check five Yamaha exports and five Fender builds, DSP budgets, expression references and decoding. The transport test uses mocked audio nodes. The separate browser checks render the dry score and a synthetic loop using OfflineAudioContext. None of these replaces listening tests with the physical equipment.

The preset importer is designed for the owner's private builders. The Fender pack credits Terry Cao's [tmp-atlas](https://github.com/caoterry/tmp-atlas) for model and defaults research. No archive, catalog, factory template or supplied builder script is distributed here.


## Finish piece — The Last Light

Save your `.aftertone` session before refreshing. Reopen it, then click **Finish piece** beside Record guitar. The new local offline renderer makes a six-movement, 48-bar stereo WAV (3:16 at 60 BPM including the final tail), using only the recorded/imported guitar layers. It honors mute, solo, volume, rate, reverse, loop anchors and balance; it adds octave-shifted, reversed and panned fragments of the source recordings and convolution space. It does not use live input, send MIDI, change original audio or overwrite the project. Preview or download the WAV in the dialog. No device connection is required. The score is independent of the looping Otherworlds/Odyssey transport. The browser must support OfflineAudioContext. Physical pedal behavior is not part of this render. Audio remains local.


### Compose journey — A World Beyond

For the second six-layer performance (automated high melody and harmonic loop, bass notes, MOOD harmonics, clear melody, interacting pedal loops, soaring high guitar), use **Compose journey**. It renders a separate eight-movement, 72-bar guitar-only stereo WAV (4:52 at 60 BPM), with an actual silent interlude, longer crossfades and overlapping guitar fragments. The first Finish piece score remains available. Save the project before loading a new version. No live pedal commands are sent during either offline render. The score assumes the six takes are in recording order; it honors mute/solo and volume, and adapts to other layer counts.
