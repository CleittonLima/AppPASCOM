/* =====================================================================
   ÁREA DO COORDENADOR
   Login (e-mail e senha de cada coordenador) → menu lateral com (pedidos de entrada em pedidos.js):
   Painel · Escala · Membros · Igrejas · Eventos e festas · Dicas · Histórico · Configurações
   Assiduidade · Aniversariantes — a escala fica em escala.js, o acompanhamento em acompanhar.js
   ===================================================================== */
const { $, $$, esc } = UI;
const sb = API.sb;
const raiz = $("#raiz");
const BRASAO = "../icons/brasao.png";
const marca = () => E.config?.marca_url || BRASAO;   // símbolo pequeno (vazio = brasão)
const LOGO_PADRAO = "../icons/logo-pascom.png";
const ICONE_GOSTO = { "Fotos": "📷", "Vídeos": "🎥", "Artes": "🎨", "Transmissão ao vivo": "🔴" };
const iconeGosto = (g) => ICONE_GOSTO[g] || "✨";
const GOSTOS_PADRAO = ["Fotos", "Vídeos", "Artes", "Transmissão ao vivo"];

const E = {               // estado (tudo que foi carregado do banco)
  config: null, nome: null, email: null, uid: null,
  membros: [], disp: [], igrejas: [], excecoes: [], eventos: [], dicas: [], coords: [],
  secao: "painel", filtro: "todos", busca: ""
};

// Executa uma chamada ao banco e traduz o erro
async function q(promessa) {
  const { data, error } = await promessa;
  if (error) {
    let m = API.traduz(error);
    if (/duplicate key.*telefone/i.test(m)) m = "Esse telefone já está cadastrado.";
    else if (/duplicate key/i.test(m)) m = "Esse item já existe.";
    throw new Error(m);
  }
  return data;
}
// Registra no histórico (apaga sozinho depois de 7 dias)
function registrar(acao, detalhes = "") {
  sb.from("historico").insert({ coordenador: E.nome || "Coordenação", acao, detalhes }).then(() => {});
}
const hojeISO = () => UI.isoData(new Date());
const tirarSplash = () => { const s = $(".splash"); s && (s.classList.add("sai"), setTimeout(() => s.remove(), 600)); };

/* ---------------------------------------------------------------------
   INÍCIO
   --------------------------------------------------------------------- */
async function iniciar() {
  try { E.config = await q(sb.from("config").select("*").eq("id", 1).maybeSingle()); } catch (e) { }
  $$(".splash img").forEach((i) => (i.src = marca()));

  if (window.PASCOM_ERRO_LINK) {          // link do e-mail vencido
    history.replaceState(null, "", location.pathname);
    telaLogin(); tirarSplash();
    return UI.aviso("O link expirou ou já foi usado. Peça outro em \"Esqueci minha senha\".", "erro");
  }
  if (window.PASCOM_RECUPERACAO) {        // veio do link "esqueci minha senha"
    await API.usuario();
    history.replaceState(null, "", location.pathname);
    telaNovaSenha(); tirarSplash(); return;
  }
  const u = await API.usuario();
  if (u && (await entrarComoCoordenador())) await abrirPainel();
  else { if (u) await API.sair(); telaLogin(); }
  tirarSplash();
}

// Confere se a conta logada é de coordenador e pega o nome
async function entrarComoCoordenador() {
  try {
    if (!(await q(sb.rpc("is_coord")))) return false;
    const u = await API.usuario();
    const eu = await q(sb.from("coordenadores").select("*").eq("user_id", u.id).maybeSingle());
    E.nome = eu?.nome || u.email.split("@")[0];
    E.email = u.email; E.uid = u.id;
    return true;
  } catch (e) { return false; }
}

/* ---------- Login ---------- */
function moldeEntrada(miolo) {
  return `<div class="entrada">
    <div class="entrada-topo"><img class="logo so-brasao" src="${esc(marca())}" alt=""><p>Coordenação · ${esc(E.config?.nome_sistema || "PASCOM")}</p></div>
    <div class="entrada-corpo"><div class="miolo">${miolo}</div></div></div>`;
}

function telaLogin() {
  raiz.innerHTML = moldeEntrada(`
    <h2 class="passo-titulo">Área do coordenador 🔐</h2>
    <p class="passo-sub">Entre com seu e-mail e sua senha.</p>
    <div class="campo"><label for="email">E-mail</label>
      <div class="entrada-campo"><input id="email" type="email" inputmode="email" autocomplete="username" placeholder="seuemail@gmail.com"></div></div>
    <div class="campo"><label for="senha">Senha</label>
      <div class="entrada-campo"><input id="senha" type="password" autocomplete="current-password" placeholder="••••••">
      <button class="link-btn" id="olho" type="button" style="text-decoration:none">👁️</button></div></div>
    <button class="btn btn-primario btn-bloco" id="entrar">Entrar</button>
    <p class="separador"><button class="link-btn" id="esqueci">Esqueci minha senha</button></p>
    <p class="separador"><a href="../index.html" class="link-coord">← Voltar para o app dos membros</a></p>`);
  const em = $("#email"), s = $("#senha");
  try { em.value = localStorage.getItem("pascom-coord-email") || ""; } catch (e) { }
  $("#olho").onclick = () => (s.type = s.type === "password" ? "text" : "password");
  const entrar = () => UI.carregando($("#entrar"), async () => {
    const email = em.value.trim().toLowerCase();
    if (!email || !s.value) return UI.aviso("Preencha o e-mail e a senha.", "erro");
    try {
      await q(sb.auth.signInWithPassword({ email, password: s.value }));
      if (!(await entrarComoCoordenador())) { await API.sair(); throw new Error("Essa conta não é de coordenador."); }
      try { localStorage.setItem("pascom-coord-email", email); } catch (e) { }
      await abrirPainel();
    } catch (e) { UI.aviso(/incorretos/.test(e.message) ? "E-mail ou senha incorretos." : e.message, "erro"); s.select(); }
  });
  $("#entrar").onclick = entrar;
  s.onkeydown = (e) => { if (e.key === "Enter") entrar(); };
  $("#esqueci").onclick = () => esqueciSenha(em.value.trim());
}

// Manda um e-mail com o link para criar uma senha nova
function esqueciSenha(emailInicial = "") {
  UI.folha(`<h3>Esqueci minha senha</h3><p class="sub">Você vai receber um link no e-mail para criar uma senha nova. Olhe também o spam.</p>
    <div class="campo"><label>Seu e-mail de coordenador</label><div class="entrada-campo"><input id="re" type="email" inputmode="email" value="${esc(emailInicial)}"></div></div>
    <button class="btn btn-primario btn-bloco" id="rs">Enviar link</button>`, {
    aoAbrir: (f, fechar) => {
      setTimeout(() => $("#re", f).focus(), 350);
      $("#rs", f).onclick = () => UI.carregando($("#rs", f), async () => {
        const email = $("#re", f).value.trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(email)) return UI.aviso("Digite um e-mail válido.", "erro");
        try {
          await q(sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }));
          fechar();
          UI.folha(`<h3>Pronto! 📩</h3><p class="sub">Se esse e-mail for de um coordenador, o link chega em alguns minutos (olhe o spam). Abra o link <b>neste aparelho</b>.</p>
            <button class="btn btn-primario btn-bloco" data-fechar>Entendi</button>`);
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
    }
  });
}

// Tela que abre pelo link do e-mail
function telaNovaSenha() {
  raiz.innerHTML = moldeEntrada(`
    <h2 class="passo-titulo">Crie sua senha nova 🔑</h2>
    <p class="passo-sub">Mínimo de 6 caracteres.</p>
    <div class="campo"><label>Nova senha</label><div class="entrada-campo"><input id="n1" type="password" autocomplete="new-password"></div></div>
    <div class="campo"><label>Repita</label><div class="entrada-campo"><input id="n2" type="password" autocomplete="new-password"></div></div>
    <button class="btn btn-primario btn-bloco" id="ok">Salvar e entrar</button>`);
  $("#ok").onclick = () => UI.carregando($("#ok"), async () => {
    const a = $("#n1").value, b = $("#n2").value;
    if (a.length < 6) return UI.aviso("A senha precisa ter pelo menos 6 caracteres.", "erro");
    if (a !== b) return UI.aviso("As senhas não são iguais.", "erro");
    try {
      if (!(await API.usuario())) throw new Error("O link expirou. Peça outro em \"Esqueci minha senha\".");
      await q(sb.auth.updateUser({ password: a }));
      if (!(await entrarComoCoordenador())) { await API.sair(); throw new Error("Essa conta não é de coordenador."); }
      registrar("Senha redefinida pelo e-mail");
      UI.aviso("Senha nova salva! 🎉", "ok");
      await abrirPainel();
    } catch (e) { UI.aviso(e.message, "erro"); }
  });
}

/* ---------------------------------------------------------------------
   ESTRUTURA (menu lateral)
   --------------------------------------------------------------------- */
const SECOES = [
  ["painel", "📊", "Painel"], ["pedidos", "🆕", "Pedidos de entrada"], ["escala", "🗓️", "Escala"], ["membros", "👥", "Membros"], ["igrejas", "⛪", "Igrejas"],
  ["eventos", "🎉", "Eventos e festas"], ["assiduidade", "📈", "Assiduidade"], ["aniversarios", "🎂", "Aniversariantes"],
  ["dicas", "💡", "Dicas"], ["historico", "🕘", "Histórico"], ["config", "⚙️", "Configurações"], ["guia", "📘", "Como usar"]
];

async function abrirPainel() {
  raiz.innerHTML = `<div class="cortina" id="cortina"></div>
    <aside class="lateral" id="lateral">
      <div class="marca"><img src="${esc(marca())}" alt=""><div><b>Coordenação</b><small>${esc(E.config?.nome_sistema || "PASCOM")}</small></div></div>
      ${SECOES.map(([id, i, t, breve]) => `<button class="menu-item ${breve ? "breve" : ""}" data-s="${id}"><span class="i">${i}</span>${t}</button>`).join("")}
      <div class="rodape-lateral">
        <div class="quem">Logado como <b>${esc(E.nome)}</b></div>
        <a class="menu-item" href="../index.html#app" style="text-decoration:none"><span class="i">📱</span>Ir para o meu perfil</a>
        <button class="menu-item" id="sair"><span class="i">🚪</span>Sair</button>
      </div>
    </aside>
    <div class="app">
      <header class="topo" id="topo"><button class="hamburguer" id="abrir-menu" aria-label="Menu">☰</button>
        <div class="titulos"><h2 id="titulo"></h2><small>Coordenação</small></div></header>
      <main class="conteudo" id="secao"></main>
    </div>`;
  const menu = (on) => { $("#lateral").classList.toggle("aberta", on); $("#cortina").classList.toggle("on", on); };
  $("#abrir-menu").onclick = () => menu(true);
  $("#cortina").onclick = () => menu(false);
  $$(".lateral [data-s]").forEach((b) => (b.onclick = () => { menu(false); ir(b.dataset.s); }));
  $("#sair").onclick = async () => {
    if (!(await UI.confirmar("Sair da coordenação?", "Vai precisar da senha para entrar de novo. Para só ir ao seu perfil, use \"Ir para o meu perfil\".", "Sair", "btn-perigo"))) return;
    await API.sair(); telaLogin();
  };
  $("#secao").innerHTML = `<div class="esqueleto" style="height:120px;margin-top:10px"></div>`;
  await carregar();
  atualizarContadorPedidos();
  ir(E.secao);
}

