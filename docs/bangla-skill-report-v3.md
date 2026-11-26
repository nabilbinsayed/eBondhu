# Bangladeshi Bangla skill v3.0: second test report

A second test of `bangladeshi-bangla` (repo `agent-bangla-skill`, commit `c7c1dfc`, "Release v3.0"). v3.0 was built from the first eBondhu report, so this test checks two things:
1. Did the fixes land?
2. Does the skill work on Bangla it has never seen?

## Verdict

- **On eBondhu, v3.0 is much better.** The linter now points at about 46 of the 111 strings I fixed by hand, compared with about 20 for v2. The skill also found one real problem I missed in the first pass (Dashboard "Streak" was still ধারাবাহিকতা).
- **On unseen copy, it barely generalises.**
  - I hand-checked 80 random strings from GNOME's Bangla translations and found problems in 43.
  - The linter flagged 3 of those 43 strings.
  - What it does flag is almost always right: roughly 93% across the whole files.
- **The main reason is overfitting.** Much of v3.0's new coverage is a list of the exact eBondhu terms and phrases, rather than a general check:
  - The term-drift check knows 10 terms.
  - The false-friend table has 19 rows, and the linter enforces about 5 of them.
- **`SKILL.md` and the reference files are where the skill is strong.** Reading them before the audit is what found the extra fixes and the one disputed rule.

## What was tested

| Test | Input | Purpose |
|---|---|---|
| A. Unit tests | `python3 -m unittest discover -s tests` | Repo health |
| B. In-sample re-lint | eBondhu `bn.js` before the first skill pass (606 strings), with `--i18n` | Do the v3 checks catch the 111 known fixes? |
| C. Held-out lint | GNOME Bangla translations on this machine: Disks (1,061 strings), Printers (842), GLib (446), converted to JSON and run with `--i18n` | Does it generalise to UI copy it has never seen? |
| D. Full-skill audit | Current eBondhu `bn.js`, after reading `lexicon.md` and `collocations.md` as §4 now requires | Does the whole skill find anything still left? |

## A. Unit tests

All 26 tests pass, and the eval harness smoke test passes too.

## B. In-sample: eBondhu before the first pass

| | v2 (first test) | v3.0 |
|---|---|---|
| Lint findings | 6 errors | 5 errors, 10 warnings |
| Fixed strings the linter points at by line | 5 | 11 |
| Fixed strings inside a flagged term-drift group (the group is flagged, not each line) | 0 | 23 |
| Fixed strings implied by the তুমি count (not listed by line) | ~15 | ~12 |
| Rough total of the 111 fixes the linter leads you to | ~20 (18%) | ~46 (41%) |

**New checks that fired correctly:**
- `I18N_TERM_DRIFT` for focus, check-in, term, streak and mood.
- `SYNTAX_BROKEN_SOV` on "সব তথ্য থাকে আপনার নিজের ডিভাইসে".
- `LEX_STIFF_UX` for বসে যাবে, চৌকো বোতাম and সাজানো হচ্ছে.
- `SLOP_CHATBOT_FLUFF` for শুরু করা যাক.
- The em-dash false positives are gone, because `--i18n` now ignores the English keys.

### Status of my five recommendations from the first report

| Recommendation | v3.0 status |
|---|---|
| i18n mode that reads only the Bangla values | **Done.** It works, and `bn-lint-ignore` works inside it too. |
| Check for one term translated several ways | **Partial.** `I18N_TERM_GROUPS` is a hand-written list of the 10 eBondhu terms, not a check that discovers terms. On GNOME it fired only for "update", because that term is on the list. |
| List of misleading pairs (false friends) | **Partial.** All 19 are in `lexicon.md` §7. The linter enforces about 5. These still pass the linter: পেছনে, পরেরটি, বাদ দিন, সুর, ৭-এর বেশি, চলে গেছেন, গোপনীয়তার সাথে, শুরু থেকেই ব্যক্তিগত. গাঢ়/হালকা and স্বয়ংক্রিয় are caught only when the file also uses the other word. |
| Article check per string | **Not done.** Still one density measure over the whole file, so "একটি ট্র্যাকারে লিখুন"-type strings are still missed. |
| List every line for `HONORIFIC_MIX` | **Not done.** Still reports only the first hit (`hits[0]`). On the old eBondhu file that hit is the meditation line, the one place তুমি is correct. |
| (Also suggested) time and numeral guidance | **Done in `SKILL.md`** (§1.4 override for apps that format numbers themselves, the time-of-day table). `TIME_HALF_TRANSLATED` exists but couldn't be exercised, because eBondhu's times come from code. |

