-- =====================================================================
--  PASCOM — PARÓQUIA NOSSA SENHORA DO ROSÁRIO
--  ETAPA 1: BANCO DE DADOS COMPLETO (Supabase)
--
--  Como usar: Supabase > SQL Editor > New query > cole TUDO > Run.
--  Rode UMA vez, no projeto novo (pascom-rosario).
--  Antes: Authentication > Sign In / Providers > Email > desligue "Confirm email".
-- =====================================================================

-- Tarefas automáticas (limpeza do histórico)
create extension if not exists pg_cron;

-- =====================================================================
-- 1. CONFIGURAÇÕES DO SISTEMA (uma linha só, editada pelo coordenador)
-- =====================================================================
create table public.config (
  id                      int primary key default 1 check (id = 1),
  nome_sistema            text not null default 'PASCOM',
  subtitulo               text default 'Paróquia Nossa Senhora do Rosário',
  logo_url                text,          -- logo para fundo escuro (tela de entrada, cabeçalho)
  logo_clara_url          text,          -- logo para fundo claro (PDF, imagem da escala)
  marca_url               text,          -- símbolo pequeno (cabeçalho, abertura); vazio = brasão
  paroquia_nome           text default 'Paróquia Nossa Senhora do Rosário',
  paroquia_logo_url       text,
  frase_rodape            text default 'Comunicar é evangelizar.',
  links                   jsonb not null default '[]'::jsonb,  -- [{ "nome": "Grupo da PASCOM", "url": "https://..." }]
  contatos                jsonb not null default '[]'::jsonb,  -- [{ "nome": "Coordenação", "telefone": "5587999999999" }]
  gostos_opcoes           text[] not null default array['Fotos','Vídeos','Artes','Transmissão ao vivo'],
  limite_mensal           int not null default 2 check (limite_mensal between 1 and 10),           -- máx. de vezes servindo por mês
  limite_postagem_mensal  int not null default 4 check (limite_postagem_mensal between 1 and 31),  -- máx. de vezes postando por mês
  duracao_padrao_min      int not null default 90 check (duracao_padrao_min between 30 and 300),  -- missa sem horário de término
  chegada_min             int not null default 30 check (chegada_min between 0 and 180),          -- chegar X minutos antes
  frase_aniversario       text default 'Feliz aniversário, {nome}! 🎉 Que Nossa Senhora do Rosário interceda por você e que Deus abençoe sua vida com muita paz e alegria. Obrigado por evangelizar com a gente na PASCOM! 📸',
  msg_arte                text default E'Oi, {nome}! Tudo bem? 🎨\nPreciso de uma arte para a PASCOM:\n\n📌 *Sobre:* {assunto}\n📅 *Para o dia:* {dia}\n📝 *Detalhes:* {detalhes}\n\nVocê consegue me ajudar? Obrigado(a)! 🙏',
  espera_titulo           text,          -- tela de quem aguarda aprovação (vazio = texto padrão do app)
  espera_texto            text,
  espera_rodape           text,
  msg_bloqueado           text,
  atualizado_em           timestamptz default now()
);
insert into public.config (id) values (1);

-- Contas de coordenador (cada um com seu e-mail e senha)
create table public.coordenadores (
  user_id uuid primary key references auth.users on delete cascade,
  nome    text,
  email   text
);

