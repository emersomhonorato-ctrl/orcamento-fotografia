-- Aviso de exclusão das fotos (contrato: guardadas por 90 dias após a entrega)
-- O cliente abre /aviso/<codigo>, lê o aviso e confirma que está ciente.
-- Fica gravado como prova: nome digitado, data/hora do servidor, texto exato do aviso e o aparelho.

alter table public.photo_deliveries
  add column if not exists deletion_notice_sent_at timestamptz,
  add column if not exists deletion_ack_at timestamptz,
  add column if not exists deletion_ack_name text,
  add column if not exists deletion_ack_text text,
  add column if not exists deletion_ack_agent text;

-- data da entrega: selo "Digital entregue" (da entrega ou da seleção); se não tiver, a criação da entrega
create or replace function public.delivery_delivered_at(d public.photo_deliveries)
returns timestamptz
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(
    d.digital_delivered_at,
    (select min(s.digital_delivered_at) from public.photo_selections s where s.delivery_id = d.id),
    d.created_at
  );
$fn$;

create or replace function public.get_deletion_notice(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  d public.photo_deliveries;
  delivered timestamptz;
begin
  select * into d from public.photo_deliveries where slug = lower(trim(p_slug));
  if not found then return null; end if;
  delivered := public.delivery_delivered_at(d);
  return jsonb_build_object(
    'client_name', d.client_name,
    'title', d.title,
    'event_date', d.event_date,
    'delivered_at', delivered,
    'delete_on', ((delivered at time zone 'America/Sao_Paulo')::date + 90),
    'ack_at', d.deletion_ack_at,
    'ack_name', d.deletion_ack_name
  );
end;
$fn$;

create or replace function public.ack_deletion_notice(p_slug text, p_name text, p_text text, p_agent text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $fn$
declare
  d public.photo_deliveries;
  nm text := left(trim(coalesce(p_name, '')), 120);
begin
  if length(nm) < 5 or position(' ' in nm) = 0 then
    return jsonb_build_object('ok', false, 'error', 'Digite seu nome completo.');
  end if;
  select * into d from public.photo_deliveries where slug = lower(trim(p_slug)) for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Aviso não encontrado.'); end if;
  if d.deletion_ack_at is not null then
    return jsonb_build_object('ok', true, 'ack_at', d.deletion_ack_at, 'ack_name', d.deletion_ack_name);
  end if;
  update public.photo_deliveries
     set deletion_ack_at = now(),
         deletion_ack_name = nm,
         deletion_ack_text = left(coalesce(p_text, ''), 4000),
         deletion_ack_agent = left(coalesce(p_agent, ''), 400)
   where id = d.id
   returning deletion_ack_at into d.deletion_ack_at;
  return jsonb_build_object('ok', true, 'ack_at', d.deletion_ack_at, 'ack_name', nm);
end;
$fn$;

revoke all on function public.delivery_delivered_at(public.photo_deliveries) from public;
grant execute on function public.get_deletion_notice(text) to anon, authenticated;
grant execute on function public.ack_deletion_notice(text, text, text, text) to anon, authenticated;
