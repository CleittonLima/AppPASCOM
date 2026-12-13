-- =====================================================================
--  ETAPA 3 — Ajuste: o app fica só com as cores oficiais
--  (Preto PASCOM + Vermelho Rosário). Tira as colunas de paleta.
--  Cole no SQL Editor do Supabase e clique em Run (pode rodar de novo).
-- =====================================================================
alter table public.config  drop column if exists paleta;
alter table public.membros drop column if exists paleta;
notify pgrst, 'reload schema';