-- =====================================================================
-- 2. MEMBROS
-- =====================================================================
create table public.membros (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid unique references auth.users on delete set null, -- null = cadastrado pelo coordenador, sem app
  nome_completo     text not null,
  apelido           text not null,                       -- nome que aparece no perfil e na escala
  telefone          text not null unique check (telefone ~ '^[0-9]{12,13}$'),  -- ex: 5587999999999
  foto_url          text,
  ativo             boolean not null default true,       -- inativo = fora das próximas escalas
  insta             boolean not null default false,      -- 📲 tem acesso ao Instagram da paróquia (só o coordenador marca)
  gostos            text[] not null default '{}',        -- o que gosta de fazer: Fotos, Vídeos, Artes...
  aniversario       text check (aniversario is null or aniversario ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'), -- "MM-DD"
  tutorial_visto_em timestamptz,                         -- para marcar as dicas novas
  status            text not null default 'aprovado'      -- quem cria a conta pelo app fica 'pendente' até a coordenação aceitar
                    check (status in ('pendente', 'aprovado', 'bloqueado')),
  pedido_em         timestamptz,                          -- quando pediu para entrar
  criado_em         timestamptz default now()
);

-- =====================================================================
-- 3. IGREJAS, HORÁRIOS, EXCEÇÕES, EVENTOS E FESTIVIDADES
-- =====================================================================
create table public.igrejas (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null,
  endereco    text,
  maps_url    text,
  ativa       boolean not null default true,     -- inativa = em reforma, sai da escala
  ordem       int default 0,
  cor         text,                               -- ex.: #a33f48
  foto_url    text,
  chegada_min int check (chegada_min is null or chegada_min between 0 and 180), -- null = usa o padrão
  criado_em   timestamptz default now()
);

-- Missas que se repetem (toda semana, ou em semanas do mês)
create table public.horarios (
  id            uuid primary key default gen_random_uuid(),
  igreja_id     uuid not null references public.igrejas on delete cascade,
  dia_semana    smallint not null check (dia_semana between 0 and 6),  -- 0=domingo ... 6=sábado
  hora_inicio   time not null,
  hora_fim      time,
  semanas       smallint[] check (semanas is null or semanas <@ array[1,2,3,4,5,-1]::smallint[]), -- null = toda semana; -1 = última
  vagas         smallint not null default 1 check (vagas between 0 and 10),  -- quantas pessoas servem
  com_postagem  boolean not null default true,                               -- precisa de alguém para postar
  ativo         boolean not null default true
);

-- Dia em que uma missa fixa NÃO acontece
create table public.horario_excecoes (
  id         bigint generated always as identity primary key,
  horario_id uuid not null references public.horarios on delete cascade,
  data       date not null,
  motivo     text,
  unique (horario_id, data)
);

-- Eventos avulsos (Missa de Natal, Ano Novo...) — o coordenador escolhe as pessoas
create table public.eventos (
  id           uuid primary key default gen_random_uuid(),
  titulo       text not null,
  igreja_id    uuid references public.igrejas on delete set null,
  local        text,
  maps_url     text,
  data         date not null,
  hora_inicio  time not null,
  hora_fim     time,
  vagas        smallint not null default 1 check (vagas between 0 and 10),
  com_postagem boolean not null default true,
  chegada_min  int check (chegada_min is null or chegada_min between 0 and 180),
  pasta_url    text,
  observacao   text,
  criado_em    timestamptz default now()
);

-- Festividades (ex.: Festa de São Cristóvão, 10/07 a 19/07)
create table public.festividades (
  id               uuid primary key default gen_random_uuid(),
  titulo           text not null,
  igreja_id        uuid references public.igrejas on delete set null,
  data_inicio      date not null,
  data_fim         date not null,
  hora_inicio      time not null,              -- horário padrão dos dias
  hora_fim         time,
  vagas            smallint not null default 1 check (vagas between 0 and 10),
  com_postagem     boolean not null default true,
  chegada_min      int check (chegada_min is null or chegada_min between 0 and 180),
  igrejas_mantidas uuid[] not null default '{}', -- missas fixas que CONTINUAM durante a festa
  observacao       text,
  criado_em        timestamptz default now(),
  check (data_fim >= data_inicio)
);

-- Ajuste de um dia da festa (outro horário, ou 2 celebrações no mesmo dia)
create table public.festividade_ajustes (
  id             uuid primary key default gen_random_uuid(),
  festividade_id uuid not null references public.festividades on delete cascade,
  data           date not null,
  hora_inicio    time not null,
  hora_fim       time,
  nota           text
);

-- Quem marcou "NÃO posso servir nessa festa"
create table public.festividade_indisponivel (
  membro_id      uuid not null references public.membros on delete cascade,
  festividade_id uuid not null references public.festividades on delete cascade,
  primary key (membro_id, festividade_id)
);

-- Onde/quando cada membro PODE ou PREFERE servir
create table public.disponibilidade (
  id         bigint generated always as identity primary key,
  membro_id  uuid not null references public.membros on delete cascade,
  horario_id uuid references public.horarios on delete cascade,
  evento_id  uuid references public.eventos  on delete cascade,
  nivel      text not null check (nivel in ('pode','prefere')),
  check ((horario_id is null) <> (evento_id is null)),
  unique (membro_id, horario_id),
  unique (membro_id, evento_id)
);

-- =====================================================================
-- 4. ESCALAS
-- =====================================================================
create table public.escalas (
  id           uuid primary key default gen_random_uuid(),
  ano          int not null,
  mes          int not null check (mes between 1 and 12),
  status       text not null default 'rascunho' check (status in ('rascunho','publicada')),
  criada_em    timestamptz default now(),
  publicada_em timestamptz,
  unique (ano, mes)
);

-- Cada missa/evento/dia de festa (cópia "congelada" na hora de gerar)
-- escala_id vazio = celebração de EVENTO (aparece assim que salva)
create table public.celebracoes (
  id                uuid primary key default gen_random_uuid(),
  escala_id         uuid references public.escalas on delete cascade,
  data              date not null,
  hora_inicio       time not null,
  hora_fim          time,
  igreja_id         uuid references public.igrejas      on delete set null,
  horario_id        uuid references public.horarios     on delete set null,
  evento_id         uuid references public.eventos      on delete cascade,
  festividade_id    uuid references public.festividades on delete cascade,
  titulo            text not null,
  local             text,
  vagas             smallint not null default 1 check (vagas between 0 and 10),
  com_postagem      boolean not null default true,
  chegada_min       int,                   -- null = usa o da igreja ou o padrão
  pasta_url         text,                  -- pasta opcional das fotos/vídeos desse dia
  presenca_liberada boolean not null default false
);

-- Quem está em cada celebração:
--   funcao 'serve' = vai à missa fotografar/filmar
--   funcao 'posta' = recebe o material e posta (pode ser alguém que também está servindo)
create table public.alocacoes (
  id                  uuid primary key default gen_random_uuid(),
  celebracao_id       uuid not null references public.celebracoes on delete cascade,
  funcao              text not null default 'serve' check (funcao in ('serve','posta')),
  membro_id           uuid not null references public.membros on delete cascade,
  travado             boolean not null default false,   -- rascunho: fica ao gerar de novo
  nao_pode            boolean not null default false,   -- marcou "não posso ir"
  presenca            boolean,                          -- só para quem serve (null = não marcou)
  presenca_marcada_em timestamptz,
  material_enviado    boolean not null default false,   -- só para quem serve
  material_enviado_em timestamptz,
  unique (celebracao_id, membro_id, funcao)
);
-- No máximo UMA pessoa postando por celebração
create unique index alocacoes_uma_postagem on public.alocacoes (celebracao_id) where funcao = 'posta';

-- Trocas entre membros (sempre da mesma função: serve com serve, posta com posta)
create table public.trocas (
  id               uuid primary key default gen_random_uuid(),
  alocacao_origem  uuid not null references public.alocacoes on delete cascade,
  alocacao_destino uuid references public.alocacoes on delete cascade,   -- null = só substituição
  solicitante_id   uuid not null references public.membros on delete cascade,
  destinatario_id  uuid not null references public.membros on delete cascade,
  status           text not null default 'pendente'
                   check (status in ('pendente','aceita','recusada','cancelada')),
  criada_em        timestamptz default now(),
  respondida_em    timestamptz
);

-- Histórico permanente de quem serviu/postou (as escalas antigas são apagadas,
-- mas antes vão para cá — usado no rodízio e na assiduidade)
create table public.servicos_arquivo (
  id               bigint generated always as identity primary key,
  membro_id        uuid not null references public.membros on delete cascade,
  data             date not null,
  hora_inicio      time,
  titulo           text,
  igreja_id        uuid,
  tipo             text,      -- 'missa' | 'festa' | 'evento'
  funcao           text,      -- 'serve' | 'posta'
  presenca         boolean,
  material_enviado boolean,
  arquivado_em     timestamptz default now()
);

-- Histórico de ações da coordenação (limpo sozinho depois de 7 dias)
create table public.historico (
  id          bigint generated always as identity primary key,
  coordenador text,          -- nome de quem fez (ou "Sistema")
  acao        text not null,
  detalhes    text,
  criado_em   timestamptz default now()
);

-- =====================================================================
-- 5. DICAS (tutorial editável pelo coordenador)
-- =====================================================================
create table public.tutorial_secoes (
  id        uuid primary key default gen_random_uuid(),
  titulo    text not null,
  icone     text default '💡',
  ordem     int not null default 0,
  criado_em timestamptz default now()
);

create table public.tutorial_itens (
  id            uuid primary key default gen_random_uuid(),
  secao_id      uuid not null references public.tutorial_secoes on delete cascade,
  texto         text not null,
  destaque      boolean not null default false,   -- aparece como recado em destaque
  ordem         int not null default 0,
  criado_em     timestamptz default now(),
  atualizado_em timestamptz default now()         -- mais novo que tutorial_visto_em = "Novo"
);

-- Índices
create index on public.horarios (igreja_id);
create index on public.disponibilidade (membro_id);
create index on public.festividade_ajustes (festividade_id, data);
create index on public.celebracoes (escala_id, data);
create index on public.celebracoes (data);
create index on public.celebracoes (evento_id);
create index on public.celebracoes (festividade_id);
create index on public.alocacoes (celebracao_id);
create index on public.alocacoes (membro_id);
create index on public.trocas (destinatario_id, status);
create index on public.servicos_arquivo (membro_id, data);
create index on public.tutorial_itens (secao_id, ordem);

-- =====================================================================
-- 6. FUNÇÕES AUXILIARES
-- =====================================================================
-- Quem está logado é coordenador?
create or replace function public.is_coord() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from coordenadores where user_id = auth.uid());
$$;

