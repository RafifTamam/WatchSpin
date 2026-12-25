-- WatchSpin v2: Skema tabel watchlist_items + Row Level Security (RLS)
create table if not exists public.watchlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  tmdb_id integer null,
  title text not null,
  category text not null check (category in ('Movie', 'Series')),
  genre text not null,
  platform text not null,
  status text not null default 'Belum Ditonton'
    check (status in ('Belum Ditonton', 'Sedang Ditonton', 'Selesai')),
  priority text not null default 'Sedang'
    check (priority in ('Tinggi', 'Sedang', 'Rendah')),
  rating integer null check (rating >= 1 and rating <= 10),
  notes text null,
  poster_url text null,
  source_type text not null default 'TMDB'
    check (source_type in ('TMDB', 'Manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_watchlist_items_user_id
  on public.watchlist_items (user_id);

create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists set_watchlist_updated_at on public.watchlist_items;
create trigger set_watchlist_updated_at
  before update on public.watchlist_items
  for each row
  execute function public.handle_updated_at();

alter table public.watchlist_items enable row level security;

drop policy if exists "Users can view own watchlist" on public.watchlist_items;
create policy "Users can view own watchlist"
  on public.watchlist_items for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own watchlist" on public.watchlist_items;
create policy "Users can insert own watchlist"
  on public.watchlist_items for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own watchlist" on public.watchlist_items;
create policy "Users can update own watchlist"
  on public.watchlist_items for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own watchlist" on public.watchlist_items;
create policy "Users can delete own watchlist"
  on public.watchlist_items for delete
  using (auth.uid() = user_id);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.watchlist_items to anon, authenticated;
