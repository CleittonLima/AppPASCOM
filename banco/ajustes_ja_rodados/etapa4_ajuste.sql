-- =====================================================================
--  ETAPA 4 — Ajuste: símbolo do app (ícone pequeno)
--  Usado no cabeçalho, na abertura e no menu da coordenação.
--  Vazio = usa o brasão. Cole no SQL Editor e clique em Run (pode rodar de novo).
-- =====================================================================
alter table public.config add column if not exists marca_url text;
notify pgrst, 'reload schema';
