# What OpenEyes cannot do

**OpenEyes makes mistakes. It does not replace a cane, a guide dog, or orientation and mobility training.** Never rely on it near roads or stairs.

This page describes the current code and the website. The Android file 0.9.0 is older: it still adds up banknotes, names coins and expiry dates, gives distances in meters, and says whether stairs go up or down, whether a light is on and whether someone smiles. Do not rely on any of these.

- **It misses things.** Glass doors, thin poles, drops in the ground and things above your head are often not seen. Silence does not mean that the way is clear.
- **Distance is a rough guess.** It says only “very close”, “close by”, “some distance away” or “far away”. This is not measured or checked on any phone, and it is weaker outdoors.
- **Doors are hard.** Many are announced with “I think”.
- **Stairs:** it never says if they go up or down. It can miss stairs.
- **Handwriting** is not supported. Curved, very faint or decorated print can be misread. When print is faint, OpenEyes tells you that words may be missing.
- **Money is for one note at a time, held alone.** It does not add up money and does not check for fake notes. **It can miss a second note without a word:** when it says “I see a 50 shekel note”, that is what it noticed, not everything in the picture. Foreign notes can be taken for ours.
- **Shekel notes have hardly been tested on real photos.** We found only one real photo of current notes with a free license. The rest of what the model knows comes from official images placed in made-up scenes. Please [tell us](https://github.com/office212/openeyes/issues/new?template=wrong-description.yml) how it does with yours.
- **Coins are not named.** Too many answers were wrong. [Measurements](../tools/money/REPORT.md).
- **Expiry dates are not checked.** Packages carry several dates, and the app could name the wrong one. Read text says the printed words in order, including dates, and can misread them. For food safety, medicine and allergies, ask a person.
- **White in shade looks gray** to a camera, so OpenEyes says “white or light gray”.
- **People mode looks for faces only.** Someone who is turned away is not noticed. It never says who it is or how they feel, and has no way to know.
- **“I think” is not a guarantee.** It is said when the app notices its own doubt. It can also be wrong without noticing.

## Web and Android are not the same everywhere

| | Android app | Web |
|---|---|---|
| Vibration | yes | Android browsers only. iPhone browsers do not allow it |
| Voice control | when the phone can understand speech offline | only in browsers with on-device recognition. Otherwise the app says that it is not available |
| Buttons on the phone | volume keys | keyboard |
| Light sensor | yes | measured from the picture |
| Voice | the phone’s own. If the phone’s speech engine uses an online voice, the spoken words may reach the maker of that voice | only voices installed on the device, never network voices. If there is no Hebrew voice, the app says so and your screen reader can read the text |

## Not yet proven

Nobody who is blind has tested this version yet. That is the most important step still ahead. [Offer to test](https://github.com/office212/openeyes/issues/new/choose).