## C. Held-out: GNOME Bangla translations

These are real, hand-made translations of desktop UI. Many show Indian Bangla (West Bengal) influence and older spelling, which makes them a good stress test for a Bangladeshi-Bangla linter.

| File | Strings | Errors | Warnings | Top rules |
|---|---|---|---|---|
| Disks | 1,061 | 23 | 8 | `ORTHO_PRE1992` (ডাটা) ×12, `ORTHO_OPOR` ×6, `PUNCT_EM_DASH` ×5 |
| Printers | 842 | 30 | 17 | `LEX_STIFF_UX` (উপলব্ধ) ×17, `ORTHO_OPOR` ×15, `ORTHO_PRE1992` (শ্রেণী) ×12 |
| GLib | 446 | 4 | 4 | `ORTHO_OPOR`, `ORTHO_PRE1992`, `LEX_STIFF_UX` |

**Precision is high, about 93%.** I checked the flags by hand:
- **Correct:** ডাটা→ডেটা, শ্রেণী→শ্রেণি, উপলব্ধ, পুনরায় চেষ্টা, the mixed Unicode nukta, the ASCII period, the "update" drift, and `HONORIFIC_MIX` on "বের করে দাও" (a তুমি-form Eject button in an আপনি app; a good catch).
- **Debatable:** the 5 em-dashes are window-title separators (`%s — ডিস্ক ইউটিলিটি`), not prose.

**Recall is low.** I drew 40 random strings from Disks and 40 from Printers (seed 7). I judged them before looking at the linter output, then linted only those 80 strings:

| | Disks | Printers | Total |
|---|---|---|---|
| Strings with a real problem (my audit) | 21 | 22 | 43 |
| Flagged by the linter | 2 (one is a file-level nukta flag) | 1 | 3 |
| Recall | ~10% | ~5% | **~7%** |

**What the linter missed, by type:**
- **Wrong meaning (13):** "format" rendered as "delete", Settings as বৈশিষ্ট্যাবলী ("features"), retrieved as restored, feeder as "fill", plus strings copied from the wrong source string. No style linter can catch these; only reading the English beside the Bangla can.
- **Stiff or bureaucratic (≈15):** উল্লিখিত, নিম্নলিখিত, সংশ্লিষ্ট, অনুগ্রহ করে, নিশ্চিতরূপে … ইচ্ছুক, প্রক্রিয়ারত, অনুসন্ধান করা হচ্ছে, কর্ম, বিশিষ্ট, দূরবর্তী. None are in the linter lists. অনুসন্ধান and অনুগ্রহ করে appear in the reference files, but not as UI bans.
- **West Bengal markers (3):** নীচে, -গুলি, অবধি, বাঁদিক. `LEX_WB_BLEED` covers food and civic words (জল, নুন) but not these UI-frequent forms.
- **Buttons written as future passives (3):** "ডিফল্ট প্রিন্টার রূপে চিহ্নিত করা হবে" for *Set Default Printer*, "মুছে ফেলা হবে" for *Delete selected jobs*. This pattern can be detected in i18n mode: a short key with no full stop whose value ends in হবে.
- **Purist coinages (4):** প্রতিবিম্ব (Mirror), ভূদৃশ্য (Landscape), পরিচয়-পংক্তি (Passphrase), গোপন for Hidden.
- **Spelling (8):** ধরণ→ধরন, স্কীম→স্কিম, নিরূপন→নিরূপণ, ডাটাবেস (`ORTHO_PRE1992` only matches the exact word ডাটা), and typos (দক্খতা, ক্যলিব্রেসন, নতু, নির্বচিত, ফ্যাগ).
  - The linter has an `ORTHO_KONO` rule but missed "কোন পার্টিশন নেই" in the full Disks file.