async function carregar() {
  try {
    const [cfg, membros, disp, igrejas, exc, evs, dicas] = await Promise.all([
      q(sb.from("config").select("*").eq("id", 1).maybeSingle()),
      q(sb.from("membros").select("*").order("nome_completo")),
      q(sb.from("disponibilidade").select("*")),
      q(sb.from("igrejas").select("*, horarios(*)").order("ordem").order("nome")),
      q(sb.from("horario_excecoes").select("*").gte("data", hojeISO()).order("data")),
      q(sb.from("eventos").select("*").gte("data", hojeISO()).order("data").order("hora_inicio")),
      q(sb.from("tutorial_secoes").select("*, tutorial_itens(*)").order("ordem").order("ordem", { referencedTable: "tutorial_itens" }))
    ]);
    const todos = membros || [];
    // Membros = aprovados. Quem aguarda ou foi bloqueado fica em "Pedidos de entrada".
    E.pedidos = todos.filter((m) => m.status && m.status !== "aprovado");
    Object.assign(E, { config: cfg, membros: todos.filter((m) => !m.status || m.status === "aprovado"), disp: disp || [], igrejas: igrejas || [], excecoes: exc || [], eventos: evs || [], dicas: dicas || [] });
  } catch (e) { UI.aviso(e.message, "erro"); }
}

function ir(secao) {
  E.secao = secao;
  $$(".lateral [data-s]").forEach((b) => b.classList.toggle("ativo", b.dataset.s === secao));
  $("#titulo").textContent = SECOES.find((s) => s[0] === secao)[2];
  const el = $("#secao");
  el.innerHTML = `<div class="aba" id="sec"></div>`;
  window.scrollTo({ top: 0 });
  ({ painel: secPainel, pedidos: secPedidos, escala: secEscala, membros: secMembros, igrejas: secIgrejas, eventos: secEventos, assiduidade: secAssiduidade, aniversarios: secAniversarios, dicas: secDicas, historico: secHistorico, config: secConfig, guia: secGuia })[secao]($("#sec"));
}
const recarregarSecao = async () => { await carregar(); atualizarContadorPedidos(); ir(E.secao); };

/* ---------- Ajudantes ---------- */
const membro = (id) => E.membros.find((m) => m.id === id);
function avatar(m, cls = "sm") {
  return `<div class="avatar ${cls}" ${m.foto_url ? `style="background-image:url('${esc(m.foto_url)}')"` : ""}>${m.foto_url ? "" : UI.iniciais(m.apelido)}</div>`;
}
const alerta = (ico, txt, acao = "") => `<div class="alerta"><span class="ico">${ico}</span><span>${txt}</span>${acao}</div>`;

/* =====================================================================
   PAINEL
   ===================================================================== */
function secPainel(el) {
  const ativos = E.membros.filter((m) => m.ativo);
  const postam = ativos.filter((m) => m.insta);
  const comDisp = new Set(E.disp.map((d) => d.membro_id));
  const semDisp = ativos.filter((m) => !comDisp.has(m.id));
  const semFoto = E.membros.filter((m) => !m.foto_url);
  const semApp = E.membros.filter((m) => !m.user_id);
  const igSemHorario = E.igrejas.filter((i) => i.ativa && !(i.horarios || []).some((h) => h.ativo));
  const prox = UI.proximas({ igrejas: E.igrejas, excecoes: E.excecoes, eventos: E.eventos, duracaoMin: E.config?.duracao_padrao_min || 90, qtd: 6 });
  const ver = (f) => `<button class="btn btn-primario btn-sm" data-f="${f}">Ver</button>`;

  el.innerHTML = `<div class="entra-lista">
    <div class="numeros">
      <div class="numero destaque"><span class="i">👥</span><b>${ativos.length}</b><small>Membros ativos</small></div>
      <div class="numero"><span class="i">📲</span><b>${postam.length}</b><small>Postam no Insta</small></div>
      <div class="numero"><span class="i">⛪</span><b>${E.igrejas.filter((i) => i.ativa).length}</b><small>Igrejas ativas</small></div>
      <div class="numero"><span class="i">⏸️</span><b>${E.membros.length - ativos.length}</b><small>Inativos</small></div>
    </div>
    ${pedidosAguardando().length ? alerta("🆕", `<b>${pedidosAguardando().length}</b> pessoa(s) pediram para entrar na PASCOM.`, `<button class="btn btn-primario btn-sm" data-ir="pedidos">Ver</button>`) : ""}
    ${!E.igrejas.length ? alerta("⛪", "Comece cadastrando as igrejas e os horários das missas.", `<button class="btn btn-primario btn-sm" data-ir="igrejas">Ir</button>`) : ""}
    ${E.membros.length && !postam.length ? alerta("📲", "Ninguém tem o selo do Insta ainda. Marque na ficha de quem tem acesso ao Instagram da paróquia.", `<button class="btn btn-primario btn-sm" data-ir="membros">Ir</button>`) : ""}
    ${igSemHorario.length ? alerta("⛪", `${igSemHorario.length} igreja(s) sem horário: ${igSemHorario.map((i) => esc(i.nome)).join(", ")}`, `<button class="btn btn-primario btn-sm" data-ir="igrejas">Ver</button>`) : ""}
    ${semDisp.length ? alerta("📍", `${semDisp.length} membro(s) ativo(s) ainda não marcaram onde podem servir.`, ver("semdisp")) : ""}
    ${semFoto.length ? alerta("📸", `${semFoto.length} membro(s) sem foto.`, ver("semfoto")) : ""}
    ${semApp.length ? alerta("📵", `${semApp.length} membro(s) cadastrado(s) sem conta no app.`, ver("semapp")) : ""}
    <div class="grade-2">
      <div class="cartao"><h3>⏰ Próximas missas</h3>
        ${prox.length ? prox.map((c) => `<div class="cel"><div class="cel-data ${UI.quando(c.inicio) === "Hoje" ? "hoje" : ""}"><b>${c.inicio.getDate()}</b><small>${UI.MESES_CURTOS[c.inicio.getMonth()]}</small></div>
          <div class="cel-info"><b>${esc(c.titulo)}</b><small>${UI.quando(c.inicio)} · ${UI.hora(`${c.inicio.getHours()}:${String(c.inicio.getMinutes()).padStart(2, "0")}`)}</small></div></div>`).join("")
          : `<div class="vazio"><div class="ico">⛪</div><b>Nenhuma missa</b>Cadastre as igrejas e os horários.</div>`}
      </div>
      <div class="cartao"><h3>⚡ Atalhos</h3>
        <button class="item" data-novo="1"><span class="ico">➕</span><span class="txt"><b>Cadastrar membro</b><small>Para quem precisa de ajuda</small></span><span class="seta">${ICONES.seta}</span></button>
        <button class="item" data-ir="escala"><span class="ico">🗓️</span><span class="txt"><b>Escala do mês</b><small>Gerar, ajustar e publicar</small></span><span class="seta">${ICONES.seta}</span></button>
        <button class="item" data-ir="igrejas"><span class="ico">⛪</span><span class="txt"><b>Igrejas e horários</b><small>Vagas, postagem, exceções</small></span><span class="seta">${ICONES.seta}</span></button>
        <button class="item" data-ir="guia"><span class="ico">📘</span><span class="txt"><b>Como usar o painel</b><small>Guia passo a passo da coordenação</small></span><span class="seta">${ICONES.seta}</span></button>
        <button class="item" data-ir="assiduidade"><span class="ico">📈</span><span class="txt"><b>Assiduidade</b><small>Quem serviu, postou e enviou o material</small></span><span class="seta">${ICONES.seta}</span></button>
        <button class="item" data-ir="dicas"><span class="ico">💡</span><span class="txt"><b>Dicas</b><small>Orientações para a equipe</small></span><span class="seta">${ICONES.seta}</span></button>
        <button class="item" data-ir="config"><span class="ico">⚙️</span><span class="txt"><b>Configurações</b><small>Links, contatos, chegada, logo</small></span><span class="seta">${ICONES.seta}</span></button>
      </div>
    </div>
  </div>`;
  $$("[data-ir]", el).forEach((b) => (b.onclick = () => ir(b.dataset.ir)));
  $$("[data-f]", el).forEach((b) => (b.onclick = () => { E.filtro = b.dataset.f; ir("membros"); }));
  $("[data-novo]", el).onclick = novoMembro;

  // Aniversário hoje
  const anivHoje = E.membros.filter((m) => m.ativo && m.aniversario === UI.hojeMMDD());
  if (anivHoje.length) el.querySelector(".numeros").insertAdjacentHTML("afterend",
    alerta("🎂", `Hoje é aniversário de <b>${anivHoje.map((m) => esc(m.apelido)).join(", ")}</b>!`, `<button class="btn btn-primario btn-sm" data-ir2="aniversarios">Enviar</button>`));
  $$("[data-ir2]", el).forEach((b) => (b.onclick = () => ir(b.dataset.ir2)));

  // Quem não pode ir e ainda não conseguiu troca (carrega depois)
  q(sb.from("alocacoes").select("*, celebracoes(*)").eq("nao_pode", true)).then((lst) => {
    const hoje = hojeISO();
    const pend = (lst || []).filter((a) => a.celebracoes && a.celebracoes.data >= hoje)
      .sort((x, y) => (x.celebracoes.data + x.celebracoes.hora_inicio).localeCompare(y.celebracoes.data + y.celebracoes.hora_inicio));
    if (!pend.length || E.secao !== "painel") return;
    const box = document.createElement("div");
    box.className = "cartao";
    box.innerHTML = `<h3>🙋 Não podem ir e ainda sem troca <span class="chip ac" style="margin-left:auto">${pend.length}</span></h3>
      ${pend.map((a) => { const c = a.celebracoes, m = membro(a.membro_id);
        return `<div class="pessoa">${m ? avatar(m) : ""}<div class="txt"><b>${esc(m?.apelido || "?")}${a.funcao === "posta" ? " · 📲 postagem" : ""}</b>
          <small>${esc(c.titulo)} · ${UI.DIAS_CURTOS[new Date(c.data + "T12:00").getDay()]}, ${c.data.slice(8)}/${c.data.slice(5, 7)} · ${UI.hora(c.hora_inicio)}</small></div>
          ${m ? `<a class="icone-btn" href="https://wa.me/${esc(m.telefone)}" target="_blank" rel="noopener" aria-label="WhatsApp">💬</a>` : ""}
          <button class="icone-btn" data-ver="${c.data}" aria-label="Trocar na escala">🔁</button></div>`; }).join("")}
      <p class="dica" style="margin:8px 4px 0">Toque em 🔁 para abrir a escala e trocar a pessoa, ou em 💬 para falar com ela.</p>`;
    el.querySelector(".numeros")?.after(box);
    box.querySelectorAll("[data-ver]").forEach((b) => (b.onclick = () => { const [a, m] = b.dataset.ver.split("-").map(Number); ESC.ano = a; ESC.mes = m; ir("escala"); }));
  }).catch(() => {});

  // Material ainda sem envio (missas que já passaram)
  carregarEtapa5().then(() => {
    if (E.secao !== "painel") return;
    const sem = (E.servicos || []).filter((s) => (s.funcao || "serve") === "serve" && servicoPassou(s) && !s.material_enviado && s.presenca !== false && s.alocacao_id);
    if (!sem.length) return;
    const box = document.createElement("div");
    box.innerHTML = alerta("⏳", `${sem.length} vez(es) em que quem serviu ainda não marcou o envio do material.`, `<button class="btn btn-primario btn-sm">Ver</button>`);
    box.querySelector("button").onclick = () => { AS.aba = "semenvio"; ir("assiduidade"); };
    el.querySelector(".numeros")?.after(box.firstElementChild);
  });
}

/* =====================================================================
   MEMBROS
   ===================================================================== */
