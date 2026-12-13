-- =====================================================================
-- PASCOM · Ajuste da Etapa 7 — APROVAÇÃO DE ENTRADA
-- Rode UMA vez no Supabase (SQL Editor → New query → colar → Run).
--
-- O que muda:
--  • Quem cria a conta fica "aguardando aprovação" e só vê a tela
--    "O que é ser PASCOM" até a coordenação aceitar.
--  • A coordenação pode aceitar, excluir ou bloquear.
--  • A trava fica no banco: quem não foi aprovado não consegue ver
--    escala, equipe, igrejas nem dicas, nem mexendo no navegador.
--  • Quem já está cadastrado hoje continua aprovado.
-- =====================================================================

-- 1) Situação de cada membro
alter table public.membros
  add column if not exists status text not null default 'aprovado'
    check (status in ('pendente', 'aprovado', 'bloqueado')),
  add column if not exists pedido_em timestamptz;

-- 2) Textos da tela de espera (a coordenação edita em Configurações)
alter table public.config
  add column if not exists espera_titulo  text,
  add column if not exists espera_texto   text,
  add column if not exists espera_rodape  text,
  add column if not exists msg_bloqueado  text;

-- 3) Quem está logado pode usar o app? (coordenador ou membro aprovado)
create or replace function public.aprovado() returns boolean
language sql stable security definer set search_path = public as $$
  select is_coord() or exists (select 1 from membros where user_id = auth.uid() and status = 'aprovado');
$$;

-- 4) Conta nova criada pelo app entra como "aguardando".
--    Se a coordenação já tinha cadastrado o telefone, a conta é ligada a ele
--    e continua aprovada.
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_tel text := new.raw_user_meta_data->>'telefone';
begin
  if v_tel is null then return new; end if;          -- conta de coordenador (sem telefone)
  perform set_config('pascom.interno', '1', true);
  update membros set user_id = new.id where telefone = v_tel and user_id is null;
  if not found then
    insert into membros (user_id, nome_completo, apelido, telefone, gostos, status, pedido_em)
    values (new.id,
            new.raw_user_meta_data->>'nome_completo',
            coalesce(nullif(new.raw_user_meta_data->>'apelido', ''), split_part(new.raw_user_meta_data->>'nome_completo', ' ', 1)),
            v_tel,
            coalesce(array(select jsonb_array_elements_text(new.raw_user_meta_data->'gostos')), '{}'),
            'pendente', now());
  end if;
  return new;
end $$;

-- 5) Só a coordenação muda a situação (aprovar/bloquear)
create or replace function public.proteger_membro() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if is_coord() or auth.uid() is null
     or coalesce(current_setting('pascom.interno', true), '') = '1' then
    return new;
  end if;
  if new.nome_completo is distinct from old.nome_completo
     or new.telefone   is distinct from old.telefone
     or new.user_id    is distinct from old.user_id then
    raise exception 'Nome completo e telefone só podem ser alterados pelo coordenador.';
  end if;
  if new.insta is distinct from old.insta then
    raise exception 'Só o coordenador marca quem tem acesso ao Instagram.';
  end if;
  if new.status is distinct from old.status or new.pedido_em is distinct from old.pedido_em then
    raise exception 'Só a coordenação aprova ou bloqueia o acesso.';
  end if;
  return new;
end $$;

-- 6) Lista da equipe: só aprovados aparecem, e só para quem foi aprovado
create or replace view public.membros_publico as
  select m.id, m.apelido, m.nome_completo, right(m.telefone, 4) as tel_final,
         m.foto_url, m.ativo, m.insta, m.gostos, m.aniversario,
         (m.user_id is not null) as tem_app,
         case when m.insta or 'Artes' = any(m.gostos) then m.telefone end as whatsapp
    from membros m
   where m.status = 'aprovado' and public.aprovado();

-- 7) Igrejas, horários, eventos, festas, dicas, escalas e celebrações:
--    só para quem foi aprovado
drop policy if exists igr_ler   on public.igrejas;
drop policy if exists hor_ler   on public.horarios;
drop policy if exists exc_ler   on public.horario_excecoes;
drop policy if exists evt_ler   on public.eventos;
drop policy if exists fest_ler  on public.festividades;
drop policy if exists fa_ler    on public.festividade_ajustes;
drop policy if exists tsec_ler  on public.tutorial_secoes;
drop policy if exists titem_ler on public.tutorial_itens;
drop policy if exists esc_ler   on public.escalas;
drop policy if exists cel_ler   on public.celebracoes;

create policy igr_ler   on public.igrejas             for select to authenticated using (aprovado());
create policy hor_ler   on public.horarios            for select to authenticated using (aprovado());
create policy exc_ler   on public.horario_excecoes    for select to authenticated using (aprovado());
create policy evt_ler   on public.eventos             for select to authenticated using (aprovado());
create policy fest_ler  on public.festividades        for select to authenticated using (aprovado());
create policy fa_ler    on public.festividade_ajustes for select to authenticated using (aprovado());
create policy tsec_ler  on public.tutorial_secoes     for select to authenticated using (aprovado());
create policy titem_ler on public.tutorial_itens      for select to authenticated using (aprovado());
create policy esc_ler   on public.escalas for select to authenticated
  using (is_coord() or (aprovado() and status = 'publicada'));
create policy cel_ler on public.celebracoes for select to authenticated
  using (is_coord() or (
    aprovado()
    and data >= date_trunc('month', agora_local())::date
    and (escala_id is null or escala_id in (select id from escalas where status = 'publicada'))
  ));

grant execute on function public.aprovado() to authenticated;
