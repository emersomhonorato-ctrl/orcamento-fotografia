-- =====================================================================
-- Entregas: revisar fotos (excluir ou substituir).
-- Fotos marcadas como escondidas não aparecem na galeria do cliente,
-- mesmo que o app leia de novo a pasta do Drive. Pode rodar mais de uma vez.
-- =====================================================================
alter table public.photo_deliveries
  add column if not exists hidden_photos jsonb not null default '[]'::jsonb;

create or replace function public.get_delivery_photos(p_slug text, p_pin text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  d public.photo_deliveries;
begin
  select * into d from public.photo_deliveries where slug = lower(trim(p_slug)) and active;
  if not found then return '[]'::jsonb; end if;
  if d.expires_at is not null and d.expires_at < (now() at time zone 'America/Sao_Paulo')::date then return '[]'::jsonb; end if;
  if coalesce(d.pin, '') <> '' and coalesce(trim(p_pin), '') <> d.pin then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(p order by ord)
      from jsonb_array_elements(coalesce(d.photos, '[]'::jsonb)) with ordinality as t(p, ord)
     where not (coalesce(d.hidden_photos, '[]'::jsonb) ? (p ->> 'id'))
  ), '[]'::jsonb);
end;
$fn$;
revoke all on function public.get_delivery_photos(text, text) from public;
grant execute on function public.get_delivery_photos(text, text) to anon, authenticated;
notify pgrst, 'reload schema';
select 'ok' as pronto;
