-- Planilha AM: quem fotografou cada trabalho (emerson, isabel ou ambos)
alter table public.am_items add column if not exists photographer text;
