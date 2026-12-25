# ElectiveIQ

Helps BITS Pilani students choose electives for 2-1, 2-2, 3-1 or 3-2. Branch code, CGPA, what matters most, career path and further studies in; the best mix of DELs, HUELs, OPELs and a project out, with no clashes against the CDCs and within 25 units.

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
| `js/grading.js` | Average, cutoffs and the marks calculator |
| `js/importer.js` | Timetable rows or JSON to sections |
| `scripts/*-rows.txt` | Official timetable rows |
| `scripts/prereqs.txt` | Official prerequisites |
| `scripts/curve.txt` | Past grading, from The Curve |
| `scripts/projects.txt` | Study project areas and professors |
| `scripts/odd-rows.txt`, `scripts/tags-odd.txt` | Odd-semester sections and our tags for them |
| `scripts/even-3-2.txt` | Sections of the 3-2 CDCs |
| `scripts/del.txt` | Other departments' courses that count as a DEL |
| `scripts/tags.txt` | Our own topic and assessment tags |
| `scripts/build-data.mjs` | Branch codes, CDC lists, and the data build |
| `data/grading.json` | Grade records shown to everyone. Each needs a source |

## Data
- Slots, faculty and exams: official Pilani timetable, Second Semester 2025-26 (3 March 2026). CDC lists: Details of Programmes.
- Prerequisites: official list of 22 November 2025. An elective is left out when it needs a course beyond first year and the branch's 2-1 CDCs. A course studied in 2-2 does not count, unless the list allows it alongside. Courses with no entry in the list say so.
- Two exams at the same time rule an elective out. Two on the same day do not: the site shows them, and they lower a pick only if it is a weak match for the career.
- A student can type their own project topic, or say what interests them and get the closest listed areas. The matching is by words (`areaMatch`).
- Projects (F266): own department counts as a DEL, any other as an OPEL. Areas are from the Students' Academic Cell guide (Nov 2023); professors are loaded for Mechanical only.
- Even or odd: compared from Second Semester 2025-26 and First Semester 2026-27 (17 August 2026).
- Mixes: `mixes()` in `js/engine.js` fills every count of DEL, HUEL, OPEL and project under 25 units, then scores fit, load, exam days, past grading and degree progress. The weights are ours.
- Credits left are added up from the semester charts with 3 credits an elective, so they are an estimate.
- Not loaded: hours of first-year courses, and prerequisites of courses that only run in odd semesters.
- Dual-degree students get their first degree's CDCs and add the rest by hand. Parallel tutorials at the same hour are one row. For Microprocessors, CS uses the sections marked C and electronics branches those marked E.
- Career links, workload and assessment are our judgement. Past grading is from The Curve (curve.thepilani.online), latest semester per course. Missing grade data is left out of a score, never guessed.

The Supabase login and database schema from the first version were removed to keep this simple. They are in the history at commit f4b3099.

Not affiliated with BITS Pilani.

## Comparison

Each row of the comparison has a "Why?" that shows the working, course by course. Tap a course name to type another one; matches come from the student's own suggestions in that category (`findCourses()` in `js/engine.js`).

The Courses tab lists the student's own suggested HUELs, OPELs and DELs, highest past grade first.

## What each course is about

`scripts/about.txt` holds a short intro and the main topics of every course, written by us from the Academic Bulletin 2025-26, Part VI. `npm run build:data` adds the second paragraph from `scripts/more.txt` and turns both into `data/about.json`, which loads only when a course is opened. Courses the Bulletin does not describe are marked with `~` and the site says so.

Under Grades, courses listed in `scripts/curve-list.txt` open their page on The Curve in a frame, so the marks for every grade are always current. Nothing is copied.
