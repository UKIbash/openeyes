# Measuring missed second notes offline

Run `node tools/money/false-single.mjs scenes.json` from the repository root.
No pictures, signing material or network access are needed by this command.

Before collecting held-out scenes, freeze the model, wording, limits and framing
rules. Record that commit in GATE1.md and as frozenCommit (40 lowercase hex
digits) in the manifest. Run the decoder from that commit. Provenance and
independence of scenes must be checked by a person. The tool checks the format
of the commit and rejects repeated IDs or paths but cannot verify provenance.

Use a JSON object with frozenCommit and a scenes array. Example array entry:

    {"id":"scene-001","raw":"local/001.f32","width":640,"height":480,
     "currency":"ILS","source":"real","notes":2,
     "visible":55,"recognizable":true,"overlap":true}

- Use raw, width and height from the existing dump.py format. Paths are
  relative to the working directory. Each still uses the same decoded output
  for each look, including vetoed detections. This cannot measure motion,
  spoken wording or live camera behavior.
- Label each scene once before scoring. Use real or made, and ILS, USD or
  mixed for the true currency. Include one-note controls (notes = 1).
- For two or more notes, label the most visible additional note. Record the
  percentage inside the frame and uncovered, whether a person can tell it is
  a note, and whether notes overlap. Use the same protocol across comparisons.
- Compare eligible.falseSingles to eligible.scenes, including tentative answers.
  Check eligible.overlapping separately. Below 25% and unrecognizable examples
  are outside that denominator. Exactly 50% goes into 50–75%, as does 75%.
- Compare single.unnamed / single.scenes on the same control set across runs.
  Zero controls means no estimate. Do not pool currencies or made and real scenes.
  The script does not certify the gate or change the app.
