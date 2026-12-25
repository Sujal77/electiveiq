# ElectiveIQ

Helps BITS Pilani students in 2-2 choose electives. Branch code, CGPA, what matters most, career path and further studies in; one DEL, one HUEL and one OPEL out, with no clashes against the CDCs.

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
| `scripts/odd.txt` | Courses in the odd-semester timetable |
| `scripts/del.txt` | Other departments' courses that count as a DEL |
| `scripts/tags.txt` | Our own topic and assessment tags |
| `scripts/build-data.mjs` | Branch codes, CDC lists, and the data build |
| `data/grading.json` | Grade records shown to everyone. Each needs a source |

## Data
- Slots, faculty and exams: official Pilani timetable, Second Semester 2025-26 (3 March 2026). CDC lists: Details of Programmes.
- Prerequisites: official list of 22 November 2025. An elective is left out when it needs a course beyond first year and the branch's 2-1 CDCs. A course studied in 2-2 does not count, unless the list allows it alongside. Courses with no entry in the list say so.
- Two exams at the same time rule an elective out. Two on the same day do not: the site shows them, and they lower a pick only if it is a weak match for the career.
- Projects (F266): own department counts as a DEL, any other as an OPEL. Areas are from the Students' Academic Cell guide (Nov 2023); professors are loaded for Mechanical only.
- Even or odd: compared from Second Semester 2025-26 and First Semester 2026-27 (17 August 2026).
- Only 2-2 CDCs and electives are loaded, not other branches' third-year core courses. Parallel tutorials at the same hour are one row. For Microprocessors, CS uses the sections marked C and electronics branches those marked E.
- Career links, workload and assessment are our judgement. Past grading is from The Curve (curve.thepilani.online), latest semester per course. Missing grade data is left out of a score, never guessed.

The Supabase login and database schema from the first version were removed to keep this simple. They are in the history at commit f4b3099.

Not affiliated with BITS Pilani.
