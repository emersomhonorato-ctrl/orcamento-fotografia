-- Contador simples de visitas do site (emersonhonoratoretratos.com.br)
-- Guarda só números por dia: nenhum dado pessoal, nenhum IP.
create table if not exists public.site_visits (
  day date primary key,
  views integer not null default 0,
  visitors integer not null default 0
);

alter table public.site_visits enable row level security;

drop policy if exists "site_visits: equipe lê" on public.site_visits;
create policy "site_visits: equipe lê" on public.site_visits
  for select to authenticated using (public.is_studio_team());

-- Chamado pelo site a cada abertura de página
create or replace function public.site_hit(p_new_visitor boolean default false)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.site_visits (day, views, visitors)
  values ((now() at time zone 'America/Sao_Paulo')::date, 1, case when p_new_visitor then 1 else 0 end)
  on conflict (day) do update
    set views = site_visits.views + 1,
        visitors = site_visits.visitors + case when p_new_visitor then 1 else 0 end;
$$;

revoke all on function public.site_hit(boolean) from public;
grant execute on function public.site_hit(boolean) to anon, authenticated;

select 'ok' as resultado, count(*) as dias from public.site_visits;
