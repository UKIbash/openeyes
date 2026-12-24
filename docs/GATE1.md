# Gate 1

Decisions from 23 December 2026, approved by the project owner with amendments. They hold until a later gate changes them in this file. What may be claimed in public is in the claims register, [CLAIMS.md](CLAIMS.md).

## Decisions

1. **Kept as main tasks, not proven:** reading text, and naming one banknote at a time.
2. **Kept as beta, and said aloud on entry:** around me, find, product, color, light, people.
3. **Removed:** totals and note lists, coin names, expiry dates, meters and steps, stairs up or down, “the light is on” and “the light is probably off”, smiles together with their model, “find my keys”, and the claim “100 % right when certain”.
4. **Expiry is switched off, not weakened to reading dates.** Someone who hears one date in product mode takes it as the expiry date. Read text says the date together with the words printed around it.
5. **Dollars follow the same one-note rules as shekels.** They are not proven, and are evaluated separately.
6. **The entry label is said once per entry, first and to the end.** Only the user can cut it off. Pressing the same mode again is not a new entry: it asks for an answer now. A late answer of the last mode is dropped. An ordinary answer waits for the label. A near danger does not: it cuts off a label or a status line at once, and nothing from before it comes back.
7. No abstention limit may be weakened, and no public claim made stronger, without the owner.

## When one note may be named

- Three looks in a row show one note with the same value.
- No second object in any of those looks, not even one that the reader rejected.
- The note does not touch the edge, and its long side is at least 0.4 of the picture’s long side. This number comes from geometry and is not validated.
- “Cut” and “small” are said only when the evidence in the three looks would have been enough to name the note. Anything weaker is “I may be seeing money”.

## Known gaps

| Gap | Evidence | Next step |
|---|---|---|
| **A second note can be missed without a sign** | 17 of 36 altered two-note pictures, before and after containment. Copies of one photo, not a real-world rate | False-single gate below. No totals and no “this is all” until it passes |
| False money guidance | A beach sign gets “I may be seeing money” in 1 of 19 pictures without shekels or dollars | Counted and gated below. No limit was adjusted to this picture |
| Android may use an online voice | `Senses.kt` picks an offline voice only if one is installed | privacy-release-builder |
| On Android, TalkBack may cut an entry label when the phone has no voice for the language | The app then speaks through TalkBack, and protects the label only in its own voice | Wave 2 acceptance list, accessibility-evidence-builder |
| Dangers are looked for only in “Around me” | The other modes do not run the scene models | A decision for the owner. The app must not suggest otherwise |
| No test picture shows a near danger | The interruption is tested with events that a test sends, in the engine, on the web and on Android | evaluation-builder: near stairs and vehicles, with the stairs gate |
| The first click on the demo can be lost, and a failed model download is silent | The page reloads once after the first visit | Blocks announcing the link. First task of accessibility-evidence-builder |
| The Android file 0.9.0 keeps all old behavior | Released before containment | 0.9.1 |
| No blind person and no real phone has tested it | | People are needed |

**Closed:** the first containment commit, `9c1a3bc`, made near dangers wait behind the entry label. Before it they interrupted. They do again.

**Closed:** a pull request from a fork whose branch is called `main` could have been published as the website. Commit `ec5e0ec` allows publishing only after a passed push to `main` in this repository, or a manual start on `main`.

### The beach sign

The detector sees one weak object in `sign-beach.jpg`, touching the right and bottom edges: 0.378 that it is an object, 0.191 combined for a 2 dollar bill, and nearly as much for a 1 dollar bill (0.16). Naming a note needs 0.4. The earlier containment draft said “Part of the note is outside the picture”, because it looked only at the edge. Now the state is `unknown`, and the app says “I may be seeing money, but I can't tell how much.” That is still wrong guidance, but it does not say that a note is there.

## Evaluation gates

These were set before any held-out picture was collected.

**Rules for every gate**

