# Bangladeshi Bangla skill: test report on eBondhu

A record of one real run of the `bangladeshi-bangla` skill. It covers the Bangla UI copy of eBondhu (`src/lib/bn.js`, 606 strings) and the code changes the copy needed. The change is commit `34d5c5e` on main.

## How the skill was used

- **Contract (§1):** register `product-ux`, honorific locked to আপনি, 2nd person with `আমি` for the Bondhu mascot.
  - **Numerals:** I kept the app's Bangla digits. This deliberately goes against the skill's default; see the findings below.
- **Loaded:** `SKILL.md` and the linter (`scripts/lint_bangla.py --register product-ux --honorific apni`).
- **Not opened:** the five reference files (`lexicon.md`, `collocations.md`, `orthography.md`, `anti-claudish.md`, `registers.md`).
  - Everything below therefore tests `SKILL.md` plus the linter, not the reference files.
  - Some issues I found by reading may already be listed in them.
- **Order:** I ran the linter first, then read all 606 strings against the §1 to §3 rules, rewrote them, and re-ran the linter until only the one accepted exception was left.

## Numbers

| | |
|---|---|
| Strings changed | 111 of 606 |
| Caught by the linter | 5 strings (4 distinct problems). The honorific error pointed at a single line, but its count (তুমি ×18) is what led me to the 15 Bondhu and insight strings, which are listed under "reading" in the table. |
| Found by reading with the skill's rules | 106 strings |
| Linter errors before → after | 6 → 1 (accepted exception) |
| Honorific count (linter) | আপনি 161 / তুমি 18 → আপনি 174 / তুমি 4 |

**Changes by category** (one string can fall in more than one):

| Category | Strings |
|---|---|
| Honorific lock (§1.2) | 15 |
| Terminology consistency | 32 |
| Calque / translationese (§3.6) | 16 |
| Stiff or purist wording → everyday word (§2, §3.2, §3.9) | 12 |
| Word order: verb-final, no pre-noun pile-up (§3.3, §3.7) | 3 |
| Article bleed: একটি (§3.4) | 6 |
| Meaning or accuracy fix | 16 |
| Punctuation: em-dash (§3.10) | 2 |
| Naturalness / clarity (judgment, guided by §3) | 31 |

## What the linter caught

| Rule | Where | Verdict |
|---|---|---|
| `SLOP_CLAUDISH_CALQUE` শান্ত খাতা | Welcome headline | Correct. A real calque. |
| `LEX_STIFF_UX` বিনামূল্যে ×2 | Welcome, About | Correct. |
| `PUNCT_EM_DASH` ×2 | Meditation scripts | **False positive in an i18n file.** The dash was in the English key, not the Bangla value. I fixed the English source anyway. |
| `HONORIFIC_MIX` তুমি ×18 | Bondhu lines, Dashboard insights, one meditation line | Correct for 15 strings, the most valuable catch of the run. **One false positive is left:** "May you be safe…" in the loving-kindness meditation is said to a loved one you are picturing, so তুমি is right there. |

## What the linter missed

These came from reading the copy against the `SKILL.md` rules. They are the gaps worth closing in the linter:

1. **One English term, several Bangla words (the largest class).**
   - **Examples:** Focus was both মনোযোগ and ফোকাস; Check-in was both আজকের অবস্থা and চেক-ইন; Term was both সেমিস্টার and টার্ম; Streak was both ধারাবাহিকতা and টানা; Update was both হালনাগাদ and আপডেট.
   - **Suggestion:** in a key → value i18n file, the linter could group values by a repeated English word in the keys and flag differing renderings.
2. **Verb not at the end (§3.3),** e.g. "সব তথ্য থাকে আপনার নিজের ডিভাইসে".
   - **Suggestion:** a heuristic for a finite verb followed by a locative or object phrase before `।`.
3. **Meaning errors no rule covers:**
   - "চলে গেছেন" reads as "passed away".
   - ধারাবাহিকতা means "consistency", not "streak".
   - "7+" became "more than 7".
   - মেজাজ for mood suggests temper.
   - বাদ দিন means skip, not remove.
   - সুর means melody, not tone.
   - **Suggestion:** these would fit a "false friends" list in `lexicon.md`, if it doesn't already have one.
4. **Spoken-register words in UI:** বসে যাবে (×4), সাজানো হচ্ছে, চৌকো বোতাম.
5. **Chatbot-ish openers in labels:** শুরু করা যাক.
   - The §3.10 opener ban could cover "let's…" forms in labels too.
6. **Times:** Intl `bn-BD` gives "৮:০০ AM". Bangladeshi usage is "সকাল ৮:০০".
   - The skill gives no guidance on times. I added a shared clock helper (রাত / ভোর / সকাল / দুপুর / বিকেল / সন্ধ্যা).
7. **Units that break with Bangla number formatting:** the unit "টি" rendered as "১০ টি".