- **Article bleed (1):** "একটি ত্রুটি হয়েছে", again because the check is per file.

## D. Full-skill audit of the current eBondhu copy

After reading `lexicon.md` and `collocations.md`, the linter (with `--i18n --strict`) and the references together found:

| Finding | Source | Action |
|---|---|---|
| Dashboard "Streak" was still ধারাবাহিকতা | `I18N_TERM_DRIFT` (new in v3) | **Fixed** → টানা. A real miss from my first pass. |
| "ডায়েরিসহ একটি zip" | §3.4 article bleed (found by reading) | **Fixed** → zip ফাইল |
| "WebDAV সমর্থিত" | lexicon §2 spirit, stiff | **Fixed** → WebDAV চলে এমন |
| Meditation: তুমি addressed to a loved one | `HONORIFIC_MIX` | **Kept**, marked `bn-lint-ignore` (new §1.2 exception). Works. |
| "Breath Focus" → শ্বাসে মনোযোগ | `I18N_TERM_DRIFT` focus | **Kept**, marked `bn-lint-ignore`. Here it means attention, not the Focus feature. This is a sense-collision false positive in the term-drift check. |
| অগ্রগতি (7 uses) | lexicon §2: avoid in UX, use উন্নতি / প্রোগ্রেস | **Not changed. I think this rule is wrong for this case:** উন্নতি means *improvement* (wrong for "Update progress" on a goal), and প্রোগ্রেস is the Banglish §3.2 warns against. অগ্রগতি is natural in Bangladeshi app UI. |

**Result:** `--i18n --strict` gives 0 errors and 0 warnings. eBondhu lint and tests pass. Committed as `c5bf7ca` and pushed to main.

## Suggestions, in priority order

1. **Build a held-out benchmark and use it as a regression test.**
   - The GNOME `bn` `.mo` files under `/usr/share/locale/bn/LC_MESSAGES/` are free, real and messy. The 80-string sample in the appendix could seed a labelled set.
   - Tracking recall there would stop the linter fitting only to eBondhu.
2. **Make term drift discover terms instead of using a list.**
   - For each English word that appears in 3 or more keys, collect the Bangla words aligned with it and flag splits.
   - Keep the curated list as a fallback, and let `bn-lint-ignore` or a per-key sense tag handle collisions like "Breath Focus".
3. **Use the keys in i18n mode.** Each pair gives (English, Bangla), which allows:
   - Key-conditional false-friend checks for all 19 lexicon §7 rows (Back→পেছনে, Forget→বাদ দিন, tone→সুর, `\d+\+`→বেশি, Moved to→চলে গেছেন).
   - A button-mood check: a short key without a full stop whose value ends in হবে.
   - A per-string article check: একটি/একটা in a value whose key has no "one".
4. **List every `HONORIFIC_MIX` line,** not just `hits[0]`.
5. **Grow the word lists from the held-out misses:**
   - Stiff: উল্লিখিত, নিম্নলিখিত, সংশ্লিষ্ট, নিশ্চিতরূপে, ইচ্ছুক, প্রক্রিয়ারত, বিশিষ্ট, অনুসন্ধান করা হচ্ছে, কর্ম (for jobs).
   - West Bengal: নীচে, -গুলি, অবধি, বাঁদিক.
   - Purist: প্রতিবিম্ব, ভূদৃশ্য, পরিচয়-পংক্তি.
   - Spelling: ধরণ→ধরন, স্কীম→স্কিম, and match ডাটা as a stem (ডাটাবেস).
6. **Exempt window-title separators** (`%s — App`) from `PUNCT_EM_DASH`.
7. **Revisit the অগ্রগতি rule:** allow it in `product-ux` for progress toward a goal.

## Appendix: the held-out sample, string by string

"Linter" is what v3.0 flagged on that string. "—" in the Problem column means I found nothing wrong.

### Disks (gnome-disk-utility)

