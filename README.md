# ElectiveIQ

Helps BITS Pilani students choose electives for 2-2, 3-2 or 4-2. The odd semesters come back when their new timetable is out (`OPEN` in `js/engine.js`). Branch code, CGPA, what matters most, career path and further studies in; the best mix of DELs, HUELs, OPELs and a project out, with no clashes against the CDCs and within 25 units.

Live: https://sujal77.github.io/electiveiq/

    npm test             # engine, every branch's CDCs, grade data
    npm run dev          # run locally
    npm run stamp        # before every push, so phones get the new version
    npm run build:data   # after changing anything in scripts/

| Path | Job |
|---|---|
| `js/engine.js` | Scoring, clash solver and picks. Pure functions |
| `js/taxonomy.js` | Topics, career paths, fields of study and the words we understand, as plain data |
| `js/app.js` | The two pages and the course sheet |
| `js/grading.js` | How past grades become a score |
| `js/importer.js` | Timetable rows or JSON to sections |
| `scripts/*-rows.txt` | Official timetable rows |
| `scripts/prereqs.txt` | Official prerequisites |
| `scripts/curve.txt` | Past grading, from The Curve |
| `scripts/projects.txt` | Study project areas and professors |
| `scripts/odd-rows.txt`, `scripts/tags-odd.txt` | First Semester 2026-27 sections and our tags for them. Not published: they only tell which courses ran in both semesters |
| `scripts/even-rows.txt` | Every section of the even semester, taken from the timetable PDF's own tables |
| `scripts/del.txt` | Other departments' courses that count as a DEL |
| `scripts/tags.txt` | Our own topic and assessment tags |
| `scripts/build-data.mjs` | Branch codes, CDC lists, and the data build |

## Data
- Slots, faculty and exams: official Pilani timetables: the tentative one for Second Semester 2026-27 (23 December 2026) and First Semester 2026-27 (26 November 2026). CDC lists: Details of Programmes, checked again on 28 December 2026 against the copy of 12 December 2026, with all 40 dual-degree charts.
- AJ has no Environmental Studies (BITS F225), though its chart in the Bulletin prints it: its students do BITS F240. Told by a student, and the two had their midsem at the same time in First Semester 2026-27.
- Mathematics and Computing (AD), Environmental and Sustainability (AJ) and Semiconductor and Nanoscience (B7), with their dual degrees: charts in the Academic Bulletin 2025-26, Part IV. Not covered: M.Sc. General Studies, and Pharmaceutical Engineering, which has no chart in that Bulletin.
- How each course is marked: the First Semester 2026-27 handouts on the AUGSD student site, facts only, in `scripts/handouts.txt` (read 27 December 2026). Courses whose parts could not be read to exactly 100% are left out.
- Dates and the project deadline: Academic Calendar 2026-27 and the project notice of 16 October 2026, in `scripts/build-data.mjs`.
- StudyDeck, Nalanda and the library's past papers need a BITS sign-in, so the site only links to them.
- Prerequisites: official list of 22 November 2025 and list of 18 January 2025. The two agree wherever both have a course. An elective is left out when it needs a course beyond first year and the branch's 2-1 CDCs. A course studied in 2-2 does not count, unless the list allows it alongside. Courses with no entry in the list say so.
- Two exams at the same time rule an elective out. Two on the same day do not: the site shows them, and they lower a pick only if it is a weak match for the career.
- A student can type their own project topic, or say what interests them and get the closest listed areas. The matching is by words (`areaMatch`). When no listed area is close, what they typed becomes the project.
- The department follows the topic (`topicDept`): words counted in the Bulletin's course descriptions (`scripts/topic-words.txt`), then our own list of phrases (`scripts/topic-phrases.txt`), which counts for more. When the words don't settle it, the student chooses. On 63 new topics it was right for 41, asked for 16 and was wrong for 6 (28 December 2026), so the page always says which one was picked and that it can be changed.
- Projects (F266): own department counts as a DEL, Humanities (HSS F266, in the official pool of humanities courses) as a HUEL, any other as an OPEL. All 13 Pilani departments and General Studies can be picked. Management has no F266 course in the Bulletin, and the site says so. Areas are from the Students' Academic Cell guide (Nov 2023); professors are loaded for Mechanical only.
- Whether a course also ran in the first semester: compared from the same two timetables. `scripts/not-now.txt` lists courses that ran in Second Semester 2025-26 but are not in the new one; the site says so when someone searches for them.
- Mixes: `mixes()` in `js/engine.js` fills every count of DEL, HUEL, OPEL and project under 25 units, then scores fit, load, exam days, past grading and degree progress. The weights are ours.
- Credits: the elective credits each degree needs (HUEL 8, DEL 12 to 18, OPEL 15) are the ones printed under its chart in the Academic Bulletin, in `DELS` in `scripts/build-data.mjs`. The student types the credits they have finished and nothing is assumed. In a dual degree the DELs of the M.Sc. and the B.E. are counted separately and no OPELs are needed (`creditPlan()`, `halves()`).
- Not loaded: hours of first-year courses.
- Dual degrees (`withDuals()`) are put together from the M.Sc. and B.E. charts, as in the 40 official charts of Details of Programmes. The differences are listed in `DUAL` in `scripts/build-data.mjs`. Minors are in `scripts/minors.txt`, from the Academic Bulletin 2025-26. Parallel tutorials at the same hour are one row. For Microprocessors, CS uses the sections marked C and electronics branches those marked E.
- Career links, workload and assessment are our judgement. Past grading is from The Curve (curve.thepilani.online), latest semester per course. Missing grade data is left out of a score, never guessed.