-- id do membro logado
create or replace function public.meu_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from membros where user_id = auth.uid();
$$;

-- Quem está logado pode usar o app? (coordenador ou membro aprovado)
create or replace function public.aprovado() returns boolean
language sql stable security definer set search_path = public as $$
  select is_coord() or exists (select 1 from membros where user_id = auth.uid() and status = 'aprovado');
$$;

-- Hora local (Pernambuco)
create or replace function public.agora_local() returns timestamp
language sql stable as $$ select (now() at time zone 'America/Recife'); $$;

-- A alocação é minha?
create or replace function public.eh_minha_alocacao(p_alocacao uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from alocacoes where id = p_alocacao and membro_id = meu_id());
$$;

-- Início e fim (hora local) de uma celebração
create or replace function public.inicio_celebracao(c celebracoes) returns timestamp
language sql stable as $$ select c.data + c.hora_inicio; $$;

create or replace function public.fim_celebracao(c celebracoes) returns timestamp
language sql stable security definer set search_path = public as $$
  select case
    when c.hora_fim is null then c.data + c.hora_inicio
         + make_interval(mins => (select duracao_padrao_min from config where id = 1))
    when c.hora_fim < c.hora_inicio then c.data + c.hora_fim + interval '1 day'  -- passou da meia-noite
    else c.data + c.hora_fim
  end;
