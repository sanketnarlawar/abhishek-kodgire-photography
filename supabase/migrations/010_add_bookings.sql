-- Migration 010 — Dashboard bookings calendar
-- Run this once in the Supabase SQL Editor. Safe to run multiple times.

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  booking_date date not null,
  booking_type text not null default 'Own Client',
  description text not null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_bookings_owner_date on public.bookings (owner_id, booking_date);

alter table public.bookings enable row level security;

drop policy if exists "owner_all" on public.bookings;
create policy "owner_all" on public.bookings
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create or replace function public.set_booking_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists bookings_set_updated_at on public.bookings;
create trigger bookings_set_updated_at
  before update on public.bookings
  for each row execute function public.set_booking_updated_at();
