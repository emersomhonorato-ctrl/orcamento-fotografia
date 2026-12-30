-- Várias campanhas de ensaio (Natal, Dia das Mães...): cada uma com os próprios horários e reservas.
-- status: rascunho (em preparação) • no_ar (é a da página /ensaio) • realizada (saiu do ar, fica em "Realizados")
alter table public.booking_campaigns
  add column if not exists status text not null default 'rascunho',
  add column if not exists launched_at timestamptz,
  add column if not exists finished_at timestamptz;

-- O Dia das Mães 2027 tinha sido editado em cima da campanha de Natal: vira uma campanha própria
insert into public.booking_campaigns (
  id, title, subtitle, active, studio_whatsapp, location, packages, extra_photo_price, start_date, end_date, slot_minutes,
  pix_key, pix_name, pix_city, deposit_percent, instructions_pdf_url, instructions_pdf_path, instructions_pdf_name,
  extra_person_price, max_extra_people, allow_full_payment, payment_hold_hours, status
)
select 'dia-das-maes-2027', title, subtitle, false, studio_whatsapp, location, packages, extra_photo_price, start_date, end_date, slot_minutes,
       pix_key, pix_name, pix_city, deposit_percent, instructions_pdf_url, instructions_pdf_path, instructions_pdf_name,
       extra_person_price, max_extra_people, allow_full_payment, payment_hold_hours, 'rascunho'
  from public.booking_campaigns
 where id = 'natal-2026' and title ilike '%m_es%'
on conflict (id) do nothing;

-- A campanha de Natal volta a ter o nome e as datas dela e vai para Realizados
update public.booking_campaigns
   set title = 'Ensaios de Natal 2026', start_date = '2026-11-01', end_date = '2026-12-23',
       active = false, status = 'realizada', launched_at = coalesce(launched_at, created_at), finished_at = coalesce(finished_at, now())
 where id = 'natal-2026' and title ilike '%m_es%';

select string_agg(id || ' | ' || title || ' | ' || status || ' | ativo ' || active::text, ' ## ') as campanhas from public.booking_campaigns;
