-- Proposta com pacotes (Essencial / Completo / Premium): o cliente escolhe no link de aprovação
alter table public.budget_shares add column if not exists chosen_package int;

drop function if exists public.respond_budget_share(text, boolean, text, text, text);

create or replace function public.respond_budget_share(
  p_slug text, p_accept boolean, p_name text default null, p_cpf text default null, p_note text default null,
  p_package int default null
) returns json
language plpgsql
security definer
set search_path = public
as $fn$
declare
  b public.budget_shares;
  v_cpf text := regexp_replace(coalesce(p_cpf, ''), '\D', '', 'g');
  v_count int;
  v_pkg text;
begin
  select * into b from public.budget_shares where slug = lower(trim(p_slug)) for update;
  if not found then raise exception 'Orçamento não encontrado.'; end if;
  if b.status <> 'enviado' then raise exception 'Este orçamento já foi respondido.'; end if;
  if b.expires_at is not null and b.expires_at < (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'Este orçamento venceu. Fale comigo pelo WhatsApp que eu atualizo pra você.';
  end if;
  if p_accept then
    if coalesce(p_name, '') !~ '[^[:space:]]{2,}[[:space:]]+[^[:space:]]{2,}' then
      raise exception 'Informe seu nome completo.';
    end if;
    if length(v_cpf) <> 11 then raise exception 'Informe um CPF válido (11 números).'; end if;
  end if;

  v_count := coalesce(jsonb_array_length(case when jsonb_typeof(b.snapshot->'packages') = 'array' then b.snapshot->'packages' end), 0);
  if p_accept and v_count >= 2 then
    if p_package is null or p_package < 0 or p_package >= v_count then
      raise exception 'Escolha um dos pacotes.';
    end if;
    v_pkg := b.snapshot->'packages'->p_package->>'name';
  end if;

  update public.budget_shares
     set status = case when p_accept then 'aprovado' else 'recusado' end,
         responded_at = now(), updated_at = now(),
         approved_name = case when p_accept then left(trim(p_name), 120) else null end,
         approved_cpf = case when p_accept then v_cpf else null end,
         chosen_package = case when p_accept and v_count >= 2 then p_package else null end,
         response_note = left(nullif(trim(coalesce(p_note, '')), ''), 500)
   where id = b.id;

  begin
    execute 'select private.notify_whatsapp($1)' using
      case when p_accept
        then format('✅ Orçamento APROVADO pelo link: %s — %s%s', coalesce(b.snapshot->>'clientName', ''), coalesce(b.snapshot->>'eventType', ''), case when v_pkg is not null then ' (pacote ' || v_pkg || ')' else '' end)
        else format('❌ Orçamento recusado pelo link: %s — %s', coalesce(b.snapshot->>'clientName', ''), coalesce(nullif(trim(coalesce(p_note, '')), ''), 'sem motivo'))
      end;
  exception when others then null;
  end;

  return json_build_object('status', case when p_accept then 'aprovado' else 'recusado' end, 'package', v_pkg);
end;
$fn$;

revoke all on function public.respond_budget_share(text, boolean, text, text, text, int) from public;
grant execute on function public.respond_budget_share(text, boolean, text, text, text, int) to anon, authenticated;