## Where the skill helped most

- **The contract step (§1)** made the তুমি/আপনি split obvious and gave a clear rule for fixing it. Without it the mascot lines would likely have stayed তুমি.
- **The three buckets (§2)** gave clear permission to use ফোকাস, চেক-ইন, ডার্ক/লাইট, ফ্রি, অটো ব্যাকআপ and ভার্সন instead of purist coinages, while keeping JSON, CORS, WebDAV and Google Calendar in English.
- **§3.4 and §3.6** (article bleed, calques) were easy to apply line by line and caught most of the "translated" feel.

## Where the skill and the project disagreed

- **Numerals:** §1.4 defaults `product-ux` to English digits.
  - eBondhu formats every number through `Intl.NumberFormat('bn-BD')`, so counts, dates and stats are already Bangla digits.
  - Switching only the hand-written strings would have mixed both systems on one screen, which §1.4 itself forbids. I kept Bangla digits.
  - **Suggestion:** say "follow the numeral system the app already renders" when numbers come from Intl.
- **Quoted speech:** the honorific lock has no exception for speech addressed to someone other than the reader, such as the meditation line.
- **i18n files:** the linter reads English keys as content. A mode that lints only the values of `'en': 'bn'` pairs would remove both em-dash false positives.

## Left as they were (on purpose)

- **Kept:** ঐচ্ছিক, সম্পাদনা (vs এডিট) and শুভ সকাল. All are natural; changing them would go against the Minimal-Touch Law (§3.1).
- **Not translated:** Google Calendar's own setting names in the calendar steps ("Settings for my calendars", "Secret address in iCal format"). People have to find those exact English labels on Google's site.

## Code changes that came with the copy

- `src/lib/prefs.jsx`: a new `clock()` helper. In Bangla it gives "সকাল ৮:০০"; in English, 24-hour time.
- `Shell.jsx`, `Settings.jsx` and `schedule.jsx` now use `clock()`. The sync chip used to ignore the app language.
- `src/tools/meditationScripts.js`: removed the em-dashes from the English source.
- `app.css`: the schedule time column went from 64 to 72 px to fit "বিকেল ৩:৩০".

## Every change

Categories: H honorific, T terminology, C calque, S stiff→everyday, W word order, A article, M meaning, P punctuation, N naturalness.

