-- ElectiveIQ schema. Official facts, student reports and app estimates live in separate tables on purpose.
create table campuses (id text primary key, name text not null);
create table branches (campus_id text references campuses, id text, name text not null, depts text[] not null default '{}', core text[] not null default '{}', preset text[] not null default '{}', primary key (campus_id, id));
create table semesters (id text primary key, campus_id text not null references campuses, name text not null, target text not null, source jsonb not null, structure jsonb not null);

-- Official: every row traces to semesters.source, or to its own prereq_source / handout_source.
create table offerings (
  semester_id text references semesters on delete cascade, course_no text, title text not null, dept text not null,
  l int, p int, u int, humanities boolean not null default false, institute boolean not null default false,
  midsem text, compre text, prereq text, prereq_source text, assessment jsonb, handout_source text,
  check (prereq is null or prereq_source is not null), check (assessment is null or handout_source is not null),
  primary key (semester_id, course_no));
create table sections (
  semester_id text, course_no text, id text, kind char(1) not null check (kind in ('L','T','P')), instructor text not null, room text, slots jsonb not null,
  primary key (semester_id, course_no, id), foreign key (semester_id, course_no) references offerings on delete cascade);

-- Estimates: ElectiveIQ's own judgement, never shown as official.
create table course_tags (course_no text primary key, topics text[] not null, skills text[] not null, styles text[] not null);

-- Students
create table profiles (user_id uuid primary key references auth.users on delete cascade, data jsonb not null, updated_at timestamptz not null default now());
create table reports (
  user_id uuid not null default auth.uid() references auth.users on delete cascade, course_no text not null, semester text check (length(semester) <= 30),
  grade text check (grade in ('A','A-','B','B-','C','C-','D','E')), workload int check (workload between 1 and 5),
  assessment text check (length(assessment) <= 200), review text check (length(review) <= 600), hidden boolean not null default false,
  created_at timestamptz not null default now(), primary key (user_id, course_no));

create function is_bits() returns boolean language sql stable as
$$ select coalesce(auth.jwt() ->> 'email', '') ~* '@([a-z]+\.)?bits-pilani\.ac\.in$' $$;

alter table campuses enable row level security; alter table branches enable row level security; alter table semesters enable row level security;
alter table offerings enable row level security; alter table sections enable row level security; alter table course_tags enable row level security;
alter table profiles enable row level security; alter table reports enable row level security;
create policy read_all on campuses for select using (true); create policy read_all on branches for select using (true); create policy read_all on semesters for select using (true);
create policy read_all on offerings for select using (true); create policy read_all on sections for select using (true); create policy read_all on course_tags for select using (true);
create policy own_profile on profiles for all using (user_id = auth.uid()) with check (user_id = auth.uid() and is_bits());
create policy own_read on reports for select using (user_id = auth.uid());
create policy own_insert on reports for insert with check (user_id = auth.uid() and is_bits() and not hidden);
create policy own_update on reports for update using (user_id = auth.uid() and not hidden) with check (user_id = auth.uid() and is_bits() and not hidden);
create policy own_delete on reports for delete using (user_id = auth.uid() and not hidden);

-- What everyone sees: no user ids and no timestamps. The view runs as its owner, so it can read past the row policies above.
create view public_reports as select course_no, semester, grade, workload, assessment, review, user_id = auth.uid() as mine from reports where not hidden;
revoke all on public_reports from public;
grant select on public_reports to anon, authenticated;

-- One call returns a semester in the same shape as data/*.json, so the app does not care where it came from.
create function semester_json(sem text) returns jsonb language sql stable as $$
  select jsonb_build_object('id', s.id, 'campus', c.name, 'semester', s.name, 'target', s.target, 'source', s.source, 'structure', s.structure,
    'branches', (select jsonb_object_agg(b.id, jsonb_build_object('name', b.name, 'depts', b.depts, 'core', b.core, 'preset', b.preset)) from branches b where b.campus_id = s.campus_id),
    'courses', (select jsonb_agg(jsonb_build_object('no', o.course_no, 'title', o.title, 'dept', o.dept, 'L', o.l, 'P', o.p, 'U', o.u, 'humanities', o.humanities, 'institute', o.institute, 'midsem', o.midsem, 'compre', o.compre, 'prereq', o.prereq,
        'tags', jsonb_build_object('topics', t.topics, 'skills', t.skills, 'styles', t.styles),
        'sections', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'instructor', x.instructor, 'room', x.room, 'slots', x.slots) order by x.kind, length(x.id), x.id), '[]') from sections x where x.semester_id = o.semester_id and x.course_no = o.course_no)) order by o.course_no)
      from offerings o join course_tags t using (course_no) where o.semester_id = s.id))
  from semesters s join campuses c on c.id = s.campus_id where s.id = sem $$;