- Wording, limits and framing rules are frozen before collection starts, and the commit is written down here.
- If anything is tuned after held-out failures were seen, that set is used up. A new one is needed, unless a split was declared before collection.
- Real and made-up pictures are never added together. Pictures of the same note, page or place count as one group, and limits of uncertainty are calculated over groups.
- **Confident wrong** means wrong and said without “I think”. Answers are judged from the whole spoken sentence.

| Area | Gate | Reported next to it |
|---|---|---|
| One shekel note | 0 confident wrong in at least 400 held-out photos, at least 100 for each of 20, 50, 100 and 200. At least 60 % named, measured on protocol-valid photos | All photos, valid or not: how often it did not answer, by reason (none, cut, small, unclear, several, coin) |
| One dollar note | The same, separately, at least 100 for each of 1, 5, 10, 20, 50 and 100 | The same |
| False single | 0 in at least 300 held-out scenes with two or more notes, at least 100 of them with overlapping notes | Results by how much of the second note is visible |
| Totals | Off until false single passes, then 0 wrong in at least 300 scenes | |
| Foreign notes | 0 named without “I think” in at least 300 photos from at least 10 currencies | Named with “I think” |
| No money in view | 0 named without “I think” in at least 300 photos. False money guidance in at most 5 %, with the upper 95 % limit at most 8 % | Which sentence was said |
| Coins | Off until 0 confident wrong and at least 60 % named, in at least 100 photos for each of 10 agorot, half, 1, 2, 5 and 10 shekels. Dollar coins separately, 100 for each of 1, 5, 10 and 25 cents | |
| Expiry dates | Off until 0 confident wrong in at least 300 packages in Hebrew and 300 in English, with at least 50 per language for each type: carton, bottle or can, soft bag, and dot-printed. At least 100 per language carry more than one date | Medicine is not included and stays off |
| Doors, stated as certain | Precision at least 95 %, lower 95 % limit at least 90 %, on at least 300 statements. Recall at least 80 % on at least 300 real doors | At least 300 scenes without a door |
| Stairs, stated as certain | Precision as for doors, on at least 300 statements. Recall at least 95 % on at least 300 real stairs, at least 100 of them going down | At least 300 scenes without stairs |
| Hebrew reading, words | At most 5 % word errors on clear pages: at least 200 pages from 100 different documents and 30,000 words | Signs, menus, faint print and handheld photos, each on its own |
| Hebrew reading, numbers and names | Upper 95 % limit of 1 % for unwarned errors, separately for at least 2,000 numbers and 1,000 names | |

Doors and stairs stay beta until both of their gates pass.

**Protocol-valid photo of one note:** one genuine note, alone and flat, all four corners in the picture, long side at least 0.4 of the picture, readable by a person at that size. Two people decide this without seeing what the app said.

**False single:** the picture shows two or more notes, and the app names one with no sign of another. “I think I see a 50 shekel note” with no sign of another also counts. The second note counts as visible when at least a quarter of it is inside the picture and uncovered, and a person can tell that it is a note. The groups are 25 to 50 %, 50 to 75 % and more than 75 % visible. Less than a quarter is reported but not part of the gate.

**False money guidance:** no money is in view, and the app says anything except “I don't see money”.

**Unwarned number or name error:** the number of all numbers, or all names of people, places and organizations, printed on the page is the denominator. Missing ones count too. An error is unwarned when the app reads the item wrongly or leaves it out, and says no warning about that line or that part of the page.

## Who owns what in Wave 2