$$;

-- =====================================================================
-- 7. GATILHOS (rodam sozinhos)
-- =====================================================================

-- 7.1 Quem cria conta no app vira membro.
--     Se o coordenador já tinha cadastrado o telefone, a conta é ligada a ele.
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

create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.novo_usuario();

-- 7.2 O membro não muda nome completo, telefone nem o selo do Insta
--     (só o coordenador ou as funções do sistema)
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

create trigger proteger_membro
  before update on public.membros
  for each row execute function public.proteger_membro();

-- 7.3 Se o coordenador mudar o telefone, o login (que usa o telefone) acompanha
create or replace function public.sincronizar_login() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if new.user_id is not null and new.telefone is distinct from old.telefone then
    update auth.users
       set email = new.telefone || '@pascom.app',
           raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('telefone', new.telefone)
     where id = new.user_id;
  end if;
  return new;
end $$;

create trigger sincronizar_login
  after update of telefone on public.membros
  for each row execute function public.sincronizar_login();

-- 7.4 Ao excluir um membro, a conta dele no app também é apagada
create or replace function public.ao_excluir_membro() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if old.user_id is not null then
    delete from auth.users where id = old.user_id;
  end if;
  return old;
end $$;

create trigger ao_excluir_membro
  after delete on public.membros
  for each row execute function public.ao_excluir_membro();

-- 7.5 Guardar só 2 meses: ao criar a escala de FEVEREIRO, a de DEZEMBRO some.
--     Antes de sumir, quem serviu/postou vai para o histórico permanente.
create or replace function public.limpar_escalas_antigas() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('pascom.arquivar', '1', true);
  delete from escalas where (ano * 12 + mes) < (new.ano * 12 + new.mes) - 1;
  -- eventos antigos (sem escala) também saem, depois de arquivados
  delete from eventos
   where data < make_date(new.ano, new.mes, 1) - interval '1 month';
  perform set_config('pascom.arquivar', '', true);
  return new;
end $$;

create trigger limpar_escalas_antigas
  after insert on public.escalas
  for each row execute function public.limpar_escalas_antigas();

-- Arquiva (só na limpeza automática; se o coordenador apagar no botão, some tudo)
create or replace function public.arquivar_celebracoes(p_ids uuid[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into servicos_arquivo (membro_id, data, hora_inicio, titulo, igreja_id, tipo, funcao, presenca, material_enviado)
  select a.membro_id, c.data, c.hora_inicio, c.titulo, c.igreja_id,
         case when c.festividade_id is not null then 'festa' when c.evento_id is not null then 'evento' else 'missa' end,
         a.funcao, a.presenca, a.material_enviado
    from celebracoes c
    join alocacoes a on a.celebracao_id = c.id
   where c.id = any(p_ids);
end $$;

create or replace function public.arquivar_escala() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('pascom.arquivar', true), '') = '1' and old.status = 'publicada' then
    perform arquivar_celebracoes(array(select id from celebracoes where escala_id = old.id));
  end if;
  return old;
end $$;

create trigger arquivar_escala
  before delete on public.escalas
  for each row execute function public.arquivar_escala();

create or replace function public.arquivar_evento() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('pascom.arquivar', true), '') = '1' then
    perform arquivar_celebracoes(array(select id from celebracoes where evento_id = old.id));
  end if;
  return old;
end $$;

create trigger arquivar_evento
  before delete on public.eventos
  for each row execute function public.arquivar_evento();

-- 7.6 Dica editada vira "Nova" de novo
create or replace function public.tutorial_atualizado() returns trigger
language plpgsql as $$
begin
  if new.texto is distinct from old.texto or new.destaque is distinct from old.destaque then
    new.atualizado_em := now();
  end if;
  return new;
end $$;

create trigger tutorial_atualizado
  before update on public.tutorial_itens
  for each row execute function public.tutorial_atualizado();

-- =====================================================================
-- 8. FUNÇÕES QUE O APP CHAMA (RPC)
-- =====================================================================

-- 8.1 Marcar / desmarcar "não posso ir"
create or replace function public.marcar_nao_posso(p_alocacao uuid, p_valor boolean) returns void
language plpgsql security definer set search_path = public as $$
declare c celebracoes; a alocacoes; nome text;
begin
  if not eh_minha_alocacao(p_alocacao) then raise exception 'Você não está nessa escala.'; end if;
  select * into a from alocacoes where id = p_alocacao;
  select * into c from celebracoes where id = a.celebracao_id;
  if p_valor and inicio_celebracao(c) <= agora_local() then raise exception 'Esse dia já passou.'; end if;
  update alocacoes set nao_pode = p_valor where id = p_alocacao;
  select apelido into nome from membros where id = meu_id();
  insert into historico (coordenador, acao, detalhes)
  values ('Sistema', case when p_valor then 'Não pode ir' else 'Voltou a poder ir' end,
          nome || case when a.funcao = 'posta' then ' (postagem)' else '' end || ' · ' || c.titulo || ' ' || to_char(c.data, 'DD/MM'));
  if not p_valor then
    update trocas set status = 'cancelada', respondida_em = now()
     where alocacao_origem = p_alocacao and status = 'pendente';
  end if;