The Supabase login and database schema from the first version were removed to keep this simple. They are in the history at commit f4b3099.

Not affiliated with BITS Pilani.

## Comparison

The Compare tab has two columns that start empty. Tapping a box lists the best suggestions of each type (`firstPicks()`), and the student can instead type any DEL, HUEL, OPEL or project of the semester (`matches()` in `js/app.js`). Each column has as many rows as the credits left can hold (`moreRows()`): with 8 credits, a 2-credit course and two 3-credit ones make three rows. Rows appear and go as credits are used. Clashes and missing prerequisites are shown, not blocked. Each row of the table has a "Why?" with the working.

The Suggested tab lists the student's own HUELs, DELs and OPELs, in that order, highest past grade first, and nothing is picked for them. Below them are the electives that clash and the ones that need another course first (`held()`). A student who did that course as an elective can say so on the page, and it counts from then on. Where a course fits only beside certain sections of a CDC, `sectionsFor()` finds them and the page names them. A course page (`openCourse()`) puts what decides it on the first screen: whether it fits, how well it suits, the average grade, hours, exams and marking. The rest opens with a tap.

## Search

Every course box uses `searchCourses()` in `js/engine.js`. It reads credits and type first ("2 credit HUEL"), then looks for a name or ID. Only when no course has that name are the words looked up as a topic, in the bulletin topics and subject areas, and each result says why it matched.

`laterLoad()` works out what each column leaves for later: the remaining compulsory credits and elective credits, spread over the semesters up to 4-1 (5-1 in a dual degree). More electives finished now count in favour of a column.

## Review

The Review tab judges one HUEL, OPEL or DEL against the student's answers (`review()` in `js/app.js`): match score, what works, what to think about, clashes, prerequisites and better options of the same type. It is worked out from the answers and the course data. There are no student-written reviews in this project.

## Anything else?

The last question is a free comment (`S.note`). `readWant()` finds subjects, kinds of work and a lighter workload in it, and `readTimes()` finds class times to keep free. The page shows what was understood, and says so when nothing was.

## What each course is about

`scripts/about.txt` holds a short intro and the main topics of every course, written by us from the Academic Bulletin 2025-26, Part VI. `npm run build:data` adds the second paragraph from `scripts/more.txt` and turns both into `data/about.json`, which loads only when a course is opened. Courses the Bulletin does not describe are marked with `~` and the site says so.

Under Grades, the lowest marks for each grade come from `scripts/curve-marks.txt`: 147 courses, the latest semester with cut-offs on The Curve, read 26 December 2026 from the summary image of each course. Where that image leaves a cut-off unlabelled, it was read from its position on the marks scale. The class average's grade and the A cut-off were checked against `scripts/curve.txt`. Other courses in `scripts/curve-list.txt` link to their page on The Curve.

## Movement

`js/motion.js` draws the opening (the week as blocks, taller for more credits) on a canvas, without a library, and the short stop between tabs. `WEEK` and `SCENES` in it are real Mechanical 2-2 courses and `tests/motion.test.mjs` checks them against the timetable, so it fails when a new timetable makes them wrong. The long opening plays once a visit; a click, key or scroll skips it, and it is off for people who ask their device for less motion.

## Look

Every page is a green table with cream paper on it, like the marked-up timetable on the start page. One solid colour for each type: HUEL salmon, DEL blue, OPEL gold. Compulsory courses stay plain. The questions are a paper slip: answers in pen (Kalam), choices ringed by hand. Text is written the way students talk, without boxes inside boxes. Colours are from @semeedesign's "Premium color palette" post on Instagram. Fonts are Zilla Slab, Hind and Kalam, served from `fonts/` under the SIL Open Font License (`fonts/LICENSES.txt`).

## Design

The site follows the method of [medium-first-design](https://github.com/augustya09/medium-first-design) (MIT; no code copied): start from how a page is met, then what only a website can do, then the subject. Here the idea is the student's own week. After the questions, the start page shows their real CDCs and suggestions that fit beside them (`myWeek()` in `js/app.js`, drawn by `js/motion.js`), and each course page shows that week with the course in it. Keep everything else quiet, buttons at least 40px tall, and grades without a record without colour.

## Signing in

`js/signin.js` lets only BITS Google accounts in (any campus). It is on when `CLIENT_ID` is filled in with a web client ID from Google Cloud whose authorised JavaScript origin is `https://sujal77.github.io`. There is no server, so it keeps casual visitors out but doesn't protect the data: this repository is public. Run `npm run stamp` after changing it.