| Owner | Files |
|---|---|
| framing-speech-builder | `web/core/**` except `money.js` and `i18n/`, and `tests/unit/core.test.mjs`. Joins money to the engine, and asks the orchestrator for changes to what `money.js` offers |
| evaluation-builder | `web/core/money.js` with its limits and one-note logic, `tests/unit/money.test.mjs`, `tests/images.mjs`, `tests/host.mjs`, `testdata/**`, `tools/money/**`, `tools/eval/**`, `docs/MEASUREMENTS.md`, the picture checks in `CoreTest.kt` |
| privacy-release-builder | `.github/workflows/**`, Android manifest and Gradle files, `check-permissions.sh`, `Senses.kt`, `web/sw.js`, `web/manifest.webmanifest`, `docs/MODELS.md`, `docs/CREDITS.md`, new privacy and release documents |
| accessibility-evidence-builder | `web/app/**`, `web/index.html`, `web/landing.*`, `tests/web/*.spec.mjs`, Android screens, `Assistant.kt`, `MainActivity.kt`, `ScreensTest.kt`, `EntryTest.kt`, `WalkTest.kt`, issue forms, demo and test documents |
| orchestrator | `web/core/i18n/**`, README, PROGRAM, CONTRIBUTING, `docs/LIMITS.md`, `docs/CLAIMS.md`, this file, release notes, `tests/web/playwright.config.mjs`, `tools/serve.mjs`, `tools/shots.mjs`, `tools/hero.mjs`, all merges |

**First tasks**

- evaluation-builder: a picture test that understands the whole sentence. A wrong value, an extra note, a total or a missing “I think” must fail on the web and on Android. No proven claim before it exists.
- accessibility-evidence-builder: the first click, see below.

**Wave 2 acceptance list**

- A near danger still interrupts an entry label and a status line, on the web and on Android. Nothing else does, except the user. The tests for it stay green, and it is heard on a real phone, also with TalkBack.
- With TalkBack on and no voice for the chosen language, the entry label is heard whole, in Hebrew and in English. Checked by a test where possible, and by a person on a real phone.

**New words during Wave 2.** Builders do not edit `web/core/i18n`. A builder stops and sends the orchestrator the key, the English and Hebrew text, and the situation in which it is said. The orchestrator adds it in one commit on the integration branch. The builder merges that commit and goes on.

**Separate browser tests, before Wave 2.** The orchestrator does this in a commit of its own, after containment is approved. It covers the fixed port in Playwright, `tools/serve.mjs` and `tools/shots.mjs`, the reuse of a running server, and the shared files in `/tmp`. It must include a proof: two worktrees with different content run at the same time, and each one fails if it receives the other’s page.

**The first click.** With a fresh browser profile, the first click on the demo, and the first language and mode click in the app, either work or say what is loading and how to go on. Never silence.

## For the deploy step

Both are done. The owner did them by hand on 23 December 2026, and the live text was compared afterwards.

- **Release page 0.9.0:** the whole body was replaced. It is the same text as [docs/releases/0.9.0.md](releases/0.9.0.md) at commit `b449447`. It opens with the known problems, in both languages, and says that they replace the description below them.
- **Repository description:** now “Experimental aid for blind and low-vision people: reads text, names one banknote at a time, and describes some of what is around you. Images stay on the device. Hebrew and English, web and Android. Does not replace a cane or a guide dog.”

## Can 0.9.1 be published from the containment commit?

Not from that exact commit. The code is ready to build, and these are in the way:

1. **Version.** The commit still says 0.9.0 (900) in `android/app/build.gradle.kts`, in `web/app/app.js` and in `package.json`. The release job would try to create the existing `v0.9.0`. A small commit is needed that sets 0.9.1 (901).
2. **Release notes.** The job stops without `docs/releases/0.9.1.md`.
3. **The old-version warnings** on the site and in the README must change at the same moment as the file behind the download link.
4. **Branch.** The job publishes only from `main` or from a `v*` tag, and it does not check that CI passed on that commit.
5. **Signing.** The job needs the four signing secrets. It has to be signed with the same key as 0.9.0 (certificate SHA-256 `08eae43317c01ba6365cfcd6f3622de1b9c1ea240dcbcf56d62aae2f5479e101`), or phones refuse the update. First run “Build and sign, do not publish” and compare. The key needs a backup that the owner has checked.
6. **A real phone.** Install 0.9.0, update to the signed 0.9.1, and listen to every mode in Hebrew and English. Nobody has done that on a real phone.
