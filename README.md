# Aftertone

[Open the studio](https://prototypeversions.github.io/Living_Tone/) · [Run silent audio checks](https://prototypeversions.github.io/Living_Tone/tests/render.html)

Aftertone is a guitar instrument for Chrome. Play into it, leave a little space, and listen for another voice picking up the rhythm of your phrase. All audio and preset processing happens in the tab. There are no external scripts, cloud uploads or account requirements.

## First session

1. Use headphones. Press **Play** in **Silver Tide**. Open **Play guide** and try a few white root notes against the changing chords. Tap any note for a reference pitch.
2. Choose **Connect input**. Grant microphone access and select the Tone Master Pro USB input. If Chrome hides names at first, reopen **Input on** after granting access. Check the meter with the backing playing and your strings muted. If it still responds, check the USB return routing before recording. Monitor on the hardware.
3. Play sparse notes on the top three strings. Try **Keep last 15s**. Use **Record guitar** or **R** for a deliberate take. Stop the take with the same control. Tracks loop freely. For a long take, use the three dots and **Keep phrase** to cut a bar-length or two-bar fragment and mute the full take.
4. Add a contrasting second take. Try a reverse swell at half speed. Leave **Conductor** on with Movement near 75, Space near 60 and Memory near 80. Try 20 bars first. For a longer performance select **One hour** from the bar menu after choosing your tempo. At a fixed tempo the arc lasts an hour, then the next cycle starts. Leave Chrome active and the Mac awake.
5. **Sessions → Save project** downloads an editable .aftertone file. Reopen it in Sessions. For a listening copy, use **Record mix** and **Finish mix**. The browser records its own output, including played loops. The direct guitar monitor is outside that mix. Save before closing the tab.

## How it listens

- Four synthesized voices play a minor-key score. Each of five worlds has its own harmonic form, picking pattern, tempo and rig recipe. Synth waveforms illustrate the parts. Recorded waveforms come from the audio.
- The five chapters are Arrival, Bloom, Undertow, Dissolve and Return. The conductor varies dynamics, density, stereo position and filtering. It shifts the foreground between multiple takes, then reunites them. Input activity makes room in the backing.
- Memory ranks up to eight non-overlapping or lightly overlapping passages using energy, attack contrast and quiet boundaries. It plays fragments in reverse or at octave speeds with tapered envelopes. It also maps accents and relative brightness into a new chord-based response. Listen for inverted contours in Undertow and backwards rhythms in Return. This is a musical interpretation, not pitch transcription. It does not infer the key or tempo of a recording.
- Turn off Conductor to keep the mix steady and stop new memory events. The score still plays. Mute the four synth layers to hear your recordings alone. Press Escape to exit focus mode.
- Capture uses the first input channel, no software monitoring and a 15-second rolling memory while connected. Disconnect to release the input. A single take ends at 15 minutes. Imports are mixed down to mono. Up to 12 audio layers fit alongside the four generated parts. Long recordings, reversing and saving use additional RAM. A project contains float PCM and mix settings, without hardware or private ZIP data.

## Rig

In **Rig → Load builder ZIPs**, select your original Fender v2 and Yamaha THR30II builder ZIPs. Choose each soundscape before downloading its files. Aftertone reads selected JSON data and templates directly from the archives, checks ZIP integrity, and never runs the bundled scripts. Reloading clears the packs. Keep both ZIPs, extracted catalogs, presets and sessions private.

- Fender files use a series chain, cab-equipped amp, four expression lanes and a dual hall mix/decay assignment on EXP 3. They contain no footswitch assignments. Test imports in a spare slot at low volume. The files have software checks only.
- **Connect MIDI** targets Tone Master Pro Control on channel 1. Enable USB receive on the unit. The default labels correspond to the owner's customized slot 155. Reading a .preset updates the labels only. Check the actual slot and assignments before moving sliders or sending switch commands. Switches assume eight-effects mode. There is no state readback. Follow EXP 3 is opt-in and leaves the last sent value in place when stopped.
- Yamaha exports use the v5 template for THR Remote. There is no live THR, MOOD, Blooper or hardware looper automation.

## Development

Static HTML, CSS and classic JavaScript. No build step. Serve the root over HTTPS or localhost. Run the following from the repo with Node 24.

```sh
node tests/check.cjs
node tests/studio.cjs
node tests/check.cjs /path/to/thr30ii-presets.zip /path/to/tone-master-pro-presets_v2.zip
```

The optional private tests check five Yamaha exports and five Fender builds, DSP budgets, expression references and decoding. The transport test uses mocked audio nodes. The separate browser checks render the dry score and a synthetic loop using OfflineAudioContext. None of these replaces listening tests with the physical equipment.

The preset importer is designed for the owner's private builders. The Fender pack credits Terry Cao's [tmp-atlas](https://github.com/caoterry/tmp-atlas) for model and defaults research. No archive, catalog, factory template or supplied builder script is distributed here.
