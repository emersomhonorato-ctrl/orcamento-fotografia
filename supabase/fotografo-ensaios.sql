-- Quem fotografa cada ensaio da agenda online (emerson, isabel ou ambos)
alter table public.bookings add column if not exists photographer text;
select 'ok' as resultado;