| # | English | Bangla | Problem (my audit) | Linter |
|---|---|---|---|---|
| 0 | FAT16 <32M (0x04) | FAT16 <32M (0x04) | — | — |
| 1 | raid | raid | — | — |
| 2 | Container for Logical Partitions | লজিকাল পার্টিশনের ধারণ করে  | Meaning: Broken grammar; says "holds of logical partitions". | — |
| 3 | Hibernation (0x84) | Hibernation (0x84) | — | — |
| 4 | Remember passphrase until you _log out | লগ-আউট করা অবধি পরিচয় পংক্তি মনে রাখা হবে (_l) | Stiff + purist: অবধি (West Bengal), পরিচয় পংক্তি for passphrase → পাসফ্রেজ. | UNICODE_MIXED_NUKTA (file-level, not this string) |
| 5 | Apple RAID Partition (Offline) | Apple RAID পার্টিশন (অফলাইন) | — | — |
| 6 | Average efficiency of the disk | গড় ডিস্ক দক্খতা: | Spelling: দক্খতা → দক্ষতা. | — |
| 7 | USB, FireWire and other peripherals | ইউএসবি, ফায়ারওয়্যার এবং অন্যান্য পেরিফেরাল | Script bucket: USB should stay USB (Bucket 1), not ইউএসবি; এবং → আর in a UI list. | — |
| 8 | Number of attempts to calibrate the device | যত বার ক্যলিব্রেসন করতে পুনঃপ্রচেষ্টা করা হয়েছে | Spelling + stiff: ক্যলিব্রেসন misspelt; পুনঃপ্রচেষ্টা is stiff. | — |
| 9 | Blank MRW Disc | ফাঁকা MRW ডিস্ক | — | — |
| 10 | FreeBSD Vinum Partition | FreeBSD পার্টিশন মুছে ফেলা হচ্ছে | Meaning: Says "deleting FreeBSD partition". | — |
| 11 | Partitioning Scheme | MBR পার্টিশন স্কীম | Meaning + spelling: Adds MBR, which is not in the source; স্কীম → স্কিম. | — |
| 12 | Are you sure you want to format the drive? | আপনি কি নিশ্চিতরূপে ডিভাইসটি মুছে ফেলতে ইচ্ছুক? | Meaning + stiff: "Format" became "delete"; নিশ্চিতরূপে … ইচ্ছুক is stiff. | — |
| 13 | _Name: | নাম: (_N) | — | — |
| 14 | Name | নাম | — | — |
| 15 | Drives with multiple I/O paths | একাধিক I/O পাথসহ ড্রাইভ | — | — |
| 16 | An error occurred while performing an operation on "%s" (%s): %s | "%s" (%s) এর উপর কাজ করার সময় একটি ত্রুটি হয়েছে: %s | Spelling + article: এর উপর → -এর ওপর; একটি ত্রুটি is article bleed. | ORTHO_OPOR (WARN) |
| 17 | Blank DVD+RW Disc | ফাঁকা DVD+RW ডিস্ক | — | — |
| 18 | Linux LVM (0x8e) | Linux LVM (0x8e) | — | — |
| 19 | Running | চলছে | — | — |
| 20 | Average Read Rate: | গড় পড়ার হার: | — | — |
| 21 | Erase or partition the array | RAID অ্যারেটি কে মেরামত করা শুরু করে | Meaning: Says "starts repairing the array". | — |
| 22 | Blank HD DVD Disc | ফাঁকা HD DVD ডিস্ক | — | — |
| 23 | Number of power-on events | যত বার ডিস্ক টি আরম্ভ করা হয়েছে | Stiff + spacing: আরম্ভ is stiff; "ডিস্ক টি" has a broken classifier. | — |
| 24 | Label: | লেবেল: | — | — |
| 25 | Are you sure you want to format the volume? | আপনি কি নিশ্চিতরূপে ডিভাইসটি মুছে ফেলতে ইচ্ছুক? | Meaning + stiff: Same as #12: format → delete. | — |
| 26 | Unable to spawn ssh program: %s | ফরম্যাট করতে ব্যর্থ %s | Meaning: Says "failed to format", unrelated to ssh. | — |
| 27 | Overall Assessment: | সম্পূর্ণ নিরূপন: | Spelling + stiff: নিরূপন → নিরূপণ; better as সার্বিক অবস্থা. | — |
| 28 | Change partition type, label and flags | পার্টিশন ধরণ, লেবেল এবং ফ্যাগ পরিবর্তন করুন | Spelling: ধরণ → ধরন; ফ্যাগ typo; এবং in a UI list. | — |
| 29 | Edit Vol_ume Name | ভলিউম নাম সম্পাদনা করুন (_u) | — | — |
| 30 | RAID-1 | RAID-1 | — | — |
| 31 | Mirror (RAID-1) | মিরর (RAID-1) | — | — |
| 32 | Array _Size: | অ্যারের মাপ(_S):  | — | — |
| 33 | Partition Flags: | পার্টিশন ফ্যাগ: | Spelling: ফ্যাগ typo. | — |
| 34 | Passphrase can't be empty | পরিচয়-পংক্তি ফাঁকা নেই | Meaning + purist: Says "is not empty"; পরিচয়-পংক্তি is purist. | — |
| 35 | Hidden FAT12 (0x11) | গোপন FAT12 (0x11) | Word choice: গোপন (secret) for Hidden → লুকানো. | — |
| 36 | Apple TV Recovery Partition | Apple RAID পার্টিশন | Meaning: Says Apple RAID, not Apple TV recovery. | — |
| 37 | Edit Filesystem _Label | ফাইল-সিস্টেমের লেবেল | Meaning: Missing the verb Edit. | — |
| 38 | Apple Partition Table | Apple পার্টিশন টেবিল | — | — |
| 39 | Offline Seek Performance | অফ-লাইন সিক কার্য়-সম্পাদন | Unicode + stiff: কার্য়-সম্পাদন has a broken য়; stiff. | — |

