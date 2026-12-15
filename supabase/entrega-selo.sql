-- Selo "entregue" (digital / reveladas) também nas entregas que não vieram de uma seleção
alter table public.photo_deliveries add column if not exists digital_delivered_at timestamptz;
alter table public.photo_deliveries add column if not exists prints_delivered_at timestamptz;
notify pgrst, 'reload schema';
select 'ok' as pronto;