const FILTROS = [
  ["todos", "Todos", () => true],
  ["insta", "📲 Postam", (m) => m.insta],
  ["artes", "🎨 Artes", (m) => (m.gostos || []).includes("Artes")],
  ["inativos", "⏸️ Inativos", (m) => !m.ativo],
  ["semfoto", "📸 Sem foto", (m) => !m.foto_url],
  ["semdisp", "📍 Sem disponibilidade", (m) => !E.disp.some((d) => d.membro_id === m.id)],
  ["semapp", "📵 Sem app", (m) => !m.user_id]
];

function secMembros(el) {
  el.innerHTML = `
    <div class="ferramentas">
      <div class="entrada-campo"><input id="busca" placeholder="🔎 Buscar por nome ou telefone" value="${esc(E.busca)}"></div>
      <button class="btn btn-primario" id="novo">+ Novo</button>
    </div>
    <div class="filtros" id="filtros"></div>
    <div class="lista-membros" id="lista"></div>`;
  const desenhar = () => {
    $("#filtros", el).innerHTML = FILTROS.map(([id, t, f]) =>
      `<button class="tag ${E.filtro === id ? "on" : ""}" data-f="${id}">${t}<small>${E.membros.filter(f).length}</small></button>`).join("");
    $$("[data-f]", el).forEach((b) => (b.onclick = () => { E.filtro = b.dataset.f; desenhar(); }));
    const f = FILTROS.find((x) => x[0] === E.filtro)[2];
    const busca = E.busca.toLowerCase(), num = UI.soNumeros(E.busca);
    const lista = E.membros.filter(f).filter((m) => !busca ||
      m.nome_completo.toLowerCase().includes(busca) || m.apelido.toLowerCase().includes(busca) || (num && m.telefone.includes(num)));
    $("#lista", el).innerHTML = lista.length ? lista.map((m) => `<button class="membro-card ${m.ativo ? "" : "inativo"}" data-id="${m.id}">${avatar(m)}
        <span class="txt"><b>${esc(m.apelido)}</b><small>${esc(m.nome_completo)} · ${esc(UI.telefoneBonito(m.telefone))}</small>
        <span class="chips">${m.insta ? `<span class="chip ac">📲 Insta</span>` : ""}${(m.gostos || []).slice(0, 3).map((g) => `<span class="chip">${iconeGosto(g)} ${esc(g)}</span>`).join("")}
          ${m.ativo ? "" : `<span class="chip">⏸️ Inativo</span>`}${m.user_id ? "" : `<span class="chip">📵 Sem app</span>`}</span></span>
        <span class="seta">${ICONES.seta}</span></button>`).join("")
      : `<div class="cartao"><div class="vazio"><div class="ico">🔎</div><b>Ninguém encontrado</b>${E.membros.length ? "Tente outro filtro ou busca." : "Peça para a equipe criar a conta pelo app."}</div></div>`;
    $$(".membro-card", el).forEach((b) => (b.onclick = () => painelMembro(b.dataset.id)));
  };
  desenhar();
  $("#busca", el).oninput = (e) => { E.busca = e.target.value; desenhar(); };
  $("#novo", el).onclick = novoMembro;
}