### Printers (system-config-printer)

| # | English | Bangla | Problem (my audit) | Linter |
|---|---|---|---|---|
| 0 | Choose Device | ডিভাইস নির্বাচন করুন | — | — |
| 1 | High Quality Grayscale | উচ্চ মানের গ্রেস্কেল | — | — |
| 2 | OpenPrinting | OpenPrinting | — | — |
| 3 | Color | রঙ | — | — |
| 4 | Resolution, quality, ink type, media type | রেসোলিউশন, গুণমান, কালির ধরন, মিডিয়ার ধরন | — | — |
| 5 | CUPS server error | CUPS সার্ভারের সমস্যা | — | — |
| 6 | Select printer from database | ডাটাবেস থেকে প্রিন্টার নির্বাচন করুন | Spelling: ডাটাবেস → ডেটাবেস. The rule only matches the exact word ডাটা. | — |
| 7 | Ink empty | কালি নেই | — | — |
| 8 | Scaling: | মাপ পরিবর্তন: | — | — |
| 9 | Tray 1 | ট্রে ১ | — | — |
| 10 | Debug logging enabled. | ডিবাগ লগের ব্যবস্থা সক্রিয় করা হয়েছে। | Stiff passive: লগের ব্যবস্থা সক্রিয় করা হয়েছে is wordy. | — |
| 11 | Borderless | বর্ডারবিহীন | — | — |
| 12 | Set Default Printer | ডিফল্ট প্রিন্টার রূপে চিহ্নিত করা হবে | Button mood + stiff: A button rendered as a future passive ("will be marked"); রূপে চিহ্নিত is stiff. | — |
| 13 | The reason given is: '%s'. | উল্লিখিত কারণ: '%s'. | Stiff + punctuation: উল্লিখিত is stiff; ASCII period. | — |
| 14 | Delete selected jobs | নির্বচিত কাজ মুছে ফেলা হবে | Button mood + spelling: Future passive for a button; নির্বচিত typo. | — |
| 15 | Mirror | প্রতিবিম্ব | Purist: প্রতিবিম্ব for Mirror → মিরর. | — |
| 16 | Bind (right) | বাঁধাই (ডানদিকে) | — | — |
| 17 | Reverse landscape (270 degrees) | বিপরীত ভূদৃশ্য (২৭০ ডিগ্রি) | Purist calque: ভূদৃশ্য for landscape orientation → ল্যান্ডস্কেপ. | — |
| 18 | Yes, I accept this license | হ্যাঁ, লাইসেন্স অনুযায়ী আমি সম্মত | — | — |
| 19 | Accepting jobs | কর্ম গ্রহণ করা হচ্ছে | Stiff: কর্ম for print jobs → প্রিন্টের কাজ. | — |
| 20 | Searching | অনুসন্ধান করা হচ্ছে | Stiff: অনুসন্ধান করা হচ্ছে → খোঁজা হচ্ছে. | — |
| 21 | A6 with tear-off tab | টিয়ার-অফ ট্যাব বিশিষ্ট A6 | Stiff: বিশিষ্ট. | — |
| 22 | Support: | সমর্থন: | — | — |
| 23 | Do you want to set this as the system-wide default printer? | সমগ্র সিস্টেমের জন্য এই প্রিন্টারটিকে ডিফল্ট প্রিন্টার রূপে চিহ্নিত করা হবে কি? | Stiff passive: The question is a future passive. | — |
| 24 | Printer added | প্রিন্টার যোগ করা হয়েছে | — | — |
| 25 | Top to bottom, right to left | উপর থেকে নীচে, ডানদিক থেকে বাঁদিক | West Bengal: নীচে → নিচে; বাঁদিক; উপর. | ORTHO_OPOR (WARN) |
| 26 | Remote Address | দূরবর্তী ঠিকানা | Stiff: দূরবর্তী → রিমোট. | — |
| 27 | Output order: | প্রিন্টের অনুক্রম: | — | — |
| 28 | processing / pending:   %d / %d | প্রক্রিয়ারত / অপেক্ষারত:   %d / %d | Stiff: প্রক্রিয়ারত. | — |
| 29 | Installable Options | ইনস্টল করার যোগ্য বিকল্প | — | — |
| 30 | Print Density | প্রিন্ট ঘনত্ব | — | — |
| 31 | Settings | বৈশিষ্ট্যাবলী | Meaning: বৈশিষ্ট্যাবলী means "features"; Settings is সেটিংস. | — |
| 32 | Please select the device you want to use from the list below. If it does not app | অনুগ্রহ করে, ব্যবহারের উদ্দেশ্যে সংশ্লিষ্ট ডিভাইসটি নিম্নলিখিত তালিকা থেকে নির্বাচন করুন।  | Bureaucratic: অনুগ্রহ করে … ব্যবহারের উদ্দেশ্যে সংশ্লিষ্ট … নিম্নলিখিত. | — |
| 33 | Marker levels are not reported for this printer. | এই প্রিন্টারের মধ্যে উপস্থিত মার্কারের মাত্রা উল্লিখিত হয়নি। | Stiff: উপস্থিত … উল্লিখিত হয়নি. | — |
| 34 | Human-readable location such as "Lab 1" | সাধারণ রূপে পাঠযোগ্য অবস্থানের নাম যেমন "Lab 1" | Calque: সাধারণ রূপে পাঠযোগ্য. | — |
| 35 | Errors are listed below: | ত্রুটিগুলি নীচে উল্লিখিত হয়েছে: | West Bengal + stiff: -গুলি → -গুলো; নীচে; উল্লিখিত. | — |
| 36 | Daytime | দিনের বেলা | — | — |
| 37 | Use the new PPD (Postscript Printer Description) as is. | নতু PPD (Postscript Printer Description) মূল অবস্থায় ব্যবহার করুন। | Spelling: নতু → নতুন. | — |
| 38 | retrieved | পুনরুদ্ধার করা হয়েছে | Meaning: পুনরুদ্ধার means restored; the source means retrieved. | — |
| 39 | Envelope feeder | খাম পূরণ ব্যবস্থা | Meaning: খাম পূরণ ব্যবস্থা ("fill") for envelope feeder. | — |

## Files used

- Linted copies and results: `/tmp/claude-1000/-mnt-Work-Own-Programs-eBondhu--claude-worktrees-ebondhu-product-salvage-f6e036/46b86ae0-7496-4fd3-a774-e6775caa7c98/scratchpad/v3/` (`bn_before.js`, `lint_*.txt`, `*.bn.json`, `sample_*.json`).