| # | English | Before | After | Cat. | Found by | Note |
|---|---|---|---|---|---|---|
| 1 | Back | পেছনে | ফিরে যান | N | reading | পেছনে is a place ("behind"), not an action. A button needs an imperative. |
| 2 | Next | পরেরটি | পরবর্তী | N | reading | পরেরটি means "the next one" (a noun). The button needs a label, not a noun. |
| 3 | Previous | আগেরটি | আগের | N | reading | Pairs with পরবর্তী. |
| 4 | A quiet ledger for your study and your days | আপনার পড়াশোনা আর দিনগুলোর একটা শান্ত খাতা | পড়াশোনা আর প্রতিদিনের হিসাব, এক জায়গায় | C | linter | Flagged SLOP_CLAUDISH_CALQUE. "Quiet ledger" was translated literally; now says what the app does. |
| 5 | Track what matters to you, see your progress week by week. Everything stays on your devices. Free, no account. | যা আপনার কাছে জরুরি তা লিখে রাখুন, সপ্তাহে সপ্তাহে অগ্রগতি দেখুন। সব তথ্য থাকে আপনার নিজের ডিভাইসে। বিনামূল্যে, কোনো অ্যাকাউন্ট লাগে না। | যা আপনার কাছে জরুরি, তার হিসাব রাখুন আর সপ্তাহে সপ্তাহে অগ্রগতি দেখুন। সব তথ্য আপনার নিজের ডিভাইসেই থাকে। ফ্রি, কোনো অ্যাকাউন্ট লাগে না। | S, W | linter + reading | বিনামূল্যে flagged LEX_STIFF_UX. The linter did not catch the verb-medial "থাকে আপনার নিজের ডিভাইসে"; I moved the verb to the end. |
| 6 | Done or not, each day | প্রতিদিন, হয়েছে কি হয়নি | প্রতিদিন: হয়েছে কি হয়নি | N | reading | A colon reads more cleanly than the comma split. |
| 7 | Start empty | খালি দিয়ে শুরু করুন | কিছু না নিয়ে শুরু করুন | C | reading | "খালি দিয়ে শুরু" was a literal "start with empty". |
| 8 | Practice problems | অনুশীলনের অঙ্ক | প্র্যাকটিস প্রবলেম | S, M | reading | অনুশীলনের অঙ্ক means math exercises only. CSE students say প্র্যাকটিস প্রবলেম (Bucket 2). |
| 9 | problems | টি | প্রবলেম | M | reading | The unit টি rendered as "১০ টি" with a space after the number. Now a real unit word. |
| 10 | Hi, I’m Bondhu. I’ll keep your ledger with you. | হ্যালো, আমি বন্ধু। তোমার খাতাটা আমি তোমার সাথে রাখব। | হ্যালো, আমি বন্ধু। আপনার প্রতিদিনের হিসাব রাখতে আমি সাথে আছি। | H, C | reading | তুমি → আপনি. "Keep your ledger with you" was also literal. |
| 11 | Looking back at this day. You can still fill in what you did. | এই দিনটায় ফিরে দেখছ। কী কী করেছিলে, এখনো লিখে রাখতে পারো। | এই দিনটা ফিরে দেখছেন। কী কী করেছিলেন, এখনো লিখে রাখতে পারেন। | H | reading |  |
| 12 | Rough day? Go easy on yourself. Even one small thing counts. | দিনটা কঠিন যাচ্ছে? নিজের প্রতি একটু নরম হও। ছোট একটা কাজও গোনায় ধরে। | দিনটা কঠিন যাচ্ছে? নিজের ওপর চাপ নেবেন না। ছোট একটা কাজ করলেও সেটা হিসাবে আসে। | H, M | reading | "গোনায় ধরে" is not idiomatic. Rewrote the line. |
| 13 | Everything for today is done. Well earned. | আজকের সব কাজ শেষ। দারুণ, এটা তোমার প্রাপ্য। | আজকের সব কাজ শেষ। এই বিশ্রামটা আপনার প্রাপ্য। | H, C | reading | "Well earned" was rendered literally ("দারুণ, এটা তোমার প্রাপ্য"). |
| 14 | Good morning. Add a tracker and I’ll keep count with you. | শুভ সকাল। একটা ট্র্যাকার যোগ করো, আমি তোমার সাথে হিসাব রাখব। | শুভ সকাল। একটা ট্র্যাকার যোগ করুন, আমি আপনার সাথে হিসাব রাখব। | H | reading |  |
| 15 | {n} things on today’s list. Start with the easiest one. | আজকের তালিকায় {n}টি কাজ। সবচেয়ে সহজটা দিয়ে শুরু করো। | আজকের তালিকায় {n}টি কাজ। সবচেয়ে সহজটা দিয়ে শুরু করুন। | H | reading |  |
| 16 | Add a tracker and I’ll keep count with you. | একটা ট্র্যাকার যোগ করো, আমি তোমার সাথে হিসাব রাখব। | একটা ট্র্যাকার যোগ করুন, আমি আপনার সাথে হিসাব রাখব। | H | reading |  |
| 17 | Evening. Still time for one or two of today’s things. | সন্ধ্যা হলো। আজকের এক-দুটো কাজের সময় এখনো আছে। | সন্ধ্যা হয়ে গেছে। আজকের এক-দুটো কাজ করার সময় এখনো আছে। | H, N | reading | Also সন্ধ্যা হলো → সন্ধ্যা হয়ে গেছে. |
| 18 | Evening. A few lines in the journal before bed? | সন্ধ্যা হলো। ঘুমানোর আগে ডায়েরিতে কয়েক লাইন? | সন্ধ্যা হয়ে গেছে। ঘুমানোর আগে ডায়েরিতে কয়েক লাইন লিখবেন? | H, C | reading | The English verbless question "A few lines…?" was copied; added the verb লিখবেন. |
| 19 | Nothing to track yet | এখনো কিছু ট্র্যাক করা হচ্ছে না | এখনো কোনো ট্র্যাকার নেই | N | reading | A wordy passive ("কিছু ট্র্যাক করা হচ্ছে না") → a plain statement. |
| 20 | Not scheduled today | আজ নির্ধারিত নয় | আজ এটার দিন নয় | S | reading | নির্ধারিত নয় is bureaucratic for a habit app. |
| 21 | Check-in | আজকের অবস্থা | চেক-ইন | T | reading | Check-in appeared as both আজকের অবস্থা and চেক-ইন on the same screen. |
| 22 | Focus | মনোযোগ | ফোকাস | T | reading | Focus appeared as both মনোযোগ and ফোকাস. Picked ফোকাস to match the timer and sessions. |
| 23 | Due soon | শিগগিরই জমা | সামনের ডেডলাইন | C, T | reading | "শিগগিরই জমা" was a literal "Due soon". Now matches the ডেডলাইন term. |
| 24 | Nothing due in the next 7 days | আগামী ৭ দিনে কিছু জমা নেই | আগামী ৭ দিনে কোনো ডেডলাইন নেই | T | reading |  |
| 25 | Each square is a day | প্রতিটি ঘর একটি দিন | প্রতিটি ঘর এক দিন | A | reading | একটি দিন → এক দিন. |
| 26 | Anything you want to do regularly. Each one keeps its own streak and history. | নিয়মিত যা করতে চান। প্রতিটির নিজস্ব ধারাবাহিকতা আর ইতিহাস থাকে। | নিয়মিত যা করতে চান। প্রতিটির টানা দিনের হিসাব আর ইতিহাস আলাদা থাকে। | N, T | reading | নিজস্ব ধারাবাহিকতা → টানা দিনের হিসাব, to match "{n}-day streak" = টানা {n} দিন. |
| 27 | Archived | আর্কাইভ | আর্কাইভ করা | N | reading | A state label (আর্কাইভ করা), not a noun. |
| 28 | Current streak | চলতি ধারাবাহিকতা | এখন টানা | T, M | reading | ধারাবাহিকতা means "consistency", not "streak". Aligned to টানা. |
| 29 | Best streak | সেরা ধারাবাহিকতা | সবচেয়ে বেশি টানা | T, M | reading | Same as above. |
| 30 | Done, last 30 days | গত ৩০ দিনে সম্পন্ন | গত ৩০ দিনে হয়েছে | S | reading | সম্পন্ন → হয়েছে. |
| 31 | Days logged | লেখা দিন | যত দিন লিখেছেন | N | reading | "লেখা দিন" was ambiguous. |
| 32 | Focus this week | এই সপ্তাহে মনোযোগ | এই সপ্তাহে ফোকাস | T | reading |  |
| 33 | Add your courses to tag focus sessions, deadlines and marks, and to work out your GPA. | কোর্সগুলো যোগ করুন, তাহলে মনোযোগের সময়, ডেডলাইন আর নম্বর বিষয় ধরে রাখা যাবে, জিপিএ-ও হিসাব হবে। | কোর্স যোগ করলে ফোকাস সেশন, ডেডলাইন আর নম্বর কোর্স ধরে রাখা যাবে, জিপিএ-ও হিসাব হবে। | T, N | reading |  |
| 34 | Term | সেমিস্টার | টার্ম | T, M | reading | Term was সেমিস্টার here but টার্ম everywhere else. CUET uses Level/Term. |
| 35 | Spring 2026 | বসন্ত ২০২৬ | লেভেল ২ টার্ম ১ | M | reading | The placeholder "বসন্ত ২০২৬" was the season, translated literally. Now a CUET-style term. |
| 36 | Bigger things with a finish line. Link a goal to a tracker or to focus time and it fills up on its own. | বড় কাজ, যার একটা শেষ আছে। লক্ষ্যকে কোনো ট্র্যাকার বা মনোযোগের সময়ের সাথে জুড়ে দিলে নিজে থেকেই পূর্ণ হতে থাকবে। | নির্দিষ্ট সময়ের মধ্যে শেষ করার মতো বড় কাজ। লক্ষ্যকে কোনো ট্র্যাকার বা ফোকাস টাইমারের সাথে যুক্ত করলে অগ্রগতি নিজে থেকেই বাড়বে। | C, T | reading | "যার একটা শেষ আছে" was a literal "finish line". |
| 37 | Progress comes from | অগ্রগতি আসবে | অগ্রগতি কোথা থেকে আসবে | N | reading | The label was a fragment ending in "আসবে". |
| 38 | Focus hours | মনোযোগের ঘণ্টা | ফোকাসের ঘণ্টা | T | reading |  |
| 39 | Going through something hard? Kaan Pete Roi listens, in confidence. | কঠিন সময় যাচ্ছে? কান পেতে রই গোপনীয়তার সাথে আপনার কথা শোনে। | কঠিন সময় পার করছেন? “কান পেতে রই” মন দিয়ে আপনার কথা শোনে, সবকিছু গোপন রাখে। | C, N | reading | "গোপনীয়তার সাথে" was a calque of "in confidence". Also quoted the organisation's name. |
| 40 | Moved to {term} | {term}-এ চলে গেছেন | {term}-এ উঠেছেন | M | reading | "{term}-এ চলে গেছেন" can read as "passed away". Now উঠেছেন (moved up a term). |
| 41 | Not set. Pick a program to fill in courses, credits and syllabus topics. | ঠিক করা নেই। প্রোগ্রাম বেছে নিলে কোর্স, ক্রেডিট আর সিলেবাসের টপিক নিজে থেকে বসে যাবে। | এখনো বেছে নেননি। প্রোগ্রাম বেছে নিলে কোর্স, ক্রেডিট আর সিলেবাসের টপিক নিজে থেকেই যোগ হয়ে যাবে। | N | reading | বসে যাবে is too colloquial → যোগ হয়ে যাবে. ঠিক করা নেই → এখনো বেছে নেননি. |
| 42 | Optional. Pick your program and eBondhu fills in your courses, credits and syllabus topics term by term. You can still edit everything. | ঐচ্ছিক। প্রোগ্রাম বেছে নিলে eBondhu টার্ম ধরে আপনার কোর্স, ক্রেডিট আর সিলেবাসের টপিক বসিয়ে দেবে। পরে সবকিছু বদলাতে পারবেন। | ঐচ্ছিক। প্রোগ্রাম বেছে নিলে eBondhu টার্ম ধরে আপনার কোর্স, ক্রেডিট আর সিলেবাসের টপিক যোগ করে দেবে। পরে সবকিছু বদলাতে পারবেন। | N | reading | Same বসে যাবে fix. |
| 43 | Over {n} graded credits | {n} গ্রেড পাওয়া ক্রেডিটের হিসাবে | গ্রেড পাওয়া {n} ক্রেডিটের হিসাবে | W | reading | Untangled the pre-noun pile-up "{n} গ্রেড পাওয়া ক্রেডিট" (§3.7). |
| 44 | Pick your program to fill in your courses automatically, or add them yourself. | প্রোগ্রাম বেছে নিলে কোর্স নিজে থেকে বসে যাবে, অথবা নিজে যোগ করুন। | প্রোগ্রাম বেছে নিলে কোর্স নিজে থেকেই যোগ হবে, অথবা নিজে যোগ করুন। | N | reading | Same বসে যাবে fix. |
| 45 | syllabus {p}% ready | সিলেবাস {p}% প্রস্তুত | প্রস্তুতি {p}% | M | reading | "সিলেবাস {p}% প্রস্তুত" says the syllabus is ready. It is your preparation. |
| 46 | Log a few days of trackers, check-ins or focus sessions and you’ll see trends, patterns and comparisons here. | কয়েক দিন ট্র্যাকার, আজকের অবস্থা বা মনোযোগের সময় লিখলে এখানে প্রবণতা, ধরন আর তুলনা দেখা যাবে। | কয়েক দিন ট্র্যাকার, চেক-ইন বা ফোকাস সেশন লিখলে এখানে প্রবণতা আর তুলনা দেখা যাবে। | T | reading | Also dropped the English triad "trends, patterns and comparisons" (§3.9). |
| 47 | Average check-in mood, 1 to 5 | আজকের অবস্থায় লেখা গড় মন, ১ থেকে ৫ | চেক-ইনে দেওয়া গড় মন, ১ থেকে ৫ | T | reading |  |
| 48 | Average check-in energy, 1 to 5 | আজকের অবস্থায় লেখা গড় শক্তি, ১ থেকে ৫ | চেক-ইনে দেওয়া গড় শক্তি, ১ থেকে ৫ | T | reading |  |
| 49 | {best} is your strongest day ({a}% done). {worst} is the hardest ({b}%). | {best} তোমার সবচেয়ে ভালো দিন ({a}% হয়)। {worst} সবচেয়ে কঠিন ({b}%)। | {best} আপনার সবচেয়ে ভালো দিন ({a}% কাজ হয়)। {worst} সবচেয়ে কঠিন ({b}%)। | H | reading |  |
| 50 | {name} is your steadiest habit: done on {p}% of its days. | {name} তোমার সবচেয়ে নিয়মিত অভ্যাস: {p}% দিনে হয়েছে। | {name} আপনার সবচেয়ে নিয়মিত অভ্যাস, {p}% দিনে করা হয়েছে। | H | reading |  |
| 51 | {name} has slipped from {a}% to {b}%. Maybe make it smaller for a while. | {name} {a}% থেকে {b}%-এ নেমেছে। কিছুদিন লক্ষ্যটা একটু ছোট করে দেখতে পারো। | {name} {a}% থেকে {b}%-এ নেমে এসেছে। কিছুদিন লক্ষ্যটা একটু ছোট করে দেখতে পারেন। | H | reading |  |
| 52 | After 7+ hours of sleep your mood averages {a}. After less, {b}. | ৭ ঘণ্টার বেশি ঘুমালে তোমার মন গড়ে {a}। কম ঘুমালে {b}। | অন্তত ৭ ঘণ্টা ঘুমালে আপনার মন গড়ে {a} থাকে। কম ঘুমালে {b}। | H, M | reading | "7+" means at least 7 (অন্তত ৭), not "more than 7" (৭-এর বেশি). |
| 53 | {h} hours more focus than before. Nice. | আগের চেয়ে {h} ঘণ্টা বেশি মনোযোগ। চমৎকার। | আগের চেয়ে {h} ঘণ্টা বেশি ফোকাস। ভালো করছেন। | H, N | reading |  |
| 54 | {h} hours less focus than before. | আগের চেয়ে {h} ঘণ্টা কম মনোযোগ। | আগের চেয়ে {h} ঘণ্টা কম ফোকাস। | T | reading |  |
| 55 | Keep logging for a week or two and I’ll start spotting patterns for you. | এক-দুই সপ্তাহ লিখতে থাকো, আমি তোমার জন্য ধরনগুলো খুঁজে বের করব। | এক-দুই সপ্তাহ লিখতে থাকুন, তারপর আপনার অভ্যাসের ধরন আমি খুঁজে দেখাব। | H | reading |  |
| 56 | Best run | সেরা টানা | সবচেয়ে বেশি টানা | T | reading |  |
| 57 | Days with focus | মনোযোগের দিন | ফোকাসের দিন | T | reading |  |
| 58 | Overdue now | এখন সময় পেরোনো | এখন দেরি হয়ে গেছে | N | reading | The fragment "সময় পেরোনো" → a sentence. |
| 59 | Average check-in mood on days with and without each thing. Patterns, not proof. | প্রতিটি বিষয় থাকা আর না থাকা দিনে গড় মন। এটা শুধু ধরন, প্রমাণ নয়। | যেদিন এগুলো ছিল আর যেদিন ছিল না, সেসব দিনের গড় মন। এটা শুধু ইঙ্গিত, প্রমাণ নয়। | N, C | reading | Rewrote the literal "with and without each thing". |
| 60 | 7+ hours of sleep | ৭ ঘণ্টার বেশি ঘুম | অন্তত ৭ ঘণ্টা ঘুম | M | reading | Same 7+ fix. |
| 61 | An hour or more of focus | এক ঘণ্টা বা বেশি মনোযোগ | এক ঘণ্টা বা বেশি ফোকাস | T | reading |  |
| 62 | Wrote in the journal | ডায়েরিতে লেখা | ডায়েরিতে লিখেছেন | N | reading | A participle fragment → a past-tense verb. |
| 63 | days written | দিন লেখা | দিন লিখেছেন | N | reading | Same. |
| 64 | Good things noted | লেখা ভালো জিনিস | লিখে রাখা ভালো জিনিস | N | reading | Same. |
| 65 | Check-ins | আজকের অবস্থা লেখা দিন | চেক-ইন | T | reading |  |
| 66 | Log a few days of trackers, check-ins or focus sessions and this page fills in with trends and comparisons. | কয়েক দিন ট্র্যাকার, আজকের অবস্থা বা মনোযোগের সময় লিখলে এই পাতায় প্রবণতা আর তুলনা দেখা যাবে। | কয়েক দিন ট্র্যাকার, চেক-ইন বা ফোকাস সেশন লিখলে এই পাতায় প্রবণতা আর তুলনা দেখা যাবে। | T | reading |  |
| 67 | Focus time | মনোযোগের সময় | ফোকাসের সময় | T | reading |  |
| 68 | Trackers done | ট্র্যাকার সম্পন্ন | শেষ হওয়া ট্র্যাকার | S | reading | সম্পন্ন → a plain phrase. |
| 69 | Check-in mood. Dashed line is the previous period | আজকের অবস্থায় লেখা মন। ড্যাশ দেওয়া রেখা আগের সময়ের | চেক-ইনে দেওয়া মন। ড্যাশ দেওয়া রেখা আগের সময়ের | T | reading |  |
| 70 | Focus by subject | বিষয়ভিত্তিক মনোযোগ | কোর্স অনুযায়ী ফোকাস | T | reading | Also বিষয় → কোর্স, to match the Study page. |
| 71 | No focus sessions in this period | এই সময়ে কোনো মনোযোগের সেশন নেই | এই সময়ে কোনো ফোকাস সেশন নেই | T | reading |  |
| 72 | Done on scheduled days | নির্ধারিত দিনে সম্পন্ন | নির্ধারিত দিনে হয়েছে | S | reading |  |
| 73 | Small things that help you study and rest | পড়া আর বিশ্রামে কাজে আসে এমন ছোট কিছু জিনিস | পড়া আর বিশ্রামের জন্য ছোট কিছু টুল | N | reading | Less wordy. |
| 74 | Work in focused blocks with short breaks. Sessions count towards your study time. | মনোযোগ দিয়ে কিছুক্ষণ কাজ, তারপর ছোট বিরতি। প্রতিটি সেশন পড়ার সময়ে যোগ হয়। | মন দিয়ে কিছুক্ষণ পড়ুন, তারপর ছোট বিরতি। প্রতিটি সেশন পড়ার সময়ে যোগ হয়। | C | reading | "Focused blocks" was translated literally. |
| 75 | Working on | কী নিয়ে কাজ | কী পড়ছেন | N | reading | "কী নিয়ে কাজ" → a question people actually ask. |
| 76 | Stopping early with the square button saves the minutes you’ve done. | চৌকো বোতাম দিয়ে আগে থামালে যতটুকু করেছেন ততটুকু সেভ হবে। | স্টপ বোতাম চেপে আগে থামালেও যত মিনিট করেছেন, ততটুকু সেভ হবে। | M | reading | চৌকো বোতাম described the icon's shape. People know it as the স্টপ button. |
| 77 | Binaural tone | বাইনরাল সুর | বাইনরাল টোন | M | reading | সুর means melody. A binaural beat is a টোন. |
| 78 | Rain at the desk | টেবিলে বসে বৃষ্টি | পড়ার টেবিলে বৃষ্টি | C | reading | "টেবিলে বসে বৃষ্টি" literally says the rain is sitting at the table. |
| 79 | The binaural tone works best with headphones. | বাইনরাল সুর হেডফোনে সবচেয়ে ভালো কাজ করে। | বাইনরাল টোন হেডফোনে সবচেয়ে ভালো কাজ করে। | M | reading | Same টোন fix. |
| 80 | A longer sit. Simply return to the breath whenever the mind wanders. That is the practice. | একটু লম্বা ধ্যান। মন সরে গেলে আবার শ্বাসে ফিরে আসুন, এটাই অনুশীলন। | একটু লম্বা ধ্যান। মন সরে গেলে আবার শ্বাসে ফিরে আসুন, এটাই অনুশীলন। | P | linter | Flagged PUNCT_EM_DASH, but the dash was in the English key, not the Bangla. I fixed the English source. |
| 81 | Picture someone you find neutral, like a neighbor or shopkeeper. | এমন কাউকে ভাবুন যার প্রতি আলাদা কোনো অনুভূতি নেই, যেমন কোনো প্রতিবেশী বা দোকানি। | এমন কাউকে ভাবুন যার প্রতি আলাদা কোনো অনুভূতি নেই, যেমন কোনো প্রতিবেশী বা দোকানি। | P | linter | Same. I also localised "barista" to "shopkeeper" in English. |
| 82 | Finally, hold all beings in your awareness. | শেষে, সব প্রাণীকে মনে ধারণ করুন। | শেষে, পৃথিবীর সব প্রাণীর কথা ভাবুন। | S, C | reading | মনে ধারণ করুন is stiff. |
| 83 | Light | হালকা | লাইট | S | reading | হালকা/গাঢ় for a UI theme is translationese. Bangladeshi apps say লাইট/ডার্ক (Bucket 2). |
| 84 | Dark | গাঢ় | ডার্ক | S | reading |  |
| 85 | Forget | বাদ দিন | সরিয়ে দিন | M | reading | বাদ দিন means skip or omit. This button removes a paired device. |
| 86 | Last problem | শেষ সমস্যা | সর্বশেষ সমস্যা | N | reading |  |
| 87 | {n} changes merged | {n}টি পরিবর্তন মিলানো হয়েছে | {n}টি পরিবর্তন যোগ হয়েছে | N | reading | A passive (মিলানো হয়েছে) → an active phrase. |
| 88 | Automatic backup | স্বয়ংক্রিয় ব্যাকআপ | অটো ব্যাকআপ | S | reading | স্বয়ংক্রিয় → অটো. |
| 89 | Free. No account, no ads, no tracking. Your data never leaves your devices unless you sync it. | বিনামূল্যে। কোনো অ্যাকাউন্ট, বিজ্ঞাপন বা নজরদারি নেই। আপনি সিঙ্ক না করলে তথ্য আপনার ডিভাইসের বাইরে যায় না। | ফ্রি। কোনো অ্যাকাউন্ট, বিজ্ঞাপন বা নজরদারি নেই। আপনি সিঙ্ক না করলে তথ্য আপনার ডিভাইসের বাইরে যায় না। | S | linter | বিনামূল্যে flagged LEX_STIFF_UX. |
| 90 | Version {v} | সংস্করণ {v} | ভার্সন {v} | S | reading | সংস্করণ → ভার্সন. |
| 91 | Log a tracker | একটি ট্র্যাকারে লিখুন | ট্র্যাকারে আজকের হিসাব লিখুন | A, N | reading |  |
| 92 | Tap a tracker below to log today | আজকের হিসাব রাখতে নিচের একটি ট্র্যাকারে চাপুন | নিচের যেকোনো ট্র্যাকারে চাপ দিন | A | reading |  |
| 93 | Add one first, like study hours or reading | আগে একটি যোগ করুন, যেমন পড়ার সময় বা বই পড়া | আগে একটা যোগ করুন, যেমন পড়ার সময় বা বই পড়া | A | reading | একটি → একটা (spoken register for a hint). |
| 94 | Do a check-in | একটি চেক-ইন করুন | চেক-ইন করুন | A | reading | Dropped একটি. |
| 95 | Mood, energy and sleep, further down this page | মেজাজ, শক্তি আর ঘুম, এই পাতার নিচের দিকে | মন, শক্তি আর ঘুম, এই পাতার নিচের দিকে | T, M | reading | মেজাজ suggests temper in Bangladesh. Matches the মন label used on the check-in. |
| 96 | Set up your degree, or add courses one by one | ডিগ্রি সেট আপ করুন, বা একটি একটি করে কোর্স যোগ করুন | ডিগ্রি সেট আপ করুন, বা একটা একটা করে কোর্স যোগ করুন | N | reading | একটি একটি → একটা একটা. |
| 97 | Finish one focus session | একটি ফোকাস সেশন শেষ করুন | একটা ফোকাস সেশন শেষ করুন | A | reading | Counting, so the article stays as একটা. |
| 98 | Getting started | শুরু করা যাক | শুরুর ধাপগুলো | N | reading | "শুরু করা যাক" ("let's get started") is chatbot-ish (§3.10). |
| 99 | Step {n} of {total} | {total} ধাপের {n} নম্বর | ধাপ {n}/{total} | C | reading | "{total} ধাপের {n} নম্বর" was literal. |
| 100 | If your program is here, eBondhu fills in your courses, credits and syllabus. You can change this later. | আপনার প্রোগ্রাম এখানে থাকলে eBondhu কোর্স, ক্রেডিট আর সিলেবাস নিজেই বসিয়ে দেবে। পরে বদলাতে পারবেন। | আপনার প্রোগ্রাম এখানে থাকলে eBondhu কোর্স, ক্রেডিট আর সিলেবাস নিজেই যোগ করে দেবে। পরে বদলাতে পারবেন। | N | reading | Same বসে যাবে fix. |
| 101 | Here’s how it fits together | সব কিছু যেভাবে মিলে কাজ করে | eBondhu যেভাবে কাজ করে | C | reading | "How it fits together" was translated literally. |
| 102 | Tick off your trackers, do a 10-second check-in, start a focus session. Each day becomes a square in your record. | ট্র্যাকারে টিক দিন, ১০ সেকেন্ডের চেক-ইন করুন, ফোকাস সেশন শুরু করুন। প্রতিটি দিন আপনার রেকর্ডে একটি ঘর হয়ে থাকবে। | ট্র্যাকারে টিক দিন, ১০ সেকেন্ডের চেক-ইন করুন, ফোকাস সেশন শুরু করুন। প্রতিটি দিন আপনার খাতায় একটি ঘর হয়ে থাকবে। | T | reading | রেকর্ড → খাতা, matching "আপনার খাতা". |
| 103 | Private by default | শুরু থেকেই ব্যক্তিগত | আপনার তথ্য আপনার কাছেই | C | reading | "By default" was rendered as "শুরু থেকেই". |
| 104 | Everything stays on this device. To use eBondhu on your laptop or phone too, open Settings, then Devices. | সব কিছু এই ডিভাইসেই থাকে। ল্যাপটপ বা ফোনেও ব্যবহার করতে সেটিংস, তারপর ডিভাইস খুলুন। | সবকিছু এই ডিভাইসেই থাকে। ল্যাপটপ বা ফোনেও ব্যবহার করতে চাইলে সেটিংস > ডিভাইস খুলুন। | N, W | reading |  |
| 105 | Setting up… | সাজানো হচ্ছে… | তৈরি হচ্ছে… | C | reading | সাজানো হচ্ছে means "decorating". |
| 106 | Anyone with that address can see the calendar, so keep it to yourself. Google updates it every few hours, so a new event can take a while to appear. | এই ঠিকানা যার কাছে থাকবে সে-ই ক্যালেন্ডার দেখতে পারবে, তাই নিজের কাছেই রাখুন। Google কয়েক ঘণ্টা পরপর এটা হালনাগাদ করে, তাই নতুন ইভেন্ট আসতে একটু সময় লাগতে পারে। | এই ঠিকানা যার কাছে থাকবে, সে-ই ক্যালেন্ডার দেখতে পারবে, তাই নিজের কাছেই রাখুন। Google কয়েক ঘণ্টা পরপর এটা আপডেট করে, তাই নতুন ইভেন্ট আসতে একটু সময় লাগতে পারে। | T | reading | হালনাগাদ → আপডেট. Also a missing comma. |
| 107 | In the browser, calendar links only work in the desktop or phone app. A .ics file works everywhere. | ব্রাউজারে ক্যালেন্ডার লিংক কাজ করে না, ডেস্কটপ বা ফোনের অ্যাপে করে। .ics ফাইল সব জায়গায় চলে। | ব্রাউজারে ক্যালেন্ডার লিংক কাজ করে না, ডেস্কটপ বা ফোনের অ্যাপে করে। .ics ফাইল সবখানেই চলে। | N | reading |  |
| 108 | Updating… | হালনাগাদ হচ্ছে… | আপডেট হচ্ছে… | T | reading |  |
| 109 | Updated {time} | হালনাগাদ {time} | {time}-এ আপডেট হয়েছে | T | reading |  |
| 110 | last update failed | শেষ হালনাগাদ হয়নি | শেষবার আপডেট হয়নি | T | reading |  |
| 111 | Update now | এখনই হালনাগাদ | এখনই আপডেট করুন | T | reading |  |