end $$;

-- 8.2 Pedir troca (a outra pessoa precisa aceitar)
create or replace function public.pedir_troca(p_alocacao uuid, p_destinatario uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare t uuid; a alocacoes; c celebracoes; dest membros;
begin
  if not eh_minha_alocacao(p_alocacao) then raise exception 'Você não está nessa escala.'; end if;
  select * into a from alocacoes where id = p_alocacao;
  select * into c from celebracoes where id = a.celebracao_id;
  if inicio_celebracao(c) <= agora_local() then raise exception 'Esse dia já passou.'; end if;
  select * into dest from membros where id = p_destinatario;
  if dest.id is null then raise exception 'Pessoa não encontrada.'; end if;
  if dest.id = meu_id() then raise exception 'Escolha outra pessoa.'; end if;
  if dest.user_id is null then raise exception 'Essa pessoa ainda não tem o app. Peça ao coordenador para fazer a troca.'; end if;
  if a.funcao = 'posta' and not dest.insta then raise exception 'Só quem tem acesso ao Instagram pode assumir a postagem.'; end if;
  if exists (select 1 from trocas where alocacao_origem = p_alocacao and destinatario_id = p_destinatario and status = 'pendente') then
    raise exception 'Você já mandou um pedido para essa pessoa.';
  end if;
  insert into trocas (alocacao_origem, solicitante_id, destinatario_id)
  values (p_alocacao, meu_id(), p_destinatario) returning id into t;
  return t;
end $$;

-- 8.3 Aceitar troca. p_destino = a data MINHA (mesma função) que o outro vai assumir
--     (null = só substituição, quando eu não tenho data para dar)
create or replace function public.aceitar_troca(p_troca uuid, p_destino uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  t trocas; dest membros; sol membros; orig alocacoes; d alocacoes; co celebracoes; cd celebracoes;
begin
  select * into t from trocas where id = p_troca for update;
  if t.id is null or t.status <> 'pendente' then raise exception 'Essa troca não está mais disponível.'; end if;
  if t.destinatario_id <> meu_id() then raise exception 'Essa solicitação não é para você.'; end if;
  select * into dest from membros where id = t.destinatario_id;
  select * into sol  from membros where id = t.solicitante_id;

  select * into orig from alocacoes where id = t.alocacao_origem for update;
  if orig.id is null or orig.membro_id <> sol.id then raise exception 'Essa escala mudou e a troca não vale mais.'; end if;
  select * into co from celebracoes where id = orig.celebracao_id;
  if inicio_celebracao(co) <= agora_local() then raise exception 'Esse dia já passou.'; end if;
  if orig.funcao = 'posta' and not dest.insta then raise exception 'Só quem tem acesso ao Instagram pode assumir a postagem.'; end if;

  -- quem aceita não pode já ter a mesma função nessa celebração,
  -- nem (para quem serve) já estar servindo em outra missa no mesmo dia
  if exists (select 1 from alocacoes a where a.celebracao_id = co.id and a.membro_id = dest.id and a.funcao = orig.funcao) then
    raise exception 'Você já está nessa celebração com essa função.';
  end if;
  if orig.funcao = 'serve' and exists (
       select 1 from alocacoes a join celebracoes c on c.id = a.celebracao_id
        where c.data = co.data and a.membro_id = dest.id and a.funcao = 'serve'
          and a.id <> coalesce(p_destino, '00000000-0000-0000-0000-000000000000'::uuid)) then
    raise exception 'Você já está escalado(a) servindo nesse dia.';
  end if;

  if p_destino is null then
    update alocacoes set membro_id = dest.id, nao_pode = false, travado = true where id = orig.id;
  else
    select * into d from alocacoes where id = p_destino for update;
    if d.id is null or d.membro_id <> dest.id then raise exception 'Essa data não é sua.'; end if;
    if d.funcao <> orig.funcao then raise exception 'A troca precisa ser da mesma função (servir com servir, postar com postar).'; end if;
    select * into cd from celebracoes where id = d.celebracao_id;
    if inicio_celebracao(cd) <= agora_local() then raise exception 'Essa sua data já passou.'; end if;
    if exists (select 1 from alocacoes a where a.celebracao_id = cd.id and a.membro_id = sol.id and a.funcao = d.funcao) then
      raise exception 'Quem pediu já está nessa sua data. Escolha outra.';
    end if;
    if d.funcao = 'serve' and exists (
         select 1 from alocacoes a join celebracoes c on c.id = a.celebracao_id
          where c.data = cd.data and a.membro_id = sol.id and a.funcao = 'serve' and a.id <> orig.id) then
      raise exception 'Quem pediu já está servindo nessa data. Escolha outra.';
    end if;
    -- troca de verdade: cada um pega a data do outro
    update alocacoes set membro_id = dest.id, nao_pode = false, travado = true where id = orig.id;
    update alocacoes set membro_id = sol.id,  nao_pode = false, travado = true where id = d.id;
  end if;

  update trocas set status = 'aceita', alocacao_destino = p_destino, respondida_em = now() where id = t.id;
  update trocas set status = 'cancelada', respondida_em = now()
   where alocacao_origem = orig.id and status = 'pendente' and id <> t.id;

  insert into historico (coordenador, acao, detalhes)
  values ('Sistema', 'Troca aceita',
          sol.apelido || ' ⇄ ' || dest.apelido || case when orig.funcao = 'posta' then ' (postagem)' else '' end
          || ' · ' || co.titulo || ' ' || to_char(co.data, 'DD/MM')
          || case when p_destino is not null then ' (em troca de ' || cd.titulo || ' ' || to_char(cd.data, 'DD/MM') || ')' else ' (substituição)' end);
end $$;

-- 8.4 Recusar (quem recebeu) ou cancelar (quem pediu)
create or replace function public.responder_troca(p_troca uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare t trocas;
begin
  select * into t from trocas where id = p_troca for update;
  if t.id is null or t.status <> 'pendente' then raise exception 'Essa troca não está mais disponível.'; end if;
  if p_status = 'recusada' and t.destinatario_id <> meu_id() then
    raise exception 'Só quem recebeu pode recusar.';
  elsif p_status = 'cancelada' and t.solicitante_id <> meu_id() then
    raise exception 'Só quem pediu pode cancelar.';
  elsif p_status not in ('recusada','cancelada') then
    raise exception 'Status inválido.';
  end if;
  update trocas set status = p_status, respondida_em = now() where id = t.id;
end $$;

-- 8.5 "Você foi?" (libera depois do término, ou quando o coordenador liberar)
create or replace function public.marcar_presenca(p_alocacao uuid, p_fui boolean) returns void
language plpgsql security definer set search_path = public as $$
declare a alocacoes; c celebracoes;
begin
  if not eh_minha_alocacao(p_alocacao) then raise exception 'Você não está nessa escala.'; end if;
  select * into a from alocacoes where id = p_alocacao;
  if a.funcao <> 'serve' then raise exception 'A presença é só para quem serve na missa.'; end if;
  select * into c from celebracoes where id = a.celebracao_id;
  if not c.presenca_liberada and agora_local() < fim_celebracao(c) then
    raise exception 'A presença libera depois que a celebração terminar.';
  end if;
  update alocacoes set presenca = p_fui, presenca_marcada_em = now() where id = p_alocacao;
end $$;

-- 8.6 "Enviei o material" (mesma regra de horário da presença)
create or replace function public.marcar_material(p_alocacao uuid, p_enviado boolean) returns void
language plpgsql security definer set search_path = public as $$
declare a alocacoes; c celebracoes;
begin
  if not eh_minha_alocacao(p_alocacao) then raise exception 'Você não está nessa escala.'; end if;
  select * into a from alocacoes where id = p_alocacao;
  if a.funcao <> 'serve' then raise exception 'Só quem serve envia material.'; end if;
  select * into c from celebracoes where id = a.celebracao_id;
  if not c.presenca_liberada and agora_local() < fim_celebracao(c) then
    raise exception 'Isso libera depois que a celebração terminar.';
  end if;
  update alocacoes
     set material_enviado = p_enviado,
         material_enviado_em = case when p_enviado then now() end,
         presenca = case when p_enviado then true else presenca end,       -- enviou = foi
         presenca_marcada_em = case when p_enviado and presenca is null then now() else presenca_marcada_em end
   where id = p_alocacao;
end $$;

-- 8.7 O coordenador redefine a senha de um membro que esqueceu
create or replace function public.coord_redefinir_senha(p_membro uuid, p_senha text) returns void
language plpgsql security definer set search_path = public, auth, extensions as $$
declare v_user uuid;
begin
  if not is_coord() then raise exception 'Só o coordenador pode fazer isso.'; end if;
  if p_senha !~ '^[0-9]{6}$' then raise exception 'A senha precisa ter 6 números.'; end if;
  select user_id into v_user from membros where id = p_membro;
  if v_user is null then raise exception 'Esse membro ainda não tem conta no app.'; end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_senha, extensions.gen_salt('bf')), updated_at = now()
   where id = v_user;
end $$;

-- =====================================================================
-- 9. VISÕES (listas prontas)
-- =====================================================================

-- Lista de membros para todos os logados.
-- O telefone completo só aparece de quem posta (📲) ou faz Artes,
-- para os botões "Falar com quem posta" e "Pedir uma arte".
create view public.membros_publico as
  select m.id, m.apelido, m.nome_completo, right(m.telefone, 4) as tel_final,
         m.foto_url, m.ativo, m.insta, m.gostos, m.aniversario,
         (m.user_id is not null) as tem_app,
         case when m.insta or 'Artes' = any(m.gostos) then m.telefone end as whatsapp
    from membros m
   where m.status = 'aprovado' and public.aprovado();

-- Tudo o que cada membro serviu/postou (atual publicado + eventos + arquivado)
create view public.servicos_membros with (security_invoker = true) as
  select a.membro_id, c.data, c.hora_inicio, c.hora_fim, c.titulo, c.igreja_id,
         case when c.festividade_id is not null then 'festa' when c.evento_id is not null then 'evento' else 'missa' end as tipo,
         a.funcao, a.presenca, a.material_enviado, a.id as alocacao_id, c.id as celebracao_id, null::bigint as arquivo_id
    from alocacoes a
    join celebracoes c on c.id = a.celebracao_id
    left join escalas e on e.id = c.escala_id
   where c.escala_id is null or e.status = 'publicada'
  union all
  select s.membro_id, s.data, s.hora_inicio, null, s.titulo, s.igreja_id, s.tipo,
         s.funcao, s.presenca, s.material_enviado, null, null, s.id
    from servicos_arquivo s;

-- =====================================================================
-- 10. SEGURANÇA (RLS): ninguém vê nada sem login
-- =====================================================================
alter table public.config                   enable row level security;
alter table public.coordenadores            enable row level security;
alter table public.membros                  enable row level security;
alter table public.igrejas                  enable row level security;
alter table public.horarios                 enable row level security;
alter table public.horario_excecoes         enable row level security;
alter table public.eventos                  enable row level security;
alter table public.festividades             enable row level security;
alter table public.festividade_ajustes      enable row level security;
alter table public.festividade_indisponivel enable row level security;
alter table public.disponibilidade          enable row level security;
alter table public.escalas                  enable row level security;
alter table public.celebracoes              enable row level security;
alter table public.alocacoes                enable row level security;
alter table public.trocas                   enable row level security;
alter table public.servicos_arquivo         enable row level security;
alter table public.historico                enable row level security;
alter table public.tutorial_secoes          enable row level security;
alter table public.tutorial_itens           enable row level security;

-- Config: nome/logo aparecem na tela de entrada; só coordenador altera
create policy config_ler    on public.config for select to anon, authenticated using (true);
create policy config_editar on public.config for update to authenticated using (is_coord()) with check (is_coord());

-- Coordenadores: só eles veem a lista; cada um muda só o próprio nome
create policy coord_ver      on public.coordenadores for select to authenticated using (is_coord());
create policy coord_meu_nome on public.coordenadores for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Membros: cada um vê/edita o seu; coordenador tudo
create policy membros_ler     on public.membros for select to authenticated using (user_id = auth.uid() or is_coord());
create policy membros_editar  on public.membros for update to authenticated using (user_id = auth.uid() or is_coord()) with check (user_id = auth.uid() or is_coord());
create policy membros_inserir on public.membros for insert to authenticated with check (is_coord());
create policy membros_excluir on public.membros for delete to authenticated using (is_coord());

-- Disponibilidade e "não posso na festa": o próprio membro e o coordenador
create policy disp_todos on public.disponibilidade for all to authenticated
  using (membro_id = meu_id() or is_coord()) with check (membro_id = meu_id() or is_coord());
create policy festind_todos on public.festividade_indisponivel for all to authenticated
  using (membro_id = meu_id() or is_coord()) with check (membro_id = meu_id() or is_coord());

-- Igrejas, horários, exceções, eventos, festas e dicas: quem foi aprovado vê; coordenador mexe
create policy igr_ler    on public.igrejas             for select to authenticated using (aprovado());
create policy igr_coord  on public.igrejas             for all    to authenticated using (is_coord()) with check (is_coord());
create policy hor_ler    on public.horarios            for select to authenticated using (aprovado());
create policy hor_coord  on public.horarios            for all    to authenticated using (is_coord()) with check (is_coord());
create policy exc_ler    on public.horario_excecoes    for select to authenticated using (aprovado());
create policy exc_coord  on public.horario_excecoes    for all    to authenticated using (is_coord()) with check (is_coord());
create policy evt_ler    on public.eventos             for select to authenticated using (aprovado());
create policy evt_coord  on public.eventos             for all    to authenticated using (is_coord()) with check (is_coord());
create policy fest_ler   on public.festividades        for select to authenticated using (aprovado());
create policy fest_coord on public.festividades        for all    to authenticated using (is_coord()) with check (is_coord());
create policy fa_ler     on public.festividade_ajustes for select to authenticated using (aprovado());
create policy fa_coord   on public.festividade_ajustes for all    to authenticated using (is_coord()) with check (is_coord());
create policy tsec_ler   on public.tutorial_secoes     for select to authenticated using (aprovado());
create policy tsec_coord on public.tutorial_secoes     for all    to authenticated using (is_coord()) with check (is_coord());
create policy titem_ler  on public.tutorial_itens      for select to authenticated using (aprovado());
create policy titem_coord on public.tutorial_itens     for all    to authenticated using (is_coord()) with check (is_coord());

-- Escalas: membro vê as publicadas; rascunho só o coordenador
create policy esc_ler   on public.escalas for select to authenticated using (is_coord() or (aprovado() and status = 'publicada'));
create policy esc_coord on public.escalas for all    to authenticated using (is_coord()) with check (is_coord());

-- Celebrações: membro vê do 1º dia do mês atual em diante (mês anterior só o coordenador).
-- Eventos aparecem assim que salvos.
create policy cel_ler on public.celebracoes for select to authenticated
  using (is_coord() or (
    aprovado()
    and data >= date_trunc('month', agora_local())::date
    and (escala_id is null or escala_id in (select id from escalas where status = 'publicada'))
  ));
create policy cel_coord on public.celebracoes for all to authenticated using (is_coord()) with check (is_coord());

-- Alocações: quem vê a celebração vê quem está nela; só o coordenador mexe direto
-- (o membro muda as suas pelas funções: não posso, troca, presença, material)
create policy alo_ler   on public.alocacoes for select to authenticated using (celebracao_id in (select id from celebracoes));
create policy alo_coord on public.alocacoes for all    to authenticated using (is_coord()) with check (is_coord());

-- Trocas: quem pediu, quem recebeu e o coordenador
create policy trocas_ler   on public.trocas for select to authenticated
  using (is_coord() or solicitante_id = meu_id() or destinatario_id = meu_id());
create policy trocas_coord on public.trocas for all to authenticated using (is_coord()) with check (is_coord());

-- Histórico permanente: o próprio membro e o coordenador
create policy arq_ler   on public.servicos_arquivo for select to authenticated using (membro_id = meu_id() or is_coord());
create policy arq_coord on public.servicos_arquivo for all    to authenticated using (is_coord()) with check (is_coord());

-- Histórico de ações: só coordenador
create policy hist_coord on public.historico for all to authenticated using (is_coord()) with check (is_coord());

-- =====================================================================
-- 11. FOTOS E LOGOS (Storage)
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', true)
on conflict (id) do nothing;

create policy fotos_ler on storage.objects for select to authenticated
  using (bucket_id = 'fotos');
-- Cada membro mexe só na pasta dele (fotos/<id-da-conta>/...); coordenador em tudo
create policy fotos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_coord()));
create policy fotos_atualizar on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_coord()));
create policy fotos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_coord()));

