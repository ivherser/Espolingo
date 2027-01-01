-- Espolingo: progreso por usuario. Ejecutar en Supabase → SQL Editor.
-- Idempotente: se puede ejecutar más de una vez.
create table if not exists public.espolingo_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  progress jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.espolingo_progress enable row level security;

drop policy if exists "espolingo_progress_select_own" on public.espolingo_progress;
create policy "espolingo_progress_select_own"
  on public.espolingo_progress for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "espolingo_progress_insert_own" on public.espolingo_progress;
create policy "espolingo_progress_insert_own"
  on public.espolingo_progress for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "espolingo_progress_update_own" on public.espolingo_progress;
create policy "espolingo_progress_update_own"
  on public.espolingo_progress for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
