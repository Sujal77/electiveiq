# ElectiveIQ

Personalised DEL, HUEL and OPEL advice for BITS students. The engine scores and checks; Claude only explains.

## Run it
    npm install
    npm test        # engine, importer, database schema and access rules
    npm run dev     # opens as a static site, data kept in the browser

## Put it online (Vercel + Supabase)
1. Create a Supabase project. Run `supabase/migrations/001_init.sql`, then `supabase/seed.sql`, in its SQL editor.
2. In Supabase Auth, turn on Google and add your site address as a redirect URL. Only bits-pilani.ac.in accounts can save profiles or reports.
3. Put the project URL and anon key in `js/config.js`.
4. Import the repo in Vercel (no build step). Set `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `ANTHROPIC_API_KEY` as environment variables for the advisor.

## Add grading data
Put records in `data/grading.json` (shown to everyone), each with a source. The Grading page's "Copy my entries" gives rows that `parseGrading` in `js/grading.js` reads. `npm test` rejects records with impossible cutoffs or no source.

## Layout
| Path | Job |
|---|---|
| `js/engine.js` | Scoring, clash solver, combination ranking. Pure functions, no network |
| `js/taxonomy.js` | Topics, skills, priority weights and the words that map goals to topics |
| `js/importer.js` | Timetable rows or JSON to sections |
| `js/store.js` | One interface over Claude, Supabase or browser storage |
| `js/advisor.js` | Facts sent to Claude, answer check, and the no-AI fallback |
| `scripts/timetable-rows.txt` | Official rows, one section per line |
| `scripts/tags.txt` | ElectiveIQ's own topic, skill and assessment tags |

## Add a semester or campus
Copy the timetable rows and `scripts/build-data.mjs`, change the ids, sources, branches and core lists, run `npm run build:data` and `npm run build:seed`, then set `SEMESTER` in `js/config.js`. Nothing in the engine is specific to Pilani except the department names in `gradeSkill`.

## Data rules
- Official facts carry a source. The database refuses a prerequisite or assessment pattern with no source.
- Student reports are shown with their count, and affect scores only from 5 up.
- Missing data is left out of a score and the weights are rescaled. It is never filled with a guess.
- Sample courses use DEMO codes and are never recommended.

Source: BITS Pilani timetable, Second Semester 2025-26 (3 March 2026). ECON F211 tutorials are grouped by hour, and CS F241 lists only the sections marked C.
Not affiliated with BITS Pilani.
