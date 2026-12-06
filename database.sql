-- =========================================================
-- Online Feedback Form: the database (Supabase / PostgreSQL)
-- Run this once in Supabase: Dashboard → SQL Editor → paste → Run.
-- =========================================================

-- ---------- 1. The table: one row = one review ----------
create table public.feedback (
    id           uuid primary key default gen_random_uuid(),
    created_at   timestamptz not null default now(),
    name         text not null check (char_length(name) between 1 and 80),
    email        text not null default '' check (char_length(email) <= 120),
    anonymous    boolean not null default false,
    category     text not null check (category in ('Website', 'Course', 'Customer service', 'Product', 'Other')),
    rating       smallint not null check (rating between 1 and 5),
    recommend    text not null check (recommend in ('yes', 'maybe', 'no')),
    liked        text[] not null default '{}'
                 check (liked <@ array['Design', 'Speed', 'Content', 'Support', 'Price']),
    comment      text not null default '' check (char_length(comment) <= 300),
    helpful      integer not null default 0 check (helpful >= 0),
    delete_token uuid not null default gen_random_uuid()   -- secret: only the writer knows it
);

-- ---------- 2. Who may do what ----------
-- Row Level Security: nothing is allowed unless a rule below allows it.
alter table public.feedback enable row level security;

-- Visitors (the "anon" role) may only touch the columns listed here.
-- They can SAVE an email and a delete code, but never READ them back.
revoke all on table public.feedback from anon, authenticated;

grant select (id, created_at, name, anonymous, category, rating, recommend, liked, comment, helpful)
    on table public.feedback to anon, authenticated;

grant insert (id, name, email, anonymous, category, rating, recommend, liked, comment, delete_token)
    on table public.feedback to anon, authenticated;

create policy "Anyone can read reviews" on public.feedback
    for select to anon, authenticated using (true);

create policy "Anyone can add a review" on public.feedback
    for insert to anon, authenticated with check (true);

-- ---------- 3. Small programs inside the database ----------
-- Add or remove one "helpful" vote (p_change is +1 or -1)
create function public.vote_helpful(p_id uuid, p_change integer)
returns integer
language sql
security definer
set search_path = ''
as $$
    update public.feedback
       set helpful = greatest(helpful + sign(p_change)::integer, 0)
     where id = p_id
    returning helpful;
$$;

-- Delete a review, but ONLY if the secret delete code matches
create function public.delete_my_feedback(p_id uuid, p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
    delete from public.feedback where id = p_id and delete_token = p_token;
    return found;
end;
$$;

revoke all on function public.vote_helpful(uuid, integer) from public, anon, authenticated;
revoke all on function public.delete_my_feedback(uuid, uuid) from public, anon, authenticated;
grant execute on function public.vote_helpful(uuid, integer) to anon, authenticated;
grant execute on function public.delete_my_feedback(uuid, uuid) to anon, authenticated;

-- ---------- 4. Example reviews (so the page isn't empty) ----------
insert into public.feedback (created_at, name, anonymous, category, rating, recommend, liked, comment, helpful) values
    (now() - interval '2 hours',  'Leyla Mammadova', false, 'Course',           5, 'yes',   '{Content,Support}',      'The lessons were clear and the examples really helped. Thank you!', 6),
    (now() - interval '9 hours',  'Murad Aliyev',    false, 'Website',          4, 'yes',   '{Design,Speed}',         'Fast and good-looking site. A search bar on the main page would be nice.', 3),
    (now() - interval '26 hours', 'Aysel Huseynova', false, 'Customer service', 2, 'no',    '{}',                     'I waited two days for an answer to my email.', 4),
    (now() - interval '50 hours', 'Anonymous',       true,  'Product',          5, 'yes',   '{Price,Design,Content}', 'Great value for the price. I use it every day.', 2),
    (now() - interval '74 hours', 'Nigar Rzayeva',   false, 'Course',           3, 'maybe', '{Content}',              '', 0),
    (now() - interval '5 days',   'Tural Hasanov',   false, 'Website',          4, 'yes',   '{Speed,Support}',        'Works well on my phone too.', 1);