-- =====================================================================
-- 12. LIMPEZA AUTOMÁTICA DO HISTÓRICO DE AÇÕES (todo dia às 3h, apaga > 7 dias)
-- =====================================================================
select cron.schedule(
  'limpar-historico-7-dias',
  '0 6 * * *',   -- 06:00 UTC = 03:00 em Pernambuco
  $$ delete from public.historico where criado_em < now() - interval '7 days' $$
);

-- =====================================================================
-- 13. DICAS INICIAIS (o coordenador edita tudo depois no app)
-- =====================================================================
with s as (
  insert into public.tutorial_secoes (titulo, icone, ordem) values
    ('Antes da missa',   '🕐', 1),
    ('Fotos',            '📷', 2),
    ('Vídeos',           '🎥', 3),
    ('Depois da missa',  '📤', 4),
    ('Recado',           '💬', 5)
  returning id, titulo
)
insert into public.tutorial_itens (secao_id, texto, destaque, ordem)
select s.id, i.texto, i.destaque, i.ordem
  from s join (values
    ('Antes da missa',  'Chegue no horário de chegada que aparece no seu card da escala.', false, 1),
    ('Antes da missa',  'Leve o celular carregado e com espaço livre para fotos e vídeos.', false, 2),
    ('Fotos',           'Quando duas pessoas estiverem servindo, combinem o mesmo estilo: evitem filtros ou efeitos diferentes, para as fotos não ficarem com qualidade e aparência diferentes.', false, 1),
    ('Fotos',           'Tire a foto do padre depois que ele abaixar o microfone.', false, 2),
    ('Vídeos',          'Grave sempre na vertical (celular em pé): assim dá para postar nos Stories.', false, 1),
    ('Vídeos',          'Se quiser gravar na horizontal (celular deitado) para o Reels, grave uma sequência organizada da missa: começo, meio e fim.', false, 2),
    ('Vídeos',          'Como os vídeos são enviados sem edição, o ideal é gravar na vertical mesmo, para facilitar o trabalho de quem posta.', false, 3),
    ('Depois da missa', 'Envie as fotos e os vídeos para quem vai postar. No seu card da escala tem o botão que já abre o WhatsApp da pessoa.', false, 1),
    ('Depois da missa', 'Depois de enviar, toque em "Enviei o material".', false, 2),
    ('Recado',          'São apenas alguns cuidados para mantermos um padrão. E, como diz o padre: "estou orientando, não brigando". 💙', true, 1)
  ) as i(secao, texto, destaque, ordem) on i.secao = s.titulo;

-- =====================================================================
-- 14. PERMISSÕES DE ACESSO
-- =====================================================================
grant usage on schema public to anon, authenticated;

-- Logados: acesso às tabelas (as regras RLS filtram o que cada um vê)
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Coordenadores: o app só pode mudar o próprio nome
revoke insert, update, delete on public.coordenadores from authenticated;
grant update (nome) on public.coordenadores to authenticated;

-- Visitantes (antes do login): só o nome e a logo do sistema
grant select on public.config to anon;
revoke all on public.membros_publico  from anon, public;
revoke all on public.servicos_membros from anon, public;
grant select on public.membros_publico, public.servicos_membros to authenticated;

-- Funções: só quem está logado usa
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;

-- O que for criado no futuro já nasce do mesmo jeito
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public revoke execute on functions from public, anon;
alter default privileges in schema public grant execute on functions to authenticated;

notify pgrst, 'reload schema';

-- =====================================================================
-- PRONTO! Agora crie o login do coordenador (veja COORDENADORES_adicionar_ou_remover.sql).
-- =====================================================================
