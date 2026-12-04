-- =====================================================================
-- Aba Ensaios: o estúdio troca a data/horário de uma reserva
-- (libera o horário antigo e reserva o novo; ensaio de 1 hora leva os dois horários).
-- Pode rodar mais de uma vez.
-- =====================================================================
create or replace function public.admin_move_booking(p_booking_id uuid, p_slot_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $fn$
declare
  b public.bookings;
  c public.booking_campaigns;
  s public.booking_slots;
  n public.booking_slots;
  v_old_start timestamptz;
begin
  if not public.is_studio_team() then
    raise exception 'Somente a equipe do estúdio pode fazer isso.';
  end if;

  select * into b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'Reserva não encontrada.'; end if;
  if b.status not in ('aguardando_sinal', 'confirmado') then raise exception 'Esta reserva não está ativa.'; end if;
  if b.slot_id = p_slot_id then raise exception 'A reserva já está neste horário.'; end if;

  select * into c from public.booking_campaigns where id = b.campaign_id;
  select * into s from public.booking_slots where id = p_slot_id and campaign_id = b.campaign_id for update;
  if not found then raise exception 'Horário não encontrado nesta agenda.'; end if;
  if s.status <> 'livre' and not (b.is_double and s.id = b.second_slot_id) then
    raise exception 'Este horário não está livre.';
  end if;

  if b.is_double then
    select * into n from public.booking_slots
     where campaign_id = b.campaign_id
       and starts_at = s.starts_at + make_interval(mins => coalesce(c.slot_minutes, 30))
     for update;
    if not found or (n.status <> 'livre' and n.id is distinct from b.slot_id and n.id is distinct from b.second_slot_id) then
      raise exception 'Para o ensaio de 1 hora, o horário seguinte também precisa estar livre.';
    end if;
  end if;

  v_old_start := b.starts_at;

  -- libera o(s) horário(s) antigo(s)
  update public.booking_slots set status = 'livre'
   where id in (b.slot_id, case when b.is_double then b.second_slot_id end)
     and id is distinct from s.id
     and id is distinct from case when b.is_double then n.id end;

  -- reserva o(s) novo(s)
  update public.bookings
     set slot_id = s.id,
         second_slot_id = case when b.is_double then n.id else second_slot_id end,
         starts_at = s.starts_at,
         notes = concat_ws(E'\n', nullif(notes, ''),
           'Remarcado pelo estúdio de ' || to_char(v_old_start at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI')
           || ' para ' || to_char(s.starts_at at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI') || '.')
   where id = b.id
   returning * into b;
  update public.booking_slots set status = 'reservado' where id = s.id;
  if b.is_double then update public.booking_slots set status = 'reservado' where id = n.id; end if;

  return json_build_object('booking', row_to_json(b), 'old_starts_at', v_old_start);
end;
$fn$;
revoke all on function public.admin_move_booking(uuid, uuid) from public, anon;
grant execute on function public.admin_move_booking(uuid, uuid) to authenticated;
notify pgrst, 'reload schema';
select 'ok' as pronto;