function novoMembro() {
  UI.folha(`<h3>Novo membro</h3><p class="sub">Para quem precisa de ajuda. Se a pessoa criar conta depois com o mesmo telefone, a conta é ligada a este cadastro.</p>
    <div class="campo"><label>Nome completo</label><div class="entrada-campo"><input id="n"></div></div>
    <div class="campo"><label>Como quer ser chamado(a)?</label><div class="entrada-campo"><input id="a" maxlength="30"></div></div>
    <div class="campo"><label>Telefone</label><div class="entrada-campo"><span class="prefixo">+55</span><input id="t" type="tel" inputmode="numeric" placeholder="(87) 9 9999-9999"></div></div>
    <button class="btn btn-primario btn-bloco" id="salvar">Cadastrar</button>`, {
    aoAbrir: (f, fechar) => {
      const n = $("#n", f), a = $("#a", f), t = $("#t", f);
      UI.mascaraTelefone(t);
      let mexeu = false; a.oninput = () => (mexeu = true);
      n.oninput = () => { if (!mexeu) a.value = n.value.trim().split(/\s+/)[0] || ""; };
      setTimeout(() => n.focus(), 350);
      $("#salvar", f).onclick = () => UI.carregando($("#salvar", f), async () => {
        const nome = n.value.trim().replace(/\s+/g, " ");
        if (nome.split(" ").length < 2) return UI.aviso("Escreva nome e sobrenome.", "erro");
        if (!a.value.trim()) return UI.aviso("Escreva como quer ser chamado(a).", "erro");
        if (!UI.telefoneValido(t.value)) return UI.aviso("Telefone inválido. Ex.: (87) 9 9999-9999", "erro");
        try {
          const [novo] = await q(sb.from("membros").insert({ nome_completo: nome, apelido: a.value.trim(), telefone: "55" + UI.soNumeros(t.value) }).select());
          registrar("Membro cadastrado", nome);
          fechar(); UI.aviso("Membro cadastrado!", "ok");
          await carregar(); if (E.secao === "membros") ir("membros");
          painelMembro(novo.id);
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
    }
  });
}

/* ---------- Ficha do membro ---------- */
function painelMembro(id) {
  const m = membro(id);
  if (!m) return;
  UI.painel(m.apelido, `<div id="ficha"></div>`, (p, { salvo, fechar }) => desenharFicha($("#ficha", p), id, salvo, fechar));
}

function nomeHorario(hid) {
  for (const ig of E.igrejas) { const h = (ig.horarios || []).find((x) => x.id === hid); if (h) return `${ig.nome} · ${UI.descreverHorario(h, true)}`; }
  return "—";
}

function desenharFicha(el, id, salvo, fecharPainel) {
  const m = membro(id);
  if (!m) return fecharPainel();
  const disp = E.disp.filter((d) => d.membro_id === m.id && d.horario_id).sort((a) => (a.nivel === "prefere" ? -1 : 1));
  const reabrir = async (msg) => { await carregar(); if (msg) UI.aviso(msg, "ok"); salvo(); desenharFicha(el, id, salvo, fecharPainel); if (E.secao === "membros") ir("membros"); };
  const base = E.config?.gostos_opcoes?.length ? E.config.gostos_opcoes : GOSTOS_PADRAO;
  const opcoesGostos = [...base, ...(m.gostos || []).filter((g) => !base.includes(g))];

  el.innerHTML = `<div class="entra-lista">
    <section class="perfil-capa"><div class="perfil-linha">
      <div class="avatar tocar" id="foto" ${m.foto_url ? `style="background-image:url('${esc(m.foto_url)}')"` : ""}>${m.foto_url ? "" : UI.iniciais(m.apelido)}</div>
      <div style="min-width:0"><h1>${esc(m.apelido)}</h1><p class="ola">${esc(m.nome_completo)}</p>
        <div class="chips">${m.user_id ? `<span class="chip escuro">📱 Tem app</span>` : `<span class="chip escuro">📵 Sem app</span>`}
          ${m.aniversario ? `<span class="chip escuro">🎂 ${esc(UI.aniversarioBonito(m.aniversario))}</span>` : ""}</div></div>
    </div></section>

    <div class="cartao">
      <label class="selo-insta ${m.insta ? "on" : ""}"><span style="font-size:26px">📲</span>
        <span class="txt"><b>Tem acesso ao Instagram</b><small>Pode ser escolhido(a) para postar. O telefone fica visível para a equipe mandar o material.</small></span>
        <span class="switch"><input type="checkbox" id="insta" ${m.insta ? "checked" : ""}><span></span></span></label>
    </div>

    <div class="cartao"><h3>✏️ Dados</h3>
      <div class="campo"><label>Nome completo</label><div class="entrada-campo"><input id="f-nome" value="${esc(m.nome_completo)}"></div></div>
      <div class="campo"><label>Como quer ser chamado(a)</label><div class="entrada-campo"><input id="f-apelido" value="${esc(m.apelido)}" maxlength="30"></div></div>
      <div class="campo"><label>Telefone</label><div class="entrada-campo"><span class="prefixo">+55</span><input id="f-tel" type="tel" inputmode="numeric" value="${esc(UI.formatarTelefone(m.telefone.slice(2)))}"></div>
        ${m.user_id ? `<p class="dica" data-fixa="1">Mudar o telefone muda também o login da pessoa.</p>` : ""}</div>
      <button class="btn btn-primario btn-bloco" id="salvar">Salvar dados</button>
    </div>

    <div class="cartao"><h3>🎬 O que gosta de fazer</h3>
      <div class="tags">${opcoesGostos.map((g) => `<button class="tag ${(m.gostos || []).includes(g) ? "on" : ""}" data-g="${esc(g)}">${iconeGosto(g)} ${esc(g)}</button>`).join("")}</div>
      <p class="dica">Toque para marcar ou desmarcar. Salva sozinho.</p>
    </div>

    <div class="cartao">
      <div class="item" style="cursor:default"><span class="ico">⏸️</span><span class="txt"><b>Inativo</b><small>Fica fora das próximas escalas</small></span>
        <label class="switch"><input type="checkbox" id="inativo" ${m.ativo ? "" : "checked"}><span></span></label></div>
      <a class="item" href="https://wa.me/${esc(m.telefone)}" target="_blank" rel="noopener"><span class="ico">💬</span><span class="txt"><b>Chamar no WhatsApp</b><small>${esc(UI.telefoneBonito(m.telefone))}</small></span><span class="seta">${ICONES.seta}</span></a>
      ${m.user_id ? `<button class="item" id="senha"><span class="ico">🔑</span><span class="txt"><b>Redefinir senha</b><small>Para quem esqueceu</small></span><span class="seta">${ICONES.seta}</span></button>` : ""}
    </div>

    <div class="cartao"><h3>📍 Onde e quando pode servir</h3>
      ${disp.length ? disp.map((d) => `<div style="padding:4px 0"><span class="chip ${d.nivel === "prefere" ? "ac" : "escuro"}">${d.nivel === "prefere" ? "Prefere" : "Pode"}</span> ${esc(nomeHorario(d.horario_id))}</div>`).join("")
        : `<span style="color:var(--texto-2)">Ainda não marcou.</span>`}
    </div>

    <button class="btn btn-perigo btn-bloco" id="excluir">🗑️ Excluir membro</button>
  </div>`;

  // Selo do Insta
  $("#insta", el).onchange = async (e) => {
    const v = e.target.checked;
    try { await q(sb.from("membros").update({ insta: v }).eq("id", m.id)); registrar(v ? "Selo do Insta dado" : "Selo do Insta tirado", m.apelido); reabrir(v ? `${m.apelido} agora pode postar 📲` : "Selo tirado."); }
    catch (err) { e.target.checked = !v; UI.aviso(err.message, "erro"); }
  };

  // Foto
  $("#foto", el).onclick = () => UI.folha(`<h3>Foto de ${esc(m.apelido)}</h3><p class="sub">Tire agora ou escolha da galeria.</p>
    <div class="foto-botoes"><button class="btn btn-claro" data-c="1">📷 Câmera</button><button class="btn btn-claro" data-c="0">🖼️ Galeria</button></div>
    ${m.foto_url ? `<button class="btn btn-perigo btn-bloco btn-sm" id="tirar-foto" style="margin-top:10px">Remover foto</button>` : ""}`, {
    aoAbrir: (f, fechar) => {
      $$("[data-c]", f).forEach((b) => (b.onclick = async () => {
        const arq = await UI.escolherFoto(b.dataset.c === "1"); if (!arq) return; fechar();
        try {
          const blob = await UI.recortar(arq, { forma: "circulo", titulo: `Foto de ${m.apelido}` });
          if (!blob) return;
          const caminho = `membros/${m.id}.${blob.type === "image/webp" ? "webp" : "jpg"}`;
          await q(sb.storage.from("fotos").upload(caminho, blob, { upsert: true, contentType: blob.type }));
          const url = sb.storage.from("fotos").getPublicUrl(caminho).data.publicUrl + "?v=" + Date.now();
          await q(sb.from("membros").update({ foto_url: url }).eq("id", m.id));
          registrar("Foto alterada", m.apelido); reabrir("Foto atualizada!");
        } catch (e) { UI.aviso(e.message, "erro"); }
      }));
      const t = $("#tirar-foto", f);
      if (t) t.onclick = async () => { fechar(); try { await q(sb.from("membros").update({ foto_url: null }).eq("id", m.id)); registrar("Foto removida", m.apelido); reabrir("Foto removida."); } catch (e) { UI.aviso(e.message, "erro"); } };
    }
  });

  // Dados
  UI.mascaraTelefone($("#f-tel", el));
  $("#salvar", el).onclick = () => UI.carregando($("#salvar", el), async () => {
    const nome = $("#f-nome", el).value.trim().replace(/\s+/g, " ");
    const apelido = $("#f-apelido", el).value.trim();
    const tel = $("#f-tel", el).value;
    if (nome.split(" ").length < 2) return UI.aviso("Escreva nome e sobrenome.", "erro");
    if (!apelido) return UI.aviso("Escreva como quer ser chamado(a).", "erro");
    if (!UI.telefoneValido(tel)) return UI.aviso("Telefone inválido.", "erro");
    const novo = { nome_completo: nome, apelido, telefone: "55" + UI.soNumeros(tel) };
    const mudou = Object.keys(novo).filter((k) => novo[k] !== m[k]);
    if (!mudou.length) return UI.aviso("Nada mudou.");
    try {
      await q(sb.from("membros").update(novo).eq("id", m.id));
      registrar("Dados alterados", `${m.apelido}: ${mudou.map((k) => ({ nome_completo: "nome", apelido: "apelido", telefone: "telefone" }[k])).join(", ")}`);
      reabrir("Dados salvos!");
    } catch (e) { UI.aviso(e.message, "erro"); }
  });

  // O que gosta de fazer
  $$("[data-g]", el).forEach((b) => (b.onclick = async () => {
    const g = b.dataset.g, tem = (m.gostos || []).includes(g);
    const novos = tem ? m.gostos.filter((x) => x !== g) : [...(m.gostos || []), g];
    b.classList.toggle("on", !tem);
    try { await q(sb.from("membros").update({ gostos: novos }).eq("id", m.id)); m.gostos = novos; salvo(); if (E.secao === "membros") ir("membros"); }
    catch (e) { b.classList.toggle("on", tem); UI.aviso(e.message, "erro"); }
  }));

  // Inativo
  $("#inativo", el).onchange = async (e) => {
    const ativo = !e.target.checked;
    try { await q(sb.from("membros").update({ ativo }).eq("id", m.id)); registrar(ativo ? "Membro ativado" : "Membro inativado", m.apelido); reabrir(); }
    catch (err) { e.target.checked = !e.target.checked; UI.aviso(err.message, "erro"); }
  };

  // Senha
  const bs = $("#senha", el);
  if (bs) bs.onclick = () => UI.folha(`<h3>Nova senha de ${esc(m.apelido)}</h3><p class="sub">6 números. Depois avise a pessoa pelo WhatsApp.</p>
      <div class="pin" id="np"></div><div class="acoes"><button class="btn btn-primario btn-bloco" id="ns">Redefinir</button></div>`, {
    aoAbrir: (f, fechar) => {
      const pin = UI.pin($("#np", f)); setTimeout(() => pin.focar(), 350);
      $("#ns", f).onclick = () => UI.carregando($("#ns", f), async () => {
        const s = pin.valor();
        if (s.length !== 6) return UI.aviso("A senha precisa ter 6 números.", "erro");
        try {
          await q(sb.rpc("coord_redefinir_senha", { p_membro: m.id, p_senha: s }));
          registrar("Senha redefinida", m.apelido); fechar();
          UI.folha(`<h3>Senha redefinida ✅</h3><p class="sub">A nova senha de ${esc(m.apelido)} é <b style="font-size:20px;letter-spacing:.2em">${s}</b></p>
            <a class="btn btn-verde btn-bloco" target="_blank" rel="noopener" href="https://wa.me/${esc(m.telefone)}?text=${encodeURIComponent(`Olá, ${m.apelido}! Sua nova senha do app da PASCOM é: ${s}`)}">💬 Enviar pelo WhatsApp</a>`);
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
    }
  });

  // Excluir
  $("#excluir", el).onclick = async () => {
    if (!(await UI.confirmar(`Excluir ${m.apelido}?`, "Apaga o cadastro, a conta do app e as escalas dessa pessoa. Não dá para desfazer. Se for só uma pausa, prefira marcar como inativo.", "Excluir", "btn-perigo"))) return;
    try { await q(sb.from("membros").delete().eq("id", m.id)); registrar("Membro excluído", m.nome_completo); await carregar(); fecharPainel(); ir("membros"); UI.aviso("Membro excluído.", "ok"); }
    catch (e) { UI.aviso(e.message, "erro"); }
  };
}

/* =====================================================================
   IGREJAS
   ===================================================================== */
const chegadaPadrao = () => E.config?.chegada_min ?? 30;
const textoChegada = (min) => (min == null ? `padrão (${chegadaPadrao()} min antes)` : min === 0 ? "na hora da missa" : `${min} min antes`);
const textoVagas = (h) => `${h.vagas} ${h.vagas === 1 ? "pessoa" : "pessoas"}${h.com_postagem ? " · 📲 posta" : " · sem postagem"}`;

function secIgrejas(el) {
  el.innerHTML = `<div class="ferramentas"><span style="flex:1;color:var(--texto-2);font-size:14px">Toque numa igreja para editar horários, vagas e exceções.</span>
      <button class="btn btn-primario" id="nova">+ Nova igreja</button></div>
    <div class="entra-lista grade-2">${E.igrejas.map((ig) => {
      const hs = (ig.horarios || []).sort((a, b) => a.dia_semana - b.dia_semana || a.hora_inicio.localeCompare(b.hora_inicio));
      return `<div class="cartao igreja-cartao" style="--cor:${UI.corIgreja(ig)};${ig.ativa ? "" : "opacity:.6"}" data-id="${ig.id}">
        <div class="igreja-cabeca">${UI.icoIgreja(ig)}<div class="txt"><b>${esc(ig.nome)}</b><small>${esc(ig.endereco || "Sem endereço")} · chegada ${textoChegada(ig.chegada_min)}</small></div>
          ${ig.ativa ? "" : `<span class="chip">Inativa</span>`}</div>
        <div class="horarios">${hs.map((h) => `<span class="chip ${h.ativo ? "escuro" : ""}">${UI.descreverHorario(h, true)} · ${h.vagas}👥${h.com_postagem ? " 📲" : ""}${h.ativo ? "" : " · pausado"}</span>`).join("") || `<span class="chip">Sem horários</span>`}</div>
      </div>`;
    }).join("") || `<div class="cartao"><div class="vazio"><div class="ico">⛪</div><b>Nenhuma igreja</b>Cadastre a primeira.</div></div>`}</div>`;
  $$("[data-id]", el).forEach((c) => (c.onclick = () => painelIgreja(c.dataset.id)));
  $("#nova", el).onclick = () => formIgreja(null);
}

function formIgreja(ig, aoFim) {
  UI.folha(`<h3>${ig ? "Editar igreja" : "Nova igreja"}</h3>
    <div class="campo"><label>Nome</label><div class="entrada-campo"><input id="in" value="${esc(ig?.nome || "")}" placeholder="Ex.: Capela de São Cristóvão"></div></div>
    <div class="campo"><label>Endereço</label><div class="entrada-campo"><input id="ie" value="${esc(ig?.endereco || "")}" placeholder="Rua, bairro"></div></div>
    <div class="campo"><label>Link do Google Maps</label><div class="entrada-campo"><input id="im" value="${esc(ig?.maps_url || "")}" placeholder="https://maps.app.goo.gl/..."></div>
      <p class="dica" data-fixa="1">No Maps: abra o local → Compartilhar → Copiar link.</p></div>
    <div class="campo"><label>Chegar quantos minutos antes?</label><div class="entrada-campo"><input id="ic" type="number" min="0" max="180" step="5" inputmode="numeric" value="${ig?.chegada_min ?? ""}" placeholder="Padrão: ${chegadaPadrao()}"><span class="prefixo">min</span></div>
      <p class="dica" data-fixa="1">Deixe em branco para usar o padrão das Configurações.</p></div>
    <div class="campo"><label>Cor da igreja</label>
      <label class="cor-escolha"><input type="color" id="icor" value="${UI.corIgreja(ig)}"><span class="cor-amostra" id="iamostra" style="background:${UI.corIgreja(ig)}"></span>
        <span><b>Toque para escolher a cor</b><small id="ihex">${UI.corIgreja(ig)}</small></span></label>
      <p class="dica" data-fixa="1">Aparece na escala e no PDF, para diferenciar as igrejas.</p></div>
    <button class="btn btn-primario btn-bloco" id="is">${ig ? "Salvar" : "Cadastrar"}</button>`, {
    aoAbrir: (f, fechar) => {
      setTimeout(() => $("#in", f).focus(), 350);
      $("#icor", f).oninput = (e) => { $("#iamostra", f).style.background = e.target.value; $("#ihex", f).textContent = e.target.value; };
      $("#is", f).onclick = () => UI.carregando($("#is", f), async () => {
        const ch = $("#ic", f).value.trim();
        const dados = { nome: $("#in", f).value.trim(), endereco: $("#ie", f).value.trim() || null, maps_url: $("#im", f).value.trim() || null,
          cor: $("#icor", f).value, chegada_min: ch === "" ? null : Math.min(180, Math.max(0, parseInt(ch, 10) || 0)) };
        if (!dados.nome) return UI.aviso("Escreva o nome da igreja.", "erro");
        if (dados.maps_url && !/^https?:\/\//.test(dados.maps_url)) return UI.aviso("O link do Maps precisa começar com https://", "erro");
        try {
          if (ig) { await q(sb.from("igrejas").update(dados).eq("id", ig.id)); registrar("Igreja editada", dados.nome); }
          else { const [n] = await q(sb.from("igrejas").insert({ ...dados, ordem: E.igrejas.length }).select()); ig = n; registrar("Igreja cadastrada", dados.nome); }
          fechar(); await carregar(); if (E.secao === "igrejas") ir("igrejas");
          aoFim ? aoFim() : painelIgreja(ig.id);
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
    }
  });
}

function painelIgreja(id) {
  const ig = E.igrejas.find((i) => i.id === id);
  UI.painel(ig.nome, `<div id="fi"></div>`, (p, { salvo, fechar }) => desenharIgreja($("#fi", p), id, salvo, fechar));
}

function desenharIgreja(el, id, salvo, fecharPainel) {
  const ig = E.igrejas.find((i) => i.id === id);
  if (!ig) return fecharPainel();
  const hs = (ig.horarios || []).sort((a, b) => a.dia_semana - b.dia_semana || a.hora_inicio.localeCompare(b.hora_inicio));
  const exc = E.excecoes.filter((x) => hs.some((h) => h.id === x.horario_id));
  const reabrir = async (msg) => { await carregar(); if (msg) UI.aviso(msg, "ok"); salvo(); desenharIgreja(el, id, salvo, fecharPainel); if (E.secao === "igrejas") ir("igrejas"); };

  el.innerHTML = `<div class="entra-lista">
    <div class="cartao" style="border-top:5px solid ${UI.corIgreja(ig)}">
      ${UI.icoIgreja(ig, "grande")}
      <div class="acoes" style="margin:10px 0 14px"><button class="btn btn-claro btn-sm" id="foto-igreja">📷 ${ig.foto_url ? "Trocar foto" : "Colocar foto"}</button>
        ${ig.foto_url ? `<button class="btn btn-fantasma btn-sm" id="tirar-foto-igreja">Tirar foto</button>` : ""}</div>
      <div class="igreja-cabeca"><div class="txt"><b>${esc(ig.nome)}</b><small>${esc(ig.endereco || "Sem endereço")}</small>
        <div class="chips"><span class="chip">🕐 Chegada: ${textoChegada(ig.chegada_min)}</span></div></div>
        <button class="icone-btn" id="editar" aria-label="Editar">✏️</button></div>
      ${ig.maps_url ? `<a class="btn btn-claro btn-bloco btn-sm" style="margin-top:12px" href="${esc(ig.maps_url)}" target="_blank" rel="noopener">📍 Testar link do Maps</a>` : `<p class="dica" style="margin:10px 0 0">Sem link do Maps.</p>`}
      <div class="item" style="cursor:default;margin-top:8px"><span class="ico">🔧</span><span class="txt"><b>Igreja ativa</b><small>Desligue se estiver em reforma: sai das escalas</small></span>
        <label class="switch"><input type="checkbox" id="ativa" ${ig.ativa ? "checked" : ""}><span></span></label></div>
    </div>

    <div class="cartao"><h3>🕐 Horários das missas <button class="btn btn-claro btn-sm mais" id="add-h">+ Horário</button></h3>
      ${hs.map((h) => `<div class="hor-item" style="${h.ativo ? "" : "opacity:.55"}"><div class="txt"><b>${UI.descreverHorario(h)}${h.hora_fim ? ` às ${UI.hora(h.hora_fim)}` : ""}</b>
          <small>${textoVagas(h)}${h.ativo ? "" : " · pausado"}</small></div>
          <button class="icone-btn" data-eh="${h.id}" aria-label="Editar">✏️</button><button class="icone-btn perigo" data-dh="${h.id}" aria-label="Excluir">🗑️</button></div>`).join("")
        || `<p style="color:var(--texto-2);margin:0">Nenhum horário. Adicione as missas que se repetem.</p>`}
    </div>

    <div class="cartao"><h3>🚫 Dias sem missa <button class="btn btn-claro btn-sm mais" id="add-x" ${hs.length ? "" : "disabled"}>+ Exceção</button></h3>
      ${exc.map((x) => { const h = hs.find((y) => y.id === x.horario_id); const d = new Date(x.data + "T12:00");
        return `<div class="hor-item"><div class="txt"><b>${d.getDate()} de ${UI.MESES[d.getMonth()]} · ${UI.hora(h.hora_inicio)}</b><small>${esc(x.motivo || "Sem motivo")}</small></div>
          <button class="icone-btn perigo" data-dx="${x.id}" aria-label="Remover">🗑️</button></div>`; }).join("")
        || `<p style="color:var(--texto-2);margin:0">Nenhuma. Use quando uma missa fixa não for acontecer num dia.</p>`}
    </div>

    <button class="btn btn-perigo btn-bloco" id="excluir">🗑️ Excluir igreja</button>
  </div>`;

  $("#editar", el).onclick = () => formIgreja(ig, () => reabrir("Salvo!"));
  $("#foto-igreja", el).onclick = async () => {
    const arq = await UI.escolherFoto(false); if (!arq) return;
    const blob = await UI.recortar(arq, { forma: "capa", largura: 960, titulo: `Foto: ${ig.nome}` });
    if (!blob) return;
    try {
      UI.aviso("Enviando foto...");
      const caminho = `igrejas/${ig.id}-${Date.now()}.${blob.type === "image/webp" ? "webp" : "jpg"}`;
      await q(sb.storage.from("fotos").upload(caminho, blob, { contentType: blob.type }));
      const url = sb.storage.from("fotos").getPublicUrl(caminho).data.publicUrl;
      await q(sb.from("igrejas").update({ foto_url: url }).eq("id", ig.id));
      registrar("Foto da igreja alterada", ig.nome); reabrir("Foto salva!");
    } catch (e) { UI.aviso(e.message, "erro"); }
  };
  const tf = $("#tirar-foto-igreja", el);
  if (tf) tf.onclick = async () => { try { await q(sb.from("igrejas").update({ foto_url: null }).eq("id", ig.id)); registrar("Foto da igreja removida", ig.nome); reabrir("Foto removida."); } catch (e) { UI.aviso(e.message, "erro"); } };
  $("#ativa", el).onchange = async (e) => {
    try { await q(sb.from("igrejas").update({ ativa: e.target.checked }).eq("id", ig.id)); registrar(e.target.checked ? "Igreja ativada" : "Igreja inativada", ig.nome); reabrir(); }
    catch (err) { e.target.checked = !e.target.checked; UI.aviso(err.message, "erro"); }
  };
  $("#add-h", el).onclick = () => formHorario(ig, null, reabrir);
  $$("[data-eh]", el).forEach((b) => (b.onclick = () => formHorario(ig, hs.find((h) => h.id === b.dataset.eh), reabrir)));
  $$("[data-dh]", el).forEach((b) => (b.onclick = async () => {
    const h = hs.find((x) => x.id === b.dataset.dh);
    if (!(await UI.confirmar("Excluir horário?", `${UI.descreverHorario(h)}: as preferências da equipe para esse horário também somem. Para só pausar, edite e desligue.`, "Excluir", "btn-perigo"))) return;
    try { await q(sb.from("horarios").delete().eq("id", h.id)); registrar("Horário excluído", `${ig.nome} · ${UI.descreverHorario(h, true)}`); reabrir("Excluído."); }
    catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $("#add-x", el).onclick = () => formExcecao(ig, hs, reabrir);
  $$("[data-dx]", el).forEach((b) => (b.onclick = async () => {
    try { await q(sb.from("horario_excecoes").delete().eq("id", b.dataset.dx)); registrar("Exceção removida", ig.nome); reabrir("Removida."); }
    catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $("#excluir", el).onclick = async () => {
    if (!(await UI.confirmar(`Excluir ${ig.nome}?`, "Apaga a igreja, os horários e as preferências da equipe. Se for só reforma, prefira desligar 'Igreja ativa'.", "Excluir", "btn-perigo"))) return;
    try { await q(sb.from("igrejas").delete().eq("id", ig.id)); registrar("Igreja excluída", ig.nome); await carregar(); fecharPainel(); ir("igrejas"); UI.aviso("Igreja excluída.", "ok"); }
    catch (e) { UI.aviso(e.message, "erro"); }
  };
}

function formHorario(ig, h, aoFim) {
  const hhmm = (t) => (t ? t.slice(0, 5) : "");
  UI.folha(`<h3>${h ? "Editar horário" : "Novo horário"}</h3><p class="sub">${esc(ig.nome)}</p>
    <div class="campo"><label>Dia da semana</label><div class="entrada-campo"><select id="hd" class="sel">
      ${UI.DIAS.map((d, i) => `<option value="${i}" ${(h ? h.dia_semana : 0) === i ? "selected" : ""}>${d}</option>`).join("")}</select></div></div>
    <div class="campo"><label>Repete</label>
      <div class="seg cheio" id="rep">
        <button type="button" data-r="semana" class="${h?.semanas?.length ? "" : "on"}">Toda semana</button>
        <button type="button" data-r="mes" class="${h?.semanas?.length ? "on" : ""}">Algumas no mês</button></div></div>
    <div class="campo" id="sem-campo" ${h?.semanas?.length ? "" : "hidden"}><label>Em quais semanas do mês?</label>
      <div class="tags" id="sems">${[1, 2, 3, 4, 5, -1].map((n) => `<button type="button" class="tag ${(h?.semanas || []).includes(n) ? "on" : ""}" data-s="${n}">${UI.ORDINAIS[n]}</button>`).join("")}</div>
      <p class="dica" data-fixa="1" id="sem-prev"></p></div>
    <div class="linha-2">
      <div class="campo"><label>Início</label><div class="entrada-campo"><input id="hi" type="text" inputmode="numeric" maxlength="5" data-hora placeholder="19:00" value="${hhmm(h?.hora_inicio) || "19:00"}"></div></div>
      <div class="campo"><label>Término (opcional)</label><div class="entrada-campo"><input id="hf" type="text" inputmode="numeric" maxlength="5" data-hora placeholder="opcional" value="${hhmm(h?.hora_fim)}"></div></div>
    </div>
    <div class="campo"><label>👥 Quantas pessoas servem?</label><div class="entrada-campo"><input id="hv" type="number" min="1" max="10" inputmode="numeric" value="${h ? h.vagas : 1}"><span class="prefixo">pessoa(s)</span></div>
      <p class="dica" data-fixa="1">Dá para colocar ou tirar uma vaga só num dia, no rascunho da escala.</p></div>
    <div class="item" style="cursor:default"><span class="ico">📲</span><span class="txt"><b>Precisa de alguém para postar</b><small>Se ninguém escalado tiver o selo do Insta, a escala escolhe alguém para postar</small></span>
      <label class="switch"><input type="checkbox" id="hp" ${!h || h.com_postagem ? "checked" : ""}><span></span></label></div>
    ${h ? `<div class="item" style="cursor:default"><span class="ico">⏯️</span><span class="txt"><b>Horário ativo</b><small>Desligue para pausar sem apagar</small></span>
      <label class="switch"><input type="checkbox" id="ha" ${h.ativo ? "checked" : ""}><span></span></label></div>` : ""}
    <button class="btn btn-primario btn-bloco" id="hs" style="margin-top:12px">Salvar</button>`, {
    aoAbrir: (f, fechar) => {
      const semanas = () => $$("#sems .tag.on", f).map((b) => +b.dataset.s);
      const previa = () => { $("#sem-prev", f).textContent = semanas().length ? "Fica: " + UI.descreverDia({ dia_semana: +$("#hd", f).value, semanas: semanas() }) : "Escolha pelo menos uma semana."; };
      $$("#rep button", f).forEach((b) => (b.onclick = () => {
        $$("#rep button", f).forEach((x) => x.classList.toggle("on", x === b));
        $("#sem-campo", f).hidden = b.dataset.r !== "mes"; previa();
      }));
      $$("#sems .tag", f).forEach((b) => (b.onclick = () => { b.classList.toggle("on"); previa(); }));
      $("#hd", f).onchange = previa; previa();
      $$("[data-hora]", f).forEach(UI.mascaraHora);
      $("#hs", f).onclick = () => UI.carregando($("#hs", f), async () => {
        const ini = UI.lerHora($("#hi", f).value), fim = UI.lerHora($("#hf", f).value);
        if (ini === null || fim === null) return UI.aviso("Horário inválido. Use o formato 19:00.", "erro");
        if (!ini) return UI.aviso("Escolha o horário de início.", "erro");
        const vagas = parseInt($("#hv", f).value, 10);
        if (!(vagas >= 1 && vagas <= 10)) return UI.aviso("Coloque de 1 a 10 pessoas.", "erro");
        const mensal = $("#rep .on", f).dataset.r === "mes";
        if (mensal && !semanas().length) return UI.aviso("Escolha em quais semanas do mês tem essa missa.", "erro");
        const dados = { igreja_id: ig.id, dia_semana: +$("#hd", f).value, hora_inicio: ini, hora_fim: fim || null, vagas,
          com_postagem: $("#hp", f).checked, semanas: mensal ? semanas() : null };
        if (h) dados.ativo = $("#ha", f).checked;
        const rot = `${ig.nome} · ${UI.descreverHorario(dados, true)}`;
        try {
          if (h) { await q(sb.from("horarios").update(dados).eq("id", h.id)); registrar("Horário editado", rot); }
          else { await q(sb.from("horarios").insert(dados)); registrar("Horário criado", rot); }
          fechar(); aoFim("Horário salvo!");
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
    }
  });
}

function formExcecao(ig, hs, aoFim) {
  UI.folha(`<h3>Dia sem missa</h3><p class="sub">Essa missa não entra na escala nesse dia.</p>
    <div class="campo"><label>Qual missa?</label><div class="entrada-campo"><select id="xh" class="sel">
      ${hs.map((h) => `<option value="${h.id}">${UI.descreverHorario(h)}</option>`).join("")}</select></div></div>
    <div class="campo"><label>Data</label><div class="entrada-campo"><input id="xd" type="date" min="${hojeISO()}"></div></div>
    <div class="campo"><label>Motivo (opcional)</label><div class="entrada-campo"><input id="xm" placeholder="Ex.: missa transferida para a Matriz"></div></div>
    <button class="btn btn-primario btn-bloco" id="xs">Salvar</button>`, {
    aoAbrir: (f, fechar) => $("#xs", f).onclick = () => UI.carregando($("#xs", f), async () => {
      const h = hs.find((x) => x.id === $("#xh", f).value);
      const data = $("#xd", f).value;
      if (!data) return UI.aviso("Escolha a data.", "erro");
      if (!UI.horarioNoDia(h, new Date(data + "T12:00"))) return UI.aviso(`Nessa data não tem essa missa (${UI.descreverDia(h).toLowerCase()}).`, "erro");
      try {
        await q(sb.from("horario_excecoes").insert({ horario_id: h.id, data, motivo: $("#xm", f).value.trim() || null }));
        registrar("Exceção criada", `${ig.nome} · ${data.split("-").reverse().join("/")}`); fechar(); aoFim("Exceção salva!");
      } catch (e) { UI.aviso(e.message, "erro"); }
    })
  });
}

/* =====================================================================
   DICAS (o que a equipe vê na aba Dicas do app)
   ===================================================================== */
const ICONES_SECAO = ["🕐", "📷", "🎥", "📤", "💬", "⛪", "📱", "⚠️", "✅", "💡", "🎤", "🙏"];

// Troca a posição de um item na lista e salva a nova ordem (só o que mudou)
async function mover(lista, i, dir, tabela) {
  const j = i + dir;
  if (j < 0 || j >= lista.length) return;
  const nova = lista.slice();
  [nova[i], nova[j]] = [nova[j], nova[i]];
  await Promise.all(nova.map((x, k) => (x.ordem !== k + 1 ? q(sb.from(tabela).update({ ordem: k + 1 }).eq("id", x.id)) : null)).filter(Boolean));
}

function secDicas(el) {
  const secoes = E.dicas || [];
  el.innerHTML = `<div class="alerta"><span class="ico">💡</span><span>É o que a equipe vê na aba <b>Dicas</b> e logo depois de criar a conta. Dica nova ou editada aparece marcada como <b>Novo</b> para todos.</span></div>
    <div class="ferramentas"><span style="flex:1"></span><button class="btn btn-primario" id="nova-secao">+ Nova seção</button></div>
    <div class="entra-lista">${secoes.map((s, i) => {
      const itens = s.tutorial_itens || [];
      return `<div class="cartao ed-secao">
        <h3><span class="ico">${esc(s.icone || "💡")}</span><span style="min-width:0;overflow-wrap:anywhere">${esc(s.titulo)}</span>
          <span class="acoes-mini"><button class="icone-btn" data-ms="${i}" data-d="-1" ${i ? "" : "disabled"} aria-label="Subir">↑</button>
          <button class="icone-btn" data-ms="${i}" data-d="1" ${i < secoes.length - 1 ? "" : "disabled"} aria-label="Descer">↓</button>
          <button class="icone-btn" data-es="${s.id}" aria-label="Editar seção">✏️</button></span></h3>
        ${itens.map((it, k) => `<div class="ed-item ${it.destaque ? "destaque" : ""}"><p>${esc(it.texto)}</p>
          <span class="botoes"><button class="icone-btn" data-mi="${s.id}|${k}" data-d="-1" ${k ? "" : "disabled"} aria-label="Subir">↑</button>
          <button class="icone-btn" data-mi="${s.id}|${k}" data-d="1" ${k < itens.length - 1 ? "" : "disabled"} aria-label="Descer">↓</button>
          <button class="icone-btn" data-ei="${it.id}" aria-label="Editar">✏️</button></span></div>`).join("")
          || `<p style="color:var(--texto-2);margin:0 0 6px">Nenhuma dica nesta seção.</p>`}
        <button class="btn btn-claro btn-sm btn-bloco" data-ni="${s.id}" style="margin-top:10px">+ Dica</button>
      </div>`;
    }).join("") || `<div class="cartao"><div class="vazio"><div class="ico">💡</div><b>Nenhuma seção</b>Crie a primeira, por exemplo "Antes da missa".</div></div>`}</div>`;

  const acharItem = (id) => { for (const s of secoes) { const it = (s.tutorial_itens || []).find((x) => x.id === id); if (it) return [s, it]; } return []; };
  $("#nova-secao", el).onclick = () => formSecao(null);
  $$("[data-es]", el).forEach((b) => (b.onclick = () => formSecao(secoes.find((s) => s.id === b.dataset.es))));
  $$("[data-ni]", el).forEach((b) => (b.onclick = () => formItem(secoes.find((s) => s.id === b.dataset.ni), null)));
  $$("[data-ei]", el).forEach((b) => (b.onclick = () => { const [s, it] = acharItem(b.dataset.ei); formItem(s, it); }));
  $$("[data-ms]", el).forEach((b) => (b.onclick = async () => {
    try { await mover(secoes, +b.dataset.ms, +b.dataset.d, "tutorial_secoes"); await recarregarSecao(); } catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $$("[data-mi]", el).forEach((b) => (b.onclick = async () => {
    const [sid, k] = b.dataset.mi.split("|");
    const s = secoes.find((x) => x.id === sid);
    try { await mover(s.tutorial_itens || [], +k, +b.dataset.d, "tutorial_itens"); await recarregarSecao(); } catch (e) { UI.aviso(e.message, "erro"); }
  }));
}

function formSecao(s) {
  UI.folha(`<h3>${s ? "Editar seção" : "Nova seção"}</h3>
    <div class="campo"><label>Título</label><div class="entrada-campo"><input id="st" maxlength="40" value="${esc(s?.titulo || "")}" placeholder="Ex.: Durante a missa"></div></div>
    <div class="campo"><label>Ícone</label><div class="tags" id="sic">${ICONES_SECAO.map((i) => `<button type="button" class="tag ${(s?.icone || "💡") === i ? "on" : ""}" data-i="${i}">${i}</button>`).join("")}</div></div>
    <button class="btn btn-primario btn-bloco" id="ss">Salvar</button>
    ${s ? `<button class="btn btn-perigo btn-bloco btn-sm" id="sd" style="margin-top:10px">🗑️ Excluir seção e as dicas dela</button>` : ""}`, {
    aoAbrir: (f, fechar) => {
      setTimeout(() => $("#st", f).focus(), 350);
      $$("#sic .tag", f).forEach((b) => (b.onclick = () => $$("#sic .tag", f).forEach((x) => x.classList.toggle("on", x === b))));
      $("#ss", f).onclick = () => UI.carregando($("#ss", f), async () => {
        const dados = { titulo: $("#st", f).value.trim(), icone: $("#sic .tag.on", f)?.dataset.i || "💡" };
        if (!dados.titulo) return UI.aviso("Escreva o título da seção.", "erro");
        try {
          if (s) { await q(sb.from("tutorial_secoes").update(dados).eq("id", s.id)); registrar("Seção de dicas editada", dados.titulo); }
          else { await q(sb.from("tutorial_secoes").insert({ ...dados, ordem: (E.dicas || []).length + 1 })); registrar("Seção de dicas criada", dados.titulo); }
          fechar(); await recarregarSecao(); UI.aviso("Seção salva!", "ok");
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
      const d = $("#sd", f);
      if (d) d.onclick = async () => {
        if (!(await UI.confirmar(`Excluir "${s.titulo}"?`, `A seção e as ${(s.tutorial_itens || []).length} dica(s) dela somem do app.`, "Excluir", "btn-perigo"))) return;
        try { await q(sb.from("tutorial_secoes").delete().eq("id", s.id)); registrar("Seção de dicas excluída", s.titulo); fechar(); await recarregarSecao(); }
        catch (e) { UI.aviso(e.message, "erro"); }
      };
    }
  });
}

function formItem(s, it) {
  UI.folha(`<h3>${it ? "Editar dica" : "Nova dica"}</h3><p class="sub">${esc(s.icone || "")} ${esc(s.titulo)}</p>
    <div class="campo"><label>Texto</label><div class="entrada-campo"><textarea id="tx" maxlength="400" placeholder="Ex.: Tire a foto do padre depois que ele abaixar o microfone.">${esc(it?.texto || "")}</textarea></div></div>
    <div class="item" style="cursor:default"><span class="ico">💬</span><span class="txt"><b>Recado em destaque</b><small>Aparece num cartão preto, no fim das dicas</small></span>
      <label class="switch"><input type="checkbox" id="dt" ${it?.destaque ? "checked" : ""}><span></span></label></div>
    <button class="btn btn-primario btn-bloco" id="is" style="margin-top:12px">Salvar</button>
    ${it ? `<button class="btn btn-perigo btn-bloco btn-sm" id="id" style="margin-top:10px">🗑️ Excluir dica</button>` : ""}`, {
    aoAbrir: (f, fechar) => {
      setTimeout(() => $("#tx", f).focus(), 350);
      $("#is", f).onclick = () => UI.carregando($("#is", f), async () => {
        const dados = { texto: $("#tx", f).value.trim().replace(/\s+\n/g, "\n"), destaque: $("#dt", f).checked };
        if (!dados.texto) return UI.aviso("Escreva a dica.", "erro");
        try {
          if (it) { await q(sb.from("tutorial_itens").update(dados).eq("id", it.id)); registrar("Dica editada", s.titulo); }
          else { await q(sb.from("tutorial_itens").insert({ ...dados, secao_id: s.id, ordem: (s.tutorial_itens || []).length + 1 })); registrar("Dica criada", s.titulo); }
          fechar(); await recarregarSecao(); UI.aviso("Dica salva! A equipe vê como Novo.", "ok");
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
      const d = $("#id", f);
      if (d) d.onclick = async () => {
        if (!(await UI.confirmar("Excluir dica?", it.texto.slice(0, 120), "Excluir", "btn-perigo"))) return;
        try { await q(sb.from("tutorial_itens").delete().eq("id", it.id)); registrar("Dica excluída", s.titulo); fechar(); await recarregarSecao(); }
        catch (e) { UI.aviso(e.message, "erro"); }
      };
    }
  });
}

/* =====================================================================
   HISTÓRICO (últimos 7 dias)
   ===================================================================== */
async function secHistorico(el) {
  el.innerHTML = `<div class="esqueleto" style="height:200px"></div>`;
  let h = [];
  try { h = await q(sb.from("historico").select("*").order("criado_em", { ascending: false }).limit(400)); }
  catch (e) { return UI.aviso(e.message, "erro"); }
  const icone = (a) => /exclu|remov/i.test(a) ? "🗑️" : /troca/i.test(a) ? "🔁" : /falta/i.test(a) ? "✕" : /envio/i.test(a) ? "📤" : /parabéns|aniversário/i.test(a) ? "🎂" : /insta/i.test(a) ? "📲" : /senha/i.test(a) ? "🔑" : /não pode/i.test(a) ? "🙋"
    : /igreja|horário|exceção/i.test(a) ? "⛪" : /dica/i.test(a) ? "💡" : /config|logo/i.test(a) ? "⚙️" : /escala/i.test(a) ? "🗓️" : "✏️";
  const porDia = {};
  h.forEach((x) => { const d = UI.isoData(new Date(x.criado_em)); (porDia[d] = porDia[d] || []).push(x); });
  el.innerHTML = `<div class="alerta"><span class="ico">🕘</span><span>Mostra o que aconteceu nos últimos 7 dias. Depois disso apaga sozinho.</span></div>
    ${Object.keys(porDia).length ? Object.entries(porDia).map(([d, itens]) => `<div class="hist-dia">${UI.quando(new Date(d + "T12:00"))}</div>
      <div class="cartao" style="padding:6px 16px">${itens.map((x) => { const t = new Date(x.criado_em);
        return `<div class="hist"><div class="bola">${icone(x.acao)}</div><div class="txt"><b>${esc(x.acao)}</b>${x.detalhes ? ` · ${esc(x.detalhes)}` : ""}<br>
          <small>${esc(x.coordenador || "—")} · ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}</small></div></div>`; }).join("")}</div>`).join("")
    : `<div class="cartao"><div class="vazio"><div class="ico">🕘</div><b>Nada nos últimos 7 dias</b></div></div>`}`;
}

/* =====================================================================
   CONFIGURAÇÕES
   ===================================================================== */
async function secConfig(el) {
  const c = E.config || {};
  try { E.coords = await q(sb.from("coordenadores").select("*").order("nome")); } catch (e) { E.coords = []; }
  let links = (Array.isArray(c.links) ? c.links : []).map((x) => ({ ...x }));
  let contatos = (Array.isArray(c.contatos) ? c.contatos : []).map((x) => ({ ...x }));
  let gostos = (c.gostos_opcoes?.length ? c.gostos_opcoes : GOSTOS_PADRAO).slice();
  const IMAGENS = [
    ["logo_url", "Logo da PASCOM (fundo escuro)", "Tela de entrada e boas-vindas", c.logo_url || LOGO_PADRAO, ""],
    ["logo_clara_url", "Logo da PASCOM (fundo claro)", "PDF e imagem da escala", c.logo_clara_url || "../icons/logo-nome.svg", "clara"],
    ["marca_url", "Símbolo do app (pequeno)", "Cabeçalho, abertura e cadastro", c.marca_url || BRASAO, ""],
    ["paroquia_logo_url", "Brasão da paróquia", "Embaixo da tela de boas-vindas", c.paroquia_logo_url || BRASAO, ""]
  ];

  el.innerHTML = `<div class="entra-lista">
    <div class="cfg-form" id="cfg-form">
    <div class="grade-2">
      <div class="cartao"><h3>🔗 Links da PASCOM</h3>
        <p class="dica" style="margin:-6px 0 12px">Aparecem para a equipe no Início: grupo da PASCOM, grupo das fotos, pasta do Drive...</p>
        <div id="links"></div>
        <button class="btn btn-claro btn-bloco btn-sm" id="add-link" type="button">+ Adicionar link</button>
      </div>
      <div class="cartao"><h3>💬 Contatos da coordenação</h3>
        <p class="dica" style="margin:-6px 0 12px">Quando alguém pede ajuda (corrigir dados, esqueceu a senha), escolhe com quem falar nessa lista.</p>
        <div id="contatos"></div>
        <button class="btn btn-claro btn-bloco btn-sm" id="add-contato" type="button">+ Adicionar contato</button>
      </div>
    </div>

    <div class="grade-2">
      <div class="cartao"><h3>📏 Regras da escala</h3>
        <div class="campo"><label>Quantas vezes cada pessoa serve por mês (no máximo)</label>
          <div class="entrada-campo"><input id="c-lim" type="number" min="1" max="10" inputmode="numeric" value="${c.limite_mensal || 2}"><span class="prefixo">vezes</span></div>
          <div class="exemplo">💡 Com <b>2</b>, ninguém é escalado para servir mais de 2 vezes no mês. Só passa disso se faltar gente, e o sistema avisa.</div></div>
        <div class="campo"><label>Quantas vezes cada um posta por mês (no máximo)</label>
          <div class="entrada-campo"><input id="c-limp" type="number" min="1" max="31" inputmode="numeric" value="${c.limite_postagem_mensal || 4}"><span class="prefixo">vezes</span></div>
          <div class="exemplo">💡 Vale para quem tem o selo 📲. Quando quem serve tem o selo, ele mesmo posta, e isso também conta aqui.</div></div>
        <div class="campo"><label>Chegar quantos minutos antes da missa (padrão)</label>
          <div class="entrada-campo"><input id="c-cheg" type="number" min="0" max="180" step="5" inputmode="numeric" value="${c.chegada_min ?? 30}"><span class="prefixo">min</span></div>
          <div class="exemplo">💡 Missa às 19h com <b>30</b> → "Chegue às 18h30" no card da escala. Cada igreja pode ter o seu.</div></div>
        <div class="campo" style="margin:0"><label>Quanto dura a missa (quando não tem término)</label>
          <div class="entrada-campo"><input id="c-dur" type="number" min="30" max="300" step="15" inputmode="numeric" value="${c.duracao_padrao_min || 90}"><span class="prefixo">min</span></div>
          <div class="exemplo">💡 É quando libera o "Enviei o material" e quando a próxima data da igreja avança.</div></div>
      </div>
      <div class="cartao"><h3>🎬 Opções de "O que gosto de fazer"</h3>
        <p class="dica" style="margin:-6px 0 12px">Aparecem no cadastro e no perfil. Cada um ainda pode escrever outra.</p>
        <div class="tags" id="gostos"></div>
        <div class="ferramentas" style="margin:12px 0 0"><div class="entrada-campo"><input id="novo-gosto" maxlength="30" placeholder="Nova opção"></div>
          <button class="btn btn-claro btn-sm" id="add-gosto" type="button">Adicionar</button></div>
        <p class="dica">A opção <b>Artes</b> é a que o botão "Pedir uma arte" usa. Não tire, só se não houver quem faça artes.</p>
      </div>
    </div>

    <div class="grade-2">
      <div class="cartao"><h3>🎨 Mensagem do "Pedir uma arte"</h3>
        <div class="campo" style="margin:0"><div class="entrada-campo"><textarea id="c-arte" rows="7">${esc(c.msg_arte || "")}</textarea></div>
          <div class="exemplo">💡 Use <b>{nome}</b> (quem faz a arte), <b>{assunto}</b>, <b>{dia}</b> e <b>{detalhes}</b>. O app troca pelo que a pessoa preencheu.</div></div>
      </div>
      <div class="cartao"><h3>🎂 Mensagem de aniversário</h3>
        <div class="campo" style="margin:0"><div class="entrada-campo"><textarea id="c-aniv" rows="7">${esc(c.frase_aniversario || "")}</textarea></div>
          <div class="exemplo">💡 Use <b>{nome}</b> para o nome do aniversariante. Aparece no app no dia e vai junto da imagem de parabéns.</div></div>
      </div>
    </div>

    <div class="cartao"><h3>🆕 Tela de quem acabou de se cadastrar</h3>
      <p class="dica" style="margin:-6px 0 12px">Quem cria a conta fica vendo só essa tela até você aceitar em <b>Pedidos de entrada</b>.</p>
      <div class="campo"><label>Título</label><div class="entrada-campo"><input id="c-esp-tit" maxlength="60" value="${esc(c.espera_titulo || "")}" placeholder="${esc(UI.ESPERA.titulo)}"></div></div>
      <div class="campo"><label>Texto sobre o que é ser PASCOM</label><div class="entrada-campo"><textarea id="c-esp-txt" rows="10" placeholder="Deixe em branco para usar o texto padrão">${esc(c.espera_texto || UI.ESPERA.texto)}</textarea></div>
        <div class="exemplo">💡 Deixe uma linha em branco entre os parágrafos. Comece a linha com <b>-</b> para virar item da lista e use <b>*palavra*</b> para negrito.</div></div>
      <div class="campo"><label>Mensagem de espera (aparece embaixo)</label><div class="entrada-campo"><textarea id="c-esp-rod" rows="3">${esc(c.espera_rodape || UI.ESPERA.rodape)}</textarea></div></div>
      <div class="campo"><label>Mensagem para quem foi bloqueado</label><div class="entrada-campo"><textarea id="c-bloq" rows="2">${esc(c.msg_bloqueado || UI.ESPERA.bloqueado)}</textarea></div></div>
      <button class="btn btn-claro btn-bloco btn-sm" id="ver-espera" type="button">👀 Ver como fica</button>
    </div>

    <div class="cartao"><h3>🎨 Identidade</h3>
      <p class="dica" style="margin:-6px 0 14px">Use imagens <b>quadradas</b> em PNG com fundo transparente. Ao trocar, dá para ajustar o enquadramento. Enquanto não trocar, o app usa o brasão e a logo que já vieram com ele.</p>
      <div class="grade-2">${IMAGENS.map(([campo, titulo, onde, url, cls]) => `<div>
        <label style="display:block;font-weight:600;font-size:14px;margin:0 0 2px">${titulo}</label><p class="dica" style="margin:0 0 8px">${onde}</p>
        <div class="logo-previa ${cls}" style="background-image:url('${esc(url)}')"></div>
        <div class="acoes" style="margin:0 0 16px"><button class="btn btn-claro btn-sm" data-trocar="${campo}" data-nome="${titulo}">Trocar</button>
          ${c[campo] ? `<button class="btn btn-fantasma btn-sm" data-padrao="${campo}" data-nome="${titulo}">Voltar ao padrão</button>` : ""}</div></div>`).join("")}
      </div>
      <div class="linha-2">
        <div class="campo"><label>Nome do sistema</label><div class="entrada-campo"><input id="c-nome" value="${esc(c.nome_sistema || "")}" maxlength="40"></div></div>
        <div class="campo"><label>Subtítulo</label><div class="entrada-campo"><input id="c-sub" value="${esc(c.subtitulo || "")}" maxlength="60"></div></div>
      </div>
      <div class="campo"><label>Frase do rodapé</label><div class="entrada-campo"><input id="c-frase" value="${esc(c.frase_rodape || "")}" maxlength="120"></div></div>
      <div class="campo"><label>Nome da paróquia (tela de boas-vindas)</label><div class="entrada-campo"><input id="c-paroquia" value="${esc(c.paroquia_nome || "Paróquia Nossa Senhora do Rosário")}" maxlength="80"></div></div>
    </div>

    <div class="salvar-fixo" id="salvar-fixo"><span id="cfg-estado">Tudo salvo</span><button class="btn btn-primario" id="salvar">💾 Salvar</button></div>
    </div>

    <div class="grade-2">
      <div class="cartao"><h3>👤 Minha conta</h3>
        <div class="campo"><label>E-mail</label><div class="entrada-campo"><input value="${esc(E.email || "")}" disabled></div></div>
        <div class="campo"><label>Meu nome (aparece no histórico)</label><div class="entrada-campo"><input id="meu-nome" value="${esc(E.nome || "")}" maxlength="30"></div></div>
        <button class="btn btn-claro btn-bloco" id="salvar-nome">Salvar nome</button>
        <h3 style="margin-top:22px">👥 Coordenadores</h3>
        ${E.coords.map((x) => `<div class="pessoa"><div class="avatar sm">${UI.iniciais(x.nome || x.email || "?")}</div><div class="txt"><b>${esc(x.nome || "Sem nome")}</b><small>${esc(x.email || "")}${x.user_id === E.uid ? " · você" : ""}</small></div></div>`).join("")}
        <p class="dica" style="margin-top:10px">Para adicionar ou tirar um coordenador, use o arquivo <b>banco/COORDENADORES_adicionar_ou_remover.sql</b> no Supabase.</p>
      </div>
      <div class="cartao"><h3>🔐 Trocar minha senha</h3>
        <div class="campo"><label>Senha atual</label><div class="entrada-campo"><input id="s0" type="password" autocomplete="current-password"></div></div>
        <div class="campo"><label>Nova senha</label><div class="entrada-campo"><input id="s1" type="password" autocomplete="new-password" placeholder="mínimo 6 caracteres"></div></div>
        <div class="campo"><label>Repita a nova senha</label><div class="entrada-campo"><input id="s2" type="password" autocomplete="new-password"></div></div>
        <button class="btn btn-primario btn-bloco" id="ts">Trocar senha</button>
        <p class="separador"><button class="link-btn" id="esq">Esqueci minha senha atual</button></p>
      </div>
    </div>
  </div>`;

  // ----- listas de pares (links e contatos) -----
  function lista(alvo, itens, campos, vazio) {
    const desenhar = () => {
      $(alvo, el).innerHTML = itens.map((k, i) => `<div class="par-linha">
        ${campos.map(([c, ph, tipo]) => tipo === "tel"
          ? `<div class="entrada-campo"><span class="prefixo">+55</span><input data-i="${i}" data-c="${c}" type="tel" inputmode="numeric" value="${esc(k[c] ? UI.formatarTelefone(String(k[c]).replace(/^55/, "")) : "")}" placeholder="${ph}"></div>`
          : `<div class="entrada-campo"><input data-i="${i}" data-c="${c}" value="${esc(k[c] || "")}" placeholder="${ph}" ${tipo === "url" ? 'inputmode="url"' : 'maxlength="30"'}></div>`).join("")}
        <button class="icone-btn perigo" data-del="${i}" type="button" aria-label="Remover">🗑️</button></div>`).join("") || `<p class="dica" style="margin:0 2px 10px">${vazio}</p>`;
      $$(`${alvo} input`, el).forEach((inp) => {
        if (inp.type === "tel") UI.mascaraTelefone(inp);
        inp.addEventListener("input", () => (itens[+inp.dataset.i][inp.dataset.c] = inp.value));
      });
      $$(`${alvo} [data-del]`, el).forEach((b) => (b.onclick = () => { itens.splice(+b.dataset.del, 1); desenhar(); }));
    };
    desenhar();
    return () => { itens.push({}); desenhar(); $$(`${alvo} input`, el).slice(-campos.length)[0]?.focus(); };
  }
  $("#add-link", el).onclick = lista("#links", links, [["nome", "Ex.: Grupo das fotos"], ["url", "https://...", "url"]], "Nenhum link ainda.");
  $("#add-contato", el).onclick = lista("#contatos", contatos, [["nome", "Nome"], ["telefone", "(87) 9 9999-9999", "tel"]], "Nenhum contato ainda.");

  // ----- opções de "o que gosto de fazer" -----
  const desenharGostos = () => {
    $("#gostos", el).innerHTML = gostos.map((g, i) => `<span class="tag on" style="display:inline-flex;gap:8px;align-items:center">${iconeGosto(g)} ${esc(g)}
      <button type="button" data-tg="${i}" style="border:0;background:none;color:inherit;padding:0 2px" aria-label="Tirar ${esc(g)}">✕</button></span>`).join("");
    $$("[data-tg]", el).forEach((b) => (b.onclick = () => { gostos.splice(+b.dataset.tg, 1); desenharGostos(); }));
  };
  desenharGostos();
  $("#add-gosto", el).onclick = () => {
    const v = $("#novo-gosto", el).value.trim().replace(/\s+/g, " ");
    if (v && !gostos.includes(v)) { gostos.push(v); desenharGostos(); }
    $("#novo-gosto", el).value = "";
  };

  // ----- avisar que tem coisa sem salvar (o botão acompanha a rolagem) -----
  const form = $("#cfg-form", el);
  const marcarMudou = () => { $("#salvar-fixo", el).classList.add("mudou"); $("#cfg-estado", el).textContent = "Alterações não salvas"; };
  form.addEventListener("input", marcarMudou);
  form.addEventListener("click", (e) => { if (e.target.closest("#add-link, #add-contato, #add-gosto, [data-del], [data-tg]")) setTimeout(marcarMudou, 0); });
  const textosEspera = () => ({ ...E.config,
    espera_titulo: $("#c-esp-tit", el).value.trim() || null, espera_texto: $("#c-esp-txt", el).value.trim() || null,
    espera_rodape: $("#c-esp-rod", el).value.trim() || null, msg_bloqueado: $("#c-bloq", el).value.trim() || null });
  $("#ver-espera", el).onclick = () => previaTelaEspera(textosEspera());

  // ----- salvar tudo -----
  $("#salvar", el).onclick = () => UI.carregando($("#salvar", el), async () => {
    const ls = [], cs = [];
    for (const k of links) {
      const nome = (k.nome || "").trim(), url = (k.url || "").trim();
      if (!nome && !url) continue;
      if (!nome) return UI.aviso("Coloque o nome de cada link.", "erro");
      if (!/^https?:\/\/\S+$/.test(url)) return UI.aviso(`O link "${nome}" precisa começar com https://`, "erro");
      ls.push({ nome, url });
    }
    for (const k of contatos) {
      const nome = (k.nome || "").trim(), tel = UI.soNumeros(String(k.telefone || "")).replace(/^55(?=\d{11}$)/, "");
      if (!nome && !tel) continue;
      if (!nome) return UI.aviso("Coloque o nome de cada contato.", "erro");
      if (!UI.telefoneValido(tel)) return UI.aviso(`Telefone de ${nome} inválido.`, "erro");
      cs.push({ nome, telefone: "55" + tel });
    }
    if (!gostos.length) return UI.aviso("Deixe pelo menos uma opção em \"O que gosto de fazer\".", "erro");
    if ($("#c-aniv", el).value.trim() && !$("#c-aniv", el).value.includes("{nome}")) return UI.aviso("A mensagem de aniversário precisa ter {nome}.", "erro");
    const num = (sel, min, max, padrao) => Math.min(max, Math.max(min, parseInt($(sel, el).value, 10) || padrao));
    const dados = {
      links: ls, contatos: cs, gostos_opcoes: gostos,
      limite_mensal: num("#c-lim", 1, 10, 2), limite_postagem_mensal: num("#c-limp", 1, 31, 4),
      chegada_min: $("#c-cheg", el).value === "" ? 30 : num("#c-cheg", 0, 180, 30), duracao_padrao_min: num("#c-dur", 30, 300, 90),
      nome_sistema: $("#c-nome", el).value.trim() || "PASCOM", subtitulo: $("#c-sub", el).value.trim() || null,
      frase_rodape: $("#c-frase", el).value.trim() || null,
      paroquia_nome: $("#c-paroquia", el).value.trim() || "Paróquia Nossa Senhora do Rosário",
      msg_arte: $("#c-arte", el).value.trim() || null, frase_aniversario: $("#c-aniv", el).value.trim() || null,
      espera_titulo: $("#c-esp-tit", el).value.trim() || null,
      espera_texto: $("#c-esp-txt", el).value.trim() === UI.ESPERA.texto ? null : $("#c-esp-txt", el).value.trim() || null,
      espera_rodape: $("#c-esp-rod", el).value.trim() === UI.ESPERA.rodape ? null : $("#c-esp-rod", el).value.trim() || null,
      msg_bloqueado: $("#c-bloq", el).value.trim() === UI.ESPERA.bloqueado ? null : $("#c-bloq", el).value.trim() || null,
      atualizado_em: new Date().toISOString()
    };
    try {
      await q(sb.from("config").update(dados).eq("id", 1)); registrar("Configurações alteradas"); UI.aviso("Configurações salvas!", "ok");
      const y = window.scrollY; await carregar(); ir("config");          // continua no mesmo lugar da tela
      setTimeout(() => window.scrollTo({ top: y }), 60);
    }
    catch (e) { UI.aviso(e.message, "erro"); }
  });

  // ----- logos (mantêm a transparência) -----
  const trocarLogo = (campo, nome) => async () => {
    const arq = await UI.escolherFoto(false); if (!arq) return;
    try {
      const blob = await UI.recortar(arq, { forma: "quadrado", largura: 800, titulo: nome });
      if (!blob) return;
      UI.aviso("Enviando imagem...");
      const caminho = `sistema/${campo}-${Date.now()}.${blob.type === "image/webp" ? "webp" : "png"}`;
      await q(sb.storage.from("fotos").upload(caminho, blob, { contentType: blob.type }));
      const url = sb.storage.from("fotos").getPublicUrl(caminho).data.publicUrl;
      await q(sb.from("config").update({ [campo]: url }).eq("id", 1));
      registrar(`${nome}: imagem trocada`); UI.aviso("Imagem atualizada!", "ok"); await carregar(); abrirPainel();
    } catch (e) { UI.aviso(e.message, "erro"); }
  };
  const voltarLogo = (campo, nome) => async () => {
    try { await q(sb.from("config").update({ [campo]: null }).eq("id", 1)); registrar(`${nome} voltou ao padrão`); await carregar(); abrirPainel(); }
    catch (e) { UI.aviso(e.message, "erro"); }
  };
  $$("[data-trocar]", el).forEach((b) => (b.onclick = trocarLogo(b.dataset.trocar, b.dataset.nome)));
  $$("[data-padrao]", el).forEach((b) => (b.onclick = voltarLogo(b.dataset.padrao, b.dataset.nome)));

  // ----- minha conta -----
  $("#salvar-nome", el).onclick = () => UI.carregando($("#salvar-nome", el), async () => {
    const n = $("#meu-nome", el).value.trim();
    if (!n) return UI.aviso("Escreva seu nome.", "erro");
    try { await q(sb.from("coordenadores").update({ nome: n }).eq("user_id", E.uid)); E.nome = n; UI.aviso("Nome salvo!", "ok"); abrirPainel(); }
    catch (e) { UI.aviso(e.message, "erro"); }
  });
  $("#esq", el).onclick = () => esqueciSenha(E.email);
  $("#ts", el).onclick = () => UI.carregando($("#ts", el), async () => {
    const atual = $("#s0", el).value, a = $("#s1", el).value, b = $("#s2", el).value;
    if (!atual) return UI.aviso("Digite sua senha atual.", "erro");
    if (a.length < 6) return UI.aviso("A senha nova precisa ter pelo menos 6 caracteres.", "erro");
    if (a !== b) return UI.aviso("As senhas novas não são iguais.", "erro");
    if (a === atual) return UI.aviso("A senha nova é igual à atual.", "erro");
    try {
      const { error } = await sb.auth.signInWithPassword({ email: E.email, password: atual });   // confere a senha atual
      if (error) throw new Error("A senha atual está errada.");
      await q(sb.auth.updateUser({ password: a }));
      registrar("Trocou a própria senha");
      $("#s0", el).value = $("#s1", el).value = $("#s2", el).value = "";
      UI.aviso("Senha trocada! 🔐", "ok");
    } catch (e) { UI.aviso(e.message, "erro"); }
  });
}

iniciar();
