/* =====================================================================
   APP DO MEMBRO
   Telas: abertura → entrar / criar conta → app com 4 abas
   (Início, Escala, Dicas, Perfil). Ajustes abrem em painéis.
   ===================================================================== */
const { $, $$, esc } = UI;
const C = window.PASCOM;

const estado = {
  config: null,   // nome, logo, links, opções de "o que gosto de fazer"...
  eu: null,       // minha linha em "membros"
  dicas: null,    // seções do tutorial com os itens
  igrejas: [], excecoes: [], eventos: [], festas: [],
  cels: [], pubs: [], trocas: [],   // escala publicada, lista da equipe e pedidos de troca
  aba: "inicio"
};

const raiz = $("#raiz");
const LOGO_PADRAO = "icons/logo-pascom.png";   // PASCOM N.SRA. DO ROSÁRIO (sem o brasão)
const BRASAO = "icons/brasao.png";
const logo = () => estado.config?.logo_url || LOGO_PADRAO;                 // logo grande (fundo escuro)
const marca = () => estado.config?.marca_url || BRASAO;                    // símbolo pequeno (cabeçalho, abertura)
const brasaoParoquia = () => estado.config?.paroquia_logo_url || BRASAO;   // brasão da paróquia (rodapé das boas-vindas)
const nomeSistema = () => estado.config?.nome_sistema || "PASCOM";
const ICONE_GOSTO = { "Fotos": "📷", "Vídeos": "🎥", "Artes": "🎨", "Transmissão ao vivo": "🔴" };
const iconeGosto = (g) => ICONE_GOSTO[g] || "✨";

/* ---------------------------------------------------------------------
   INÍCIO DO APP
   --------------------------------------------------------------------- */
async function iniciar() {
  try { estado.config = await API.config(); } catch (e) { /* sem internet: segue com o padrão */ }
  lembrarMarca();
  document.title = nomeSistema();
  const u = await API.usuario();
  if (u) {
    try {
      estado.eu = await API.eu();
      if (estado.eu) {
        const voltouDoPainel = location.hash === "#app";             // veio do painel do coordenador
        if (voltouDoPainel) history.replaceState(null, "", location.pathname);
        if (!portaria()) { if (voltouDoPainel) await abrirApp(); else telaBoasVindas(); }
        tirarSplash(); return;
      }
      await API.sair();   // logado, mas não é membro (ex.: conta de coordenador)
    } catch (e) { UI.aviso(e.message, "erro"); }
  }
  telaEntrar();
  tirarSplash();
}
// guarda o símbolo para a próxima abertura já mostrar o certo
function lembrarMarca() {
  try { localStorage.setItem("pascom-marca", estado.config?.marca_url || ""); } catch (e) { }
  $$(".splash img").forEach((i) => (i.src = marca()));
}
function tirarSplash() { const s = $(".splash"); s && (s.classList.add("sai"), setTimeout(() => s.remove(), 600)); }

/* ---------------------------------------------------------------------
   TELA: BEM-VINDO DE VOLTA
   --------------------------------------------------------------------- */
function paroquiaHTML() {
  const c = estado.config || {};
  const nome = c.paroquia_nome || "Paróquia Nossa Senhora do Rosário";
  return `<div class="bv-paroquia"><img src="${esc(brasaoParoquia())}" alt=""><span>${esc(nome)}</span></div>`;
}
// Este aparelho já entrou como coordenador alguma vez? (só aí aparece o atalho para o painel)
const coordNesteAparelho = () => { try { return !!(localStorage.getItem("pascom-coord-sessao") || localStorage.getItem("pascom-coord-email")); } catch (e) { return false; } };
const IR_PAINEL = "coordenador/index.html";

const saudacao = () => { const h = new Date().getHours(); return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; };

function telaBoasVindas() {
  raiz.innerHTML = `<div class="bv">
    <div class="bv-centro">
      <img class="bv-logo" src="${esc(logo())}" alt="${esc(nomeSistema())}">
      <p class="bv-saud">${saudacao()}! 🙏</p>
      <h1 class="bv-titulo">Bem-vindo(a) de volta,<br><span>${esc(estado.eu.apelido)}!</span></h1>
      <p class="bv-sub">${esc(nomeSistema())}</p>
      <button class="btn btn-primario bv-btn" id="bv-entrar">Entrar no app →</button>
      <button class="link-coord bv-sair" id="bv-sair">Não é você? Sair</button>
      ${coordNesteAparelho() ? `<a class="bv-painel" href="${IR_PAINEL}">🔐 Painel do coordenador</a>` : ""}
    </div>
    ${paroquiaHTML()}
  </div>`;
  $("#bv-entrar").onclick = () => UI.carregando($("#bv-entrar"), async () => {
    try { estado.eu = (await API.eu()) || estado.eu; } catch (e) { }
    if (!portaria()) await abrirApp();
  });
  $("#bv-sair").onclick = async () => { await API.sair(); estado.eu = null; telaEntrar(); };
}

/* ---------------------------------------------------------------------
   TELA: ENTRAR
   --------------------------------------------------------------------- */
function moldeEntrada(miolo, { compacto = false } = {}) {
  return `<div class="entrada">
    <div class="entrada-topo">
      <img class="logo ${compacto ? "so-brasao" : ""}" src="${esc(compacto ? marca() : logo())}" alt="${esc(nomeSistema())}">
      ${compacto ? `<p>${esc(estado.config?.subtitulo || "Paróquia Nossa Senhora do Rosário")}</p>` : ""}
    </div>
    <div class="entrada-corpo"><div class="miolo">${miolo}</div></div>
  </div>`;
}

function telaEntrar() {
  raiz.innerHTML = moldeEntrada(`
    <h2 class="passo-titulo">Que bom te ver! 👋</h2>
    <p class="passo-sub">Entre com seu telefone e sua senha de 6 números.</p>
    <div class="campo" id="c-tel">
      <label for="tel">Telefone (WhatsApp)</label>
      <div class="entrada-campo"><span class="prefixo">+55</span>
        <input id="tel" type="tel" inputmode="numeric" placeholder="(87) 9 9999-9999" autocomplete="tel-national"></div>
      <p class="dica" hidden></p>
    </div>
    <div class="campo" id="c-pin">
      <label>Senha</label>
      <div class="pin" id="pin"></div>
      <p class="dica" hidden></p>
    </div>
    <button class="btn btn-primario btn-bloco" id="entrar">Entrar</button>
    <p class="separador">Ainda não tem conta?</p>
    <button class="btn btn-escuro btn-bloco" id="criar">Criar minha conta</button>
    <p class="separador"><button class="link-btn" id="esqueci">Esqueci minha senha</button></p>
    <p class="separador" style="margin-top:26px"><a href="coordenador/index.html" class="link-coord">Sou coordenador</a></p>
  `);
  const tel = $("#tel");
  UI.mascaraTelefone(tel);
  const pin = UI.pin($("#pin"));
  tel.addEventListener("input", () => { if (UI.telefoneValido(tel.value)) pin.focar(); });

  const fazerLogin = () => UI.carregando($("#entrar"), async () => {
    limparErros();
    if (!UI.telefoneValido(tel.value)) return erroCampo("c-tel", "Digite o DDD e os 9 números do celular.");
    if (pin.valor().length !== 6) return erroCampo("c-pin", "A senha tem 6 números.");
    try {
      await API.entrar("55" + UI.soNumeros(tel.value), pin.valor());
      estado.eu = await API.eu();
      if (!estado.eu) { await API.sair(); throw new Error("Essa conta não é de membro. Coordenador entra pelo link \"Sou coordenador\"."); }
      if (!portaria()) await abrirApp();
    } catch (e) { UI.aviso(e.message, "erro"); pin.limpar(); }
  });
  $("#entrar").onclick = fazerLogin;
  $("#pin").addEventListener("mudou", () => { if (pin.valor().length === 6 && UI.telefoneValido(tel.value)) fazerLogin(); });
  $("#criar").onclick = () => telaCadastro();
  $("#esqueci").onclick = () => pedirAoCoordenador("Olá! Esqueci a senha do app da PASCOM. Pode me ajudar a redefinir?");
}

function erroCampo(id, msg) {
  const c = $("#" + id);
  c.classList.add("erro");
  const d = $(".dica", c);
  d.textContent = msg; d.hidden = false;
}
function limparErros() { $$(".campo.erro").forEach((c) => { c.classList.remove("erro"); const d = $(".dica", c); if (d && !d.dataset.fixa) d.hidden = true; }); }

/* ---------------------------------------------------------------------
   TELA: CRIAR CONTA (passo a passo)
   1 Nome  2 Telefone  3 Senha (a conta é criada aqui)
   4 O que gosto de fazer  5 Foto  6 Aniversário  → Dicas → app
   --------------------------------------------------------------------- */
function telaCadastro() {
  const dados = { nome_completo: "", apelido: "", telefone: "", senha: "" };
  const TOTAL = 6;
  let passo = 1, voltando = false;

  raiz.innerHTML = moldeEntrada(`<div class="passos">${"<span></span>".repeat(TOTAL)}</div><div id="passo"></div>`, { compacto: true });
  const area = $("#passo");
  const barra = () => $$(".passos span").forEach((s, i) => s.classList.toggle("feito", i < passo));

  function render() {
    barra();
    const cls = `passo${voltando ? " volta" : ""}`;
    voltando = false;

    if (passo === 1) {
      area.innerHTML = `<div class="${cls}">
        <h2 class="passo-titulo">Vamos começar 🙂</h2>
        <p class="passo-sub">Como você se chama?</p>
        <div class="campo" id="c-nome"><label for="nome">Nome completo</label>
          <div class="entrada-campo"><input id="nome" autocomplete="name" placeholder="Ex.: Maria Laura da Silva" value="${esc(dados.nome_completo)}"></div>
          <p class="dica" hidden></p></div>
        <div class="campo" id="c-apelido"><label for="apelido">Como quer ser chamado(a)?</label>
          <div class="entrada-campo"><input id="apelido" placeholder="Ex.: Maria Laura" value="${esc(dados.apelido)}" maxlength="30"></div>
          <p class="dica" data-fixa="1">É esse nome que aparece no seu perfil e na escala.</p></div>
        <div class="acoes"><button class="btn btn-claro" id="voltar">Voltar</button><button class="btn btn-primario" id="seguir">Continuar</button></div>
      </div>`;
      const nome = $("#nome"), ap = $("#apelido");
      nome.focus();
      let mexeuApelido = !!dados.apelido;
      ap.addEventListener("input", () => (mexeuApelido = true));
      nome.addEventListener("input", () => { if (!mexeuApelido) ap.value = nome.value.trim().split(/\s+/)[0] || ""; });
      $("#voltar").onclick = () => telaEntrar();
      $("#seguir").onclick = () => {
        limparErros();
        const n = nome.value.trim().replace(/\s+/g, " ");
        if (n.split(" ").length < 2) return erroCampo("c-nome", "Escreva nome e sobrenome.");
        if (!ap.value.trim()) return erroCampo("c-apelido", "Diga como quer ser chamado(a).");
        dados.nome_completo = n; dados.apelido = ap.value.trim();
        avancar();
      };
    }

    if (passo === 2) {
      area.innerHTML = `<div class="${cls}">
        <h2 class="passo-titulo">Seu WhatsApp 📱</h2>
        <p class="passo-sub">Ele será seu login e o contato da coordenação com você.</p>
        <div class="campo" id="c-tel"><label for="tel">Telefone</label>
          <div class="entrada-campo"><span class="prefixo">+55</span>
          <input id="tel" type="tel" inputmode="numeric" placeholder="(87) 9 9999-9999" value="${esc(UI.formatarTelefone(dados.telefone.slice(2)))}"></div>
          <p class="dica" hidden></p></div>
        <div class="acoes"><button class="btn btn-claro" id="voltar">Voltar</button><button class="btn btn-primario" id="seguir">Continuar</button></div>
      </div>`;
      const tel = $("#tel");
      UI.mascaraTelefone(tel);
      tel.focus();
      $("#voltar").onclick = voltar;
      $("#seguir").onclick = () => {
        limparErros();
        if (!UI.telefoneValido(tel.value)) return erroCampo("c-tel", "Digite o DDD e os 9 números. Ex.: (87) 9 9999-9999");
        dados.telefone = "55" + UI.soNumeros(tel.value);
        avancar();
      };
    }

    if (passo === 3) {
      area.innerHTML = `<div class="${cls}">
        <h2 class="passo-titulo">Crie sua senha 🔒</h2>
        <p class="passo-sub">Use 6 números fáceis de lembrar (evite 123456).</p>
        <div class="campo" id="c-p1"><label>Senha</label><div class="pin" id="p1"></div><p class="dica" hidden></p></div>
        <div class="campo" id="c-p2"><label>Repita a senha</label><div class="pin" id="p2"></div><p class="dica" hidden></p></div>
        <div class="acoes"><button class="btn btn-claro" id="voltar">Voltar</button><button class="btn btn-primario" id="seguir">Criar conta</button></div>
      </div>`;
      const p1 = UI.pin($("#p1")), p2 = UI.pin($("#p2"));
      p1.focar();
      $("#p1").addEventListener("mudou", () => { if (p1.valor().length === 6) p2.focar(); });
      $("#voltar").onclick = voltar;
      $("#seguir").onclick = () => UI.carregando($("#seguir"), async () => {
        limparErros();
        const s = p1.valor();
        if (s.length !== 6) return erroCampo("c-p1", "A senha precisa ter 6 números.");
        if (/^(\d)\1{5}$/.test(s) || s === "123456" || s === "654321") return erroCampo("c-p1", "Essa é fácil demais. Escolha outra.");
        if (s !== p2.valor()) { p2.limpar(); return erroCampo("c-p2", "As senhas não são iguais."); }
        dados.senha = s;
        try {
          await API.cadastrar(dados);
          estado.eu = await API.eu();
          UI.aviso("Conta criada! Bem-vindo(a) 🎉", "ok");
          avancar();
        } catch (e) {
          UI.aviso(e.message, "erro");
          if (/já tem conta/.test(e.message)) { passo = 2; voltando = true; render(); }
        }
      });
    }

    // Daqui para frente a conta já existe: cada passo salva sozinho e dá para pular
    if (passo === 4) {
      area.innerHTML = `<div class="${cls}">
        <h2 class="passo-titulo">O que você gosta de fazer? 🎬</h2>
        <p class="passo-sub">Pode marcar mais de um. Dá para mudar depois no perfil.</p>
        <div id="gostos"></div>
        <div class="acoes"><button class="btn btn-primario btn-bloco" id="seguir">Continuar</button></div>
      </div>`;
      montarGostos($("#gostos"));
      $("#seguir").onclick = avancar;
    }

    if (passo === 5) {
      const eu = estado.eu;
      area.innerHTML = `<div class="${cls}">
        <h2 class="passo-titulo">Sua foto 📸</h2>
        <p class="passo-sub">Ajuda a coordenação e a equipe a te reconhecerem.</p>
        <div class="foto-escolha">
          <div class="foto-circulo" id="previa" ${eu.foto_url ? `style="background-image:url('${esc(eu.foto_url)}')"` : ""}>${eu.foto_url ? "" : UI.iniciais(eu.apelido)}</div>
          <div class="foto-botoes">
            <button class="btn btn-claro" id="camera">📷 Tirar foto</button>
            <button class="btn btn-claro" id="galeria">🖼️ Galeria</button>
          </div>
        </div>
        <div class="acoes"><button class="btn btn-fantasma" id="depois">Deixar para depois</button><button class="btn btn-primario" id="seguir" ${eu.foto_url ? "" : "disabled"}>Continuar</button></div>
      </div>`;
      const pegar = async (camera) => {
        const url = await escolherEEnviarFoto(camera);
        if (!url) return;
        const prev = $("#previa");
        prev.style.backgroundImage = `url('${url}')`;
        prev.textContent = ""; prev.classList.remove("tem"); void prev.offsetWidth; prev.classList.add("tem");
        $("#seguir").disabled = false;
      };
      $("#camera").onclick = () => pegar(true);
      $("#galeria").onclick = () => pegar(false);
      $("#depois").onclick = avancar;
      $("#seguir").onclick = avancar;
    }

    if (passo === 6) {
      area.innerHTML = `<div class="${cls}">
        <h2 class="passo-titulo">Seu aniversário 🎂</h2>
        <p class="passo-sub">Só o dia e o mês. No dia, a equipe vê um aviso para te mandar os parabéns. É opcional.</p>
        <div class="campo" id="c-aniv">${UI.seletorAniversario(estado.eu.aniversario || "")}</div>
        <div class="acoes"><button class="btn btn-fantasma" id="pular">Pular</button><button class="btn btn-primario" id="seguir">Concluir</button></div>
      </div>`;
      $("#pular").onclick = () => fimDoCadastro();
      $("#seguir").onclick = () => UI.carregando($("#seguir"), async () => {
        const v = UI.lerAniversario($("#c-aniv"));
        if (v === null) return UI.aviso("Escolha o dia e o mês (ou deixe os dois em branco).", "erro");
        try {
          if (v) { await API.atualizarEu(estado.eu.id, { aniversario: v }); estado.eu.aniversario = v; }
          fimDoCadastro();
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
    }
  }
  const avancar = () => { passo++; render(); };
  const voltar = () => { passo--; voltando = true; render(); };
  render();
}

// Fim do cadastro: quem ainda não foi aprovado vai para a tela de espera
async function fimDoCadastro() {
  try { estado.eu = (await API.eu()) || estado.eu; } catch (e) { }
  if (!portaria()) telaDicasPrimeiraVez();
}

/* ---------------------------------------------------------------------
   PORTARIA: só usa o app quem a coordenação aprovou
   (a trava de verdade está no banco; isto só mostra a tela certa)
   --------------------------------------------------------------------- */
function portaria() {
  const st = estado.eu?.status || "aprovado";
  if (st === "pendente") { telaEspera(); return true; }
  if (st === "bloqueado") { telaBloqueado(); return true; }
  return false;
}
function telaEspera() {
  raiz.innerHTML = UI.esperaHTML({ config: estado.config, nome: estado.eu?.apelido, logo: logo(), brasao: brasaoParoquia() });
  window.scrollTo({ top: 0 });
  $("#esp-ver").onclick = () => UI.carregando($("#esp-ver"), async () => {
    try {
      estado.config = (await API.config()) || estado.config;
      estado.eu = await API.eu();
      if (!estado.eu) { await API.sair(); return telaEntrar(); }   // conta excluída
      if (estado.eu.status === "aprovado") { UI.aviso("Seu cadastro foi aprovado! Bem-vindo(a) à PASCOM 🎉", "ok"); return telaDicasPrimeiraVez(); }
      if (estado.eu.status === "bloqueado") return telaBloqueado();
      UI.aviso("Ainda aguardando a aprovação da coordenação.");
    } catch (e) { UI.aviso(e.message, "erro"); }
  });
  $("#esp-sair").onclick = sairDaConta;
}
function telaBloqueado() {
  raiz.innerHTML = UI.esperaHTML({ config: estado.config, logo: logo(), brasao: brasaoParoquia(), bloqueado: true });
  $("#esp-sair").onclick = sairDaConta;
}
async function sairDaConta() {
  try { await API.sair(); } catch (e) { }
  estado.eu = null; telaEntrar();
}

// Depois do cadastro (ou da aprovação): as dicas da PASCOM antes de entrar no app
async function telaDicasPrimeiraVez() {
  try { estado.dicas = await API.dicas(); } catch (e) { estado.dicas = []; }
  if (!(estado.dicas || []).some((s) => (s.tutorial_itens || []).length)) return abrirApp();
  raiz.innerHTML = moldeEntrada(`<div class="passo boas-dicas">
    <h2 class="passo-titulo">Antes de começar 💡</h2>
    <p class="passo-sub">Algumas orientações para mantermos um padrão nas fotos e vídeos. Elas ficam sempre na aba <b>Dicas</b>.</p>
    ${dicasHTML()}
    <button class="btn btn-primario btn-bloco" id="entendi">Entendi, vamos lá!</button>
  </div>`, { compacto: true });
  window.scrollTo({ top: 0 });
  $("#entendi").onclick = () => UI.carregando($("#entendi"), async () => {
    const agora = new Date().toISOString();
    try { await API.atualizarEu(estado.eu.id, { tutorial_visto_em: agora }); estado.eu.tutorial_visto_em = agora; } catch (e) { }
    await abrirApp();
  });
}

/* ---------------------------------------------------------------------
   O QUE GOSTO DE FAZER (cadastro e perfil) — salva a cada toque
   --------------------------------------------------------------------- */
function montarGostos(el, { salvo } = {}) {
  const eu = estado.eu;
  const base = estado.config?.gostos_opcoes?.length ? estado.config.gostos_opcoes : ["Fotos", "Vídeos", "Artes", "Transmissão ao vivo"];
  const desenhar = () => {
    const meus = eu.gostos || [];
    const lista = [...base, ...meus.filter((g) => !base.includes(g))];
    el.innerHTML = `<div class="tags">${lista.map((g) => `<button class="tag ${meus.includes(g) ? "on" : ""}" data-g="${esc(g)}">${iconeGosto(g)} ${esc(g)}</button>`).join("")}
      <button class="tag mais" id="outro">+ Outro</button></div>`;
    $$("[data-g]", el).forEach((b) => (b.onclick = () => salvar(meus.includes(b.dataset.g) ? meus.filter((x) => x !== b.dataset.g) : [...meus, b.dataset.g])));
    $("#outro", el).onclick = () => UI.folha(`<h3>Outra coisa que você gosta de fazer</h3><p class="sub">Escreva em poucas palavras.</p>
      <div class="campo"><div class="entrada-campo"><input id="og" maxlength="30" placeholder="Ex.: Edição de vídeo"></div></div>
      <button class="btn btn-primario btn-bloco" id="os">Adicionar</button>`, {
      aoAbrir: (f, fechar) => {
        setTimeout(() => $("#og", f).focus(), 350);
        $("#os", f).onclick = () => {
          const g = $("#og", f).value.trim().replace(/\s+/g, " ");
          fechar();
          if (g && !(eu.gostos || []).includes(g)) salvar([...(eu.gostos || []), g]);
        };
      }
    });
  };
  async function salvar(novos) {
    const antes = eu.gostos;
    eu.gostos = novos; desenhar();
    try { await API.atualizarEu(eu.id, { gostos: novos }); salvo && salvo(); }
    catch (e) { eu.gostos = antes; desenhar(); UI.aviso(e.message, "erro"); }
  }
  desenhar();
}

/* ---------------------------------------------------------------------
   FOTO: escolhe, recorta em círculo e envia. Devolve o endereço (ou null)
   --------------------------------------------------------------------- */
async function escolherEEnviarFoto(camera) {
  const arq = await UI.escolherFoto(camera);
  if (!arq) return null;
  try {
    const blob = await UI.recortar(arq, { forma: "circulo", titulo: "Sua foto" });
    if (!blob) return null;
    UI.aviso("Enviando foto...");
    const url = await API.enviarFoto(blob);
    await API.atualizarEu(estado.eu.id, { foto_url: url });
    estado.eu.foto_url = url;
    UI.aviso("Foto atualizada! ✨", "ok");
    return url;
  } catch (e) { UI.aviso(e.message, "erro"); return null; }
}
function trocarFoto(aoFim) {
  UI.folha(`<h3>Foto do perfil</h3><p class="sub">Tire uma agora ou escolha da galeria.</p>
    <div class="foto-botoes"><button class="btn btn-claro" data-c="1">📷 Tirar foto</button><button class="btn btn-claro" data-c="0">🖼️ Galeria</button></div>`, {
    aoAbrir: (f, fechar) => $$("[data-c]", f).forEach((b) => (b.onclick = async () => {
      fechar();
      const url = await escolherEEnviarFoto(b.dataset.c === "1");
      if (url) { atualizarBolinhas(); aoFim ? aoFim() : irPara(estado.aba); }
    }))
  });
}

/* ---------------------------------------------------------------------
   APP (depois de entrar)
   --------------------------------------------------------------------- */
const TITULOS = { inicio: "Início", escala: "Escala do mês", dicas: "Dicas da PASCOM", perfil: "Meu perfil" };

async function abrirApp() {
  raiz.innerHTML = `<div class="app">
    <header class="topo" id="topo"><img src="${esc(marca())}" alt="">
      <div class="titulos"><h2 id="topo-titulo"></h2><small>${esc(nomeSistema())}</small></div></header>
    <main class="conteudo" id="aba"></main>
    <nav class="nav">
      <button data-aba="inicio">${ICONES.inicio}<span>Início</span></button>
      <button data-aba="escala">${ICONES.escala}<span>Escala</span></button>
      <button data-aba="dicas">${ICONES.dicas}<span>Dicas</span></button>
      <button data-aba="perfil">${ICONES.perfil}<span>Perfil</span></button>
    </nav></div>`;
  $$(".nav button").forEach((b) => (b.onclick = () => irPara(b.dataset.aba)));
  await carregarDados();
  irPara(estado.aba);
}

async function carregarDados() {
  const hoje = UI.isoData(new Date());
  const tenta = async (fn, padrao = []) => { try { const r = await fn(); return Array.isArray(padrao) && !Array.isArray(r) ? padrao : r || padrao; } catch (e) { return padrao; } };
  [estado.dicas, estado.igrejas, estado.excecoes, estado.eventos, estado.festas, estado.cels, estado.pubs] = await Promise.all([
    tenta(API.dicas), tenta(API.igrejas), tenta(() => API.excecoes(hoje)), tenta(() => API.eventos(hoje)), tenta(() => API.festas(hoje)),
    tenta(API.escala), tenta(API.todosPublicos)
  ]);
  estado.trocas = await tenta(API.trocasPendentes);
  atualizarBolinhas();
}
function atualizarBolinhas() {
  marcarBolinha("dicas", dicasNovas().length > 0);
  marcarBolinha("perfil", !estado.eu?.foto_url);
  marcarBolinha("escala", pendentes().length > 0);
  marcarBolinha("inicio", trocasRecebidas().length > 0);
}
function marcarBolinha(aba, ligar) {
  const b = $(`.nav [data-aba="${aba}"]`);
  if (!b) return;
  b.querySelector(".bolinha")?.remove();
  if (ligar) b.insertAdjacentHTML("beforeend", `<span class="bolinha"></span>`);
}

function irPara(aba) {
  estado.aba = aba;
  $$(".nav button").forEach((b) => b.classList.toggle("ativo", b.dataset.aba === aba));
  $("#topo-titulo").textContent = TITULOS[aba];
  const el = $("#aba");
  el.innerHTML = `<div class="aba" id="aba-in"></div>`;
  window.scrollTo({ top: 0 });
  ({ inicio: abaInicio, escala: abaEscala, dicas: abaDicas, perfil: abaPerfil })[aba]($("#aba-in"));
}

const rodape = () => `<div class="rodape">${esc(estado.config?.frase_rodape || "Comunicar é evangelizar.")}</div>`;
function avatarHTML(m, cls = "") {
  return `<div class="avatar ${cls}" ${m.foto_url ? `style="background-image:url('${esc(m.foto_url)}')"` : ""}>${m.foto_url ? "" : UI.iniciais(m.apelido)}</div>`;
}
function chipsEu(eu) {
  return `<div class="chips">${eu.insta ? `<span class="chip ac">📲 Posta no Insta</span>` : ""}
    ${(eu.gostos || []).map((g) => `<span class="chip escuro">${iconeGosto(g)} ${esc(g)}</span>`).join("")}
    ${eu.ativo ? "" : `<span class="chip escuro">⏸️ Inativo</span>`}</div>`;
}

/* ---------- ABA: INÍCIO ---------- */
function abaInicio(el) {
  const eu = estado.eu;
  const links = (estado.config?.links || []).filter((l) => l && l.url);
  const novas = dicasNovas().length;
  el.innerHTML = `<div class="entra-lista">
    <section class="perfil-capa ${ehMeuAniversario() ? "aniversario" : ""}"><div class="perfil-linha">
      ${avatarHTML(eu)}
      <div style="min-width:0"><p class="ola">${ehMeuAniversario() ? "🎉 Parabéns," : saudacao() + ","}</p><h1>${esc(eu.apelido)}</h1>${chipsEu(eu)}</div>
    </div>${ehMeuAniversario() ? `<p class="frase-aniv">${esc(fraseAniversario(eu.apelido))}</p>` : ""}</section>
    ${aniversariantesHojeHTML()}
    ${trocasRecebidasHTML()}
    ${!eu.foto_url ? `<div class="alerta"><span class="ico">📸</span><span>Falta sua foto no perfil.</span><button class="btn btn-primario btn-sm" id="por-foto">Adicionar</button></div>` : ""}
    ${!eu.ativo ? `<div class="alerta"><span class="ico">⏸️</span><span>Você está inativo e não entra nas próximas escalas.</span></div>` : ""}
    ${pendentes().length ? `<div class="alerta"><span class="ico">📤</span><span>Falta marcar o envio do material de <b>${pendentes().length}</b> dia(s).</span><button class="btn btn-primario btn-sm" id="ir-pend">Ver</button></div>` : ""}
    ${novas ? `<div class="alerta"><span class="ico">💡</span><span>${eu.tutorial_visto_em ? `Tem <b>${novas}</b> dica(s) nova(s) da coordenação.` : "Conheça as dicas da PASCOM para fotos e vídeos."}</span><button class="btn btn-primario btn-sm" id="ver-dicas">Ver</button></div>` : ""}
    <div class="grade-2">
      <div>
        <div class="cartao"><h3>📅 Meu próximo serviço <button class="btn btn-claro btn-sm mais" id="ver-escala">Ver tudo</button></h3>${minhaEscalaHTML()}</div>
        <div class="cartao"><h3>⏰ Próximas missas</h3>${proximasHTML()}</div>
      </div>
      <div class="cartao"><h3>🔗 Links da PASCOM</h3>
        ${links.length ? links.map((l) => `<a class="item" href="${esc(l.url)}" target="_blank" rel="noopener"><span class="ico">${/whatsapp|chat\.whatsapp/i.test(l.url) ? "💬" : /drive|photos|fotos/i.test(l.url) ? "📁" : "🔗"}</span>
          <span class="txt"><b>${esc(l.nome || "Link")}</b><small>Abrir</small></span><span class="seta">${ICONES.seta}</span></a>`).join("")
          : `<div class="vazio"><div class="ico">🔗</div><b>Nenhum link ainda</b>A coordenação vai cadastrar os grupos e as pastas.</div>`}
        <button class="item" id="pedir-arte"><span class="ico">🎨</span><span class="txt"><b>Pedir uma arte</b><small>Para quem faz as artes da PASCOM</small></span><span class="seta">${ICONES.seta}</span></button>
      </div>
    </div>
    ${rodape()}
  </div>`;
  const vd = $("#ver-dicas", el);
  if (vd) vd.onclick = () => irPara("dicas");
  const pf = $("#por-foto", el);
  if (pf) pf.onclick = () => trocarFoto();
  $("#ver-escala", el).onclick = () => { abaEsc = "meus"; irPara("escala"); };
  const ip = $("#ir-pend", el);
  if (ip) ip.onclick = () => { abaEsc = "passados"; irPara("escala"); };
  $("#pedir-arte", el).onclick = pedirArte;
  ligarTrocas(el);
}

// Próximas celebrações das igrejas (as datas andam sozinhas quando a missa acaba)
function proximasHTML() {
  const lista = UI.proximas({ igrejas: estado.igrejas, excecoes: estado.excecoes, eventos: estado.eventos,
    duracaoMin: estado.config?.duracao_padrao_min || 90, qtd: 5 });
  if (!lista.length) return `<div class="vazio"><div class="ico">⛪</div><b>Nada cadastrado ainda</b>A coordenação vai cadastrar as igrejas e os horários.</div>`;
  return lista.map((c) => {
    const agora = new Date(), ocorrendo = c.inicio <= agora && agora < c.fim;
    const hm = `${c.inicio.getHours()}:${String(c.inicio.getMinutes()).padStart(2, "0")}`;
    return `<div class="cel"><div class="cel-data ${UI.quando(c.inicio) === "Hoje" ? "hoje" : ""}"><b>${c.inicio.getDate()}</b><small>${UI.MESES_CURTOS[c.inicio.getMonth()]}</small></div>
      <div class="cel-info"><b>${esc(c.titulo)}</b><small>${UI.quando(c.inicio)} · ${UI.hora(hm)}${c.evento && c.igreja?.nome ? " · " + esc(c.igreja.nome) : ""}</small>
        ${ocorrendo ? `<div class="chips"><span class="chip verde">● Acontecendo agora</span></div>` : c.evento ? `<div class="chips"><span class="chip ac">⭐ Evento</span></div>` : ""}</div>
      ${c.igreja?.maps_url ? `<a class="icone-btn" href="${esc(c.igreja.maps_url)}" target="_blank" rel="noopener" aria-label="Como chegar">📍</a>` : ""}</div>`;
  }).join("");
}

/* ---------------------------------------------------------------------
   ESCALA (o que a equipe vê)
   --------------------------------------------------------------------- */
const pubPorId = (id) => (estado.pubs || []).find((m) => m.id === id);
const nomePorId = (id) => pubPorId(id)?.apelido || "Alguém";
const tipoCel = (c) => (c.festividade_id ? "festa" : c.evento_id ? "evento" : "missa");
const inicioCel = (c) => new Date(`${c.data}T${c.hora_inicio.slice(0, 5)}:00`);
function fimCel(c) {
  const f = new Date(`${c.data}T${(c.hora_fim || c.hora_inicio).slice(0, 5)}:00`);
  if (!c.hora_fim) f.setMinutes(f.getMinutes() + (estado.config?.duracao_padrao_min || 90));
  else if (c.hora_fim < c.hora_inicio) f.setDate(f.getDate() + 1);
  return f;
}
const jaPassou = (c) => fimCel(c) <= new Date();
const liberado = (c) => jaPassou(c) || c.presenca_liberada;
const igrejaDe = (c) => estado.igrejas.find((i) => i.id === c.igreja_id);
// Horário de chegada: o do dia > o da igreja > o padrão
function horaChegada(c) {
  const min = c.chegada_min ?? igrejaDe(c)?.chegada_min ?? estado.config?.chegada_min ?? 30;
  const t = inicioCel(c); t.setMinutes(t.getMinutes() - min);
  return UI.hora(`${t.getHours()}:${String(t.getMinutes()).padStart(2, "0")}`);
}
const servemEm = (c) => (c.alocacoes || []).filter((a) => a.funcao === "serve");
const postaEm = (c) => (c.alocacoes || []).find((a) => a.funcao === "posta");
const minhaServe = (c) => servemEm(c).find((a) => a.membro_id === estado.eu.id);
const minhaPosta = (c) => { const p = postaEm(c); return p && p.membro_id === estado.eu.id ? p : null; };
const ehMinha = (c) => !!(minhaServe(c) || minhaPosta(c));
const minhasCels = () => (estado.cels || []).filter(ehMinha);
const dataCurta = (c) => { const d = new Date(c.data + "T12:00"); return `${UI.DIAS[d.getDay()].toLowerCase()} (${c.data.slice(8)}/${c.data.slice(5, 7)})`; };
// Os meus que já terminaram e ainda falta marcar o envio do material
const pendentes = () => minhasCels().filter((c) => { const a = minhaServe(c); return a && liberado(c) && !a.material_enviado && a.presenca !== false; });

function fotoPub(id) {
  const m = pubPorId(id);
  return m?.foto_url ? `<div class="avatar sm" style="background-image:url('${esc(m.foto_url)}')"></div>` : `<div class="avatar sm">${UI.iniciais(m?.apelido || "?")}</div>`;
}
// WhatsApp de quem posta, com a mensagem pronta
function linkPosta(c, depois) {
  const p = postaEm(c), m = p && pubPorId(p.membro_id);
  if (!m?.whatsapp || p.membro_id === estado.eu.id) return "";
  const txt = depois
    ? `Oi, ${m.apelido}! 📸 Segue o material da ${c.titulo}, ${dataCurta(c)} às ${UI.hora(c.hora_inicio)}. — ${estado.eu.apelido}`
    : `Oi, ${m.apelido}! Sou ${estado.eu.apelido}, vou servir na ${c.titulo}, ${dataCurta(c)} às ${UI.hora(c.hora_inicio)}, e você posta. Depois da missa te mando o material. 📸`;
  return `https://wa.me/${UI.soNumeros(m.whatsapp)}?text=${encodeURIComponent(txt)}`;
}

// Cartão de uma celebração
function celMembroHTML(c) {
  const t = tipoCel(c), ig = igrejaDe(c);
  const d = new Date(c.data + "T12:00");
  const minhaS = minhaServe(c), minhaP = minhaPosta(c), posta = postaEm(c);
  const passou = jaPassou(c);
  const fita = minhaS && minhaP ? "VOCÊ SERVE E POSTA" : minhaS ? "VOCÊ SERVE" : minhaP ? "VOCÊ POSTA" : "";
  const linhasServe = servemEm(c).map((a) => `<div class="vaga ${a.membro_id === estado.eu.id ? "eu" : ""}">${fotoPub(a.membro_id)}
      <span class="vaga-nome"><b>${esc(nomePorId(a.membro_id))}${posta && posta.membro_id === a.membro_id ? " 📲" : ""}</b>${a.membro_id === estado.eu.id ? "<small>você</small>" : ""}</span></div>`).join("")
    || `<p class="dica" style="margin:0 2px 6px">A definir.</p>`;
  const blocoPosta = c.com_postagem ? `<div class="grupo-vaga"><small>📲 Quem posta</small>${posta
      ? `<div class="vaga posta ${minhaP ? "eu" : ""}">${fotoPub(posta.membro_id)}<span class="vaga-nome"><b>${esc(nomePorId(posta.membro_id))}</b><small>${minhaP ? "você" : servemEm(c).some((a) => a.membro_id === posta.membro_id) ? "está servindo nesta missa" : "recebe o material e posta"}</small></span></div>`
      : `<p class="dica" style="margin:0 2px">A definir.</p>`}</div>` : "";

  // Ações de quem está escalado
  let acoes = "";
  if (ehMinha(c) && !passou) {
    const wa = minhaS ? linkPosta(c, false) : "";
    acoes = `<div class="cel-rodape">
      ${ig?.maps_url ? `<a class="btn btn-claro btn-sm" href="${esc(ig.maps_url)}" target="_blank" rel="noopener">📍 Como chegar</a>` : ""}
      ${c.pasta_url ? `<a class="btn btn-claro btn-sm" href="${esc(c.pasta_url)}" target="_blank" rel="noopener">📁 Pasta</a>` : ""}
      ${wa ? `<a class="btn btn-claro btn-sm" href="${wa}" target="_blank" rel="noopener">💬 Falar com ${esc(nomePorId(posta.membro_id))}</a>` : ""}</div>
      ${minhaS && inicioCel(c) > new Date() ? acoesTrocaHTML(minhaS) : ""}${minhaP && inicioCel(c) > new Date() ? acoesTrocaHTML(minhaP) : ""}`;
  }
  let depois = "";
  if (minhaS && liberado(c)) {
    const wa = linkPosta(c, true);
    depois = minhaS.presenca === false ? `<div class="depois-box"><span>A coordenação marcou que você não pôde ir nesse dia.</span></div>` : `<div class="depois-box">
      ${!minhaS.material_enviado ? `<b>📸 Já mandou as fotos e os vídeos?</b>` : ""}
      ${wa && !minhaS.material_enviado ? `<a class="btn btn-verde btn-sm btn-bloco" href="${wa}" target="_blank" rel="noopener">💬 Mandar o material para ${esc(nomePorId(posta.membro_id))}</a>` : ""}
      ${c.pasta_url && !minhaS.material_enviado ? `<a class="btn btn-claro btn-sm btn-bloco" href="${esc(c.pasta_url)}" target="_blank" rel="noopener">📁 Abrir a pasta do dia</a>` : ""}
      <button class="btn ${minhaS.material_enviado ? "btn-fantasma" : "btn-primario"} btn-sm btn-bloco" data-material="${minhaS.id}">${minhaS.material_enviado ? "✅ Material enviado · desfazer" : "📤 Enviei o material"}</button>
    </div>`;
  }

  return `<div class="cel-card ${t} ${ehMinha(c) ? "minha" : ""} ${passou ? "passado-leve" : ""}" style="${UI.estiloIgreja(ig)}">
    ${fita ? `<span class="fita-voce">${fita}</span>` : ""}
    <div class="cel-cab">
      <div class="cel-data ${UI.quando(d) === "Hoje" ? "hoje" : ""}"><b>${d.getDate()}</b><small>${UI.MESES_CURTOS[d.getMonth()]}</small></div>
      <div class="cel-info"><b>${esc(c.titulo)}</b><small>${UI.DIAS[d.getDay()]} · ${UI.hora(c.hora_inicio)}${c.local ? " · " + esc(c.local) : ""}</small></div>
      ${t === "festa" ? `<span class="selo">🎉 Festa</span>` : t === "evento" ? `<span class="selo">⭐ Evento</span>` : ""}
    </div>
    ${passou ? "" : `<div class="cel-chegada">🕐 Chegar ${horaChegada(c)}</div>`}
    <div class="grupo-vaga"><small>👥 Servem</small>${linhasServe}</div>
    ${blocoPosta}${acoes}${depois}
  </div>`;
}

// Bloco "Meu próximo serviço" do Início
function minhaEscalaHTML() {
  const futuras = minhasCels().filter((c) => !jaPassou(c));
  if (!futuras.length) return `<div class="vazio"><div class="ico">🗓️</div><b>Nenhum dia marcado</b>${(estado.cels || []).length ? "Você não está escalado(a) nos próximos dias." : "Quando a escala for publicada, seus dias aparecem aqui."}</div>`;
  const [p, ...resto] = futuras;
  const dias = Math.round((new Date(p.data + "T12:00") - new Date(UI.isoData(new Date()) + "T12:00")) / 864e5);
  const funcao = minhaServe(p) && minhaPosta(p) ? "Você serve e posta" : minhaServe(p) ? "Você serve" : "📲 Você posta";
  const posta = postaEm(p);
  return `<div class="minha-prox" style="${UI.estiloIgreja(igrejaDe(p))}">
      <small>${funcao}</small><b>${esc(p.titulo)}</b>
      <small>${UI.quando(inicioCel(p))} · ${UI.hora(p.hora_inicio)} · chegar ${horaChegada(p)}</small>
      ${minhaServe(p) && posta && posta.membro_id !== estado.eu.id ? `<small>📲 Quem posta: <b style="display:inline;font-size:inherit">${esc(nomePorId(posta.membro_id))}</b></small>` : ""}
      <div class="contagem"><b>${dias <= 0 ? "Hoje" : dias}</b><small>${dias <= 0 ? "" : dias === 1 ? "dia" : "dias"}</small></div>
    </div>
    ${resto.slice(0, 3).map((c) => `<div class="cel"><div class="cel-data"><b>${+c.data.slice(8)}</b><small>${UI.MESES_CURTOS[+c.data.slice(5, 7) - 1]}</small></div>
      <div class="cel-info"><b>${esc(c.titulo)}</b><small>${UI.quando(inicioCel(c))} · ${UI.hora(c.hora_inicio)}${minhaPosta(c) && !minhaServe(c) ? " · 📲 você posta" : ""}</small></div></div>`).join("")}`;
}

// Botão "Enviei o material"
function ligarEscala(el) {
  const acharAloc = (id) => { for (const c of estado.cels || []) { const a = (c.alocacoes || []).find((x) => x.id === id); if (a) return a; } return null; };
  $$("[data-material]", el).forEach((b) => (b.onclick = () => UI.carregando(b, async () => {
    const a = acharAloc(b.dataset.material);
    const novo = !a.material_enviado;
    try {
      await API.marcarMaterial(a.id, novo);
      a.material_enviado = novo; if (novo) a.presenca = true;
      UI.aviso(novo ? "Material enviado! Obrigado 📸" : "Desmarcado.", "ok");
      atualizarBolinhas(); irPara(estado.aba);
    } catch (e) { UI.aviso(e.message, "erro"); }
  })));
}

/* ---------------------------------------------------------------------
   NÃO POSSO IR E TROCAS
   Na PASCOM ninguém falta: quem não pode avisa no grupo e troca com alguém.
   A troca é sempre da mesma função (servir com servir, postar com postar).
   --------------------------------------------------------------------- */
const funcaoTxt = (a) => (a.funcao === "posta" ? "postar" : "servir");
const trocasRecebidas = () => (estado.trocas || []).filter((t) => t.destinatario_id === estado.eu.id);
const trocasEnviadas = (alocId) => (estado.trocas || []).filter((t) => t.alocacao_origem === alocId && t.solicitante_id === estado.eu.id);
function acharAloc(id) {
  for (const c of estado.cels || []) { const a = (c.alocacoes || []).find((x) => x.id === id); if (a) return { a, c }; }
  return null;
}

// Botões da troca no meu card (só para dia que ainda não chegou)
function acoesTrocaHTML(a) {
  const rot = a.funcao === "posta" ? "postar" : "ir";
  if (!a.nao_pode) return `<button class="btn btn-fantasma btn-sm btn-bloco" data-naoposso="${a.id}">🙋 Não posso ${rot} nesse dia${a.funcao === "posta" ? " (postagem)" : ""}</button>`;
  const env = trocasEnviadas(a.id);
  return `<div class="troca-box">
    <p><b>Você marcou que não pode ${funcaoTxt(a)}.</b> Avise no grupo e, quando alguém puder, peça a troca para essa pessoa.</p>
    ${env.map((t) => `<div class="troca-pend">${fotoPub(t.destinatario_id)}<span>⏳ Esperando <b>${esc(nomePorId(t.destinatario_id))}</b> responder</span>
      <button class="link-btn" data-cancelar="${t.id}">Cancelar</button></div>`).join("")}
    <div class="acoes" style="margin-top:8px"><button class="btn btn-verde btn-sm" data-avisar="${a.id}">📤 Avisar grupo</button>
      <button class="btn btn-primario btn-sm" data-pedir="${a.id}">🔁 Pedir troca</button></div>
    <button class="link-btn" data-possosim="${a.id}" style="margin-top:6px">Consigo sim (desmarcar)</button>
  </div>`;
}

function ligarTrocas(el) {
  const recarregar = async () => { await carregarDados(); irPara(estado.aba); };
  $$("[data-naoposso]", el).forEach((b) => (b.onclick = async () => {
    const o = acharAloc(b.dataset.naoposso);
    if (!(await UI.confirmar(`Não vai poder ${funcaoTxt(o.a)}?`, `${o.c.titulo} · ${UI.quando(inicioCel(o.c))}, ${UI.hora(o.c.hora_inicio)}. A coordenação é avisada. Depois é só combinar no grupo e pedir a troca.`, "Não posso", "btn-perigo"))) return;
    try { await API.naoPosso(o.a.id, true); o.a.nao_pode = true; avisarGrupo(o); await recarregar(); }
    catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $$("[data-possosim]", el).forEach((b) => (b.onclick = async () => {
    try { await API.naoPosso(b.dataset.possosim, false); UI.aviso("Que bom! Você continua na escala 💙", "ok"); await recarregar(); }
    catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $$("[data-avisar]", el).forEach((b) => (b.onclick = () => avisarGrupo(acharAloc(b.dataset.avisar))));
  $$("[data-pedir]", el).forEach((b) => (b.onclick = () => pedirTroca(acharAloc(b.dataset.pedir), recarregar)));
  $$("[data-cancelar]", el).forEach((b) => (b.onclick = async () => {
    try { await API.responderTroca(b.dataset.cancelar, "cancelada"); UI.aviso("Pedido cancelado.", "ok"); await recarregar(); }
    catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $$("[data-responder]", el).forEach((b) => (b.onclick = () => responderTroca((estado.trocas || []).find((t) => t.id === b.dataset.responder), recarregar)));
}

// Link do grupo da PASCOM (o primeiro link de WhatsApp das Configurações)
const linkGrupo = () => (estado.config?.links || []).find((l) => /chat\.whatsapp\.com/i.test(l.url || ""))?.url;

// Mensagem pronta para o grupo
function avisarGrupo(o) {
  const d = new Date(o.c.data + "T12:00");
  const msg = `🙏 Oi, pessoal da PASCOM!\nNão vou conseguir ${funcaoTxt(o.a)} na *${o.c.titulo}*, ${UI.DIAS[d.getDay()].toLowerCase()} (${o.c.data.slice(8)}/${o.c.data.slice(5, 7)}) às ${UI.hora(o.c.hora_inicio)}.\nAlguém pode trocar comigo? Se puder, me avisa aqui que eu faço a troca pelo app. 💙\n— ${estado.eu.apelido}`;
  const grupo = linkGrupo();
  UI.folha(`<h3>Avise no grupo 📤</h3><p class="sub">Mande esta mensagem no grupo. Quando alguém puder, toque em <b>Pedir troca</b> e escolha a pessoa.</p>
    <div class="msg-pronta">${esc(msg).replace(/\n/g, "<br>").replace(/\*(.+?)\*/g, "<b>$1</b>")}</div>
    <button class="btn btn-verde btn-bloco" id="mandar">💬 Mandar no WhatsApp</button>
    <div class="acoes" style="margin-top:8px"><button class="btn btn-claro btn-sm" id="copiar">📋 Copiar</button>
      ${grupo ? `<a class="btn btn-claro btn-sm" href="${esc(grupo)}" target="_blank" rel="noopener">Abrir o grupo</a>` : ""}</div>`, {
    aoAbrir: (f) => {
      $("#mandar", f).onclick = async () => {
        if (navigator.share) { try { await navigator.share({ text: msg }); return; } catch (e) { if (e.name === "AbortError") return; } }
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
      };
      $("#copiar", f).onclick = async () => {
        try { await navigator.clipboard.writeText(msg); UI.aviso("Mensagem copiada! Cole no grupo.", "ok"); }
        catch (e) { UI.aviso("Não deu para copiar. Segure no texto para copiar.", "erro"); }
      };
    }
  });
}

// Escolher com quem trocar (quem combinou no grupo)
function pedirTroca(o, aoFim) {
  const ehPosta = o.a.funcao === "posta";
  const agora = new Date();
  const lista = (estado.pubs || []).filter((m) => m.ativo && m.id !== estado.eu.id && (!ehPosta || m.insta)).map((m) => {
    const datas = (estado.cels || []).filter((c) => (c.alocacoes || []).some((a) => a.membro_id === m.id && a.funcao === o.a.funcao) && fimCel(c) > agora);
    const naMesma = (o.c.alocacoes || []).some((a) => a.membro_id === m.id && a.funcao === o.a.funcao);
    const servindoNoDia = !ehPosta && (estado.cels || []).some((c) => c.data === o.c.data && (c.alocacoes || []).some((a) => a.membro_id === m.id && a.funcao === "serve"));
    const motivo = !m.tem_app ? "Ainda não tem o app (peça à coordenação)" : naMesma ? `Já vai ${funcaoTxt(o.a)} nessa missa` : servindoNoDia ? "Já está servindo nesse dia" : "";
    return { m, datas, motivo };
  }).sort((x, y) => (x.motivo ? 1 : 0) - (y.motivo ? 1 : 0) || x.m.apelido.localeCompare(y.m.apelido));
  const dc = (c) => `${UI.DIAS_CURTOS[new Date(c.data + "T12:00").getDay()]}, ${c.data.slice(8)}/${c.data.slice(5, 7)}`;
  UI.folha(`<h3>Pedir troca 🔁</h3><p class="sub">${ehPosta ? "📲 Postagem · " : ""}${esc(o.c.titulo)} · ${UI.quando(inicioCel(o.c))}, ${UI.hora(o.c.hora_inicio)}. Escolha quem combinou com você no grupo.</p>
    ${ehPosta ? `<p class="dica" style="margin:-6px 2px 10px">Postagem só pode ser trocada com quem tem acesso ao Instagram 📲.</p>` : ""}
    <div class="entrada-campo" style="margin-bottom:8px"><input id="bt" placeholder="🔎 Buscar"></div><div id="lt"></div>`, {
    aoAbrir: (f, fechar) => {
      const desenhar = (txt = "") => {
        const s = txt.toLowerCase();
        $("#lt", f).innerHTML = lista.filter((x) => !s || x.m.apelido.toLowerCase().includes(s) || x.m.nome_completo.toLowerCase().includes(s)).map((x) =>
          `<button class="pessoa-btn" data-id="${x.m.id}" ${x.motivo ? "disabled style='opacity:.45'" : ""}><div class="pessoa">${fotoPub(x.m.id)}
            <div class="txt"><b>${esc(x.m.apelido)}</b><small>${x.motivo || (x.datas.length ? `Próximos dias: ${x.datas.slice(0, 3).map(dc).join(" · ")}${x.datas.length > 3 ? ` +${x.datas.length - 3}` : ""}` : "Sem dias marcados")}</small></div></div></button>`).join("")
          || `<div class="vazio" style="padding:14px"><small>Ninguém encontrado.</small></div>`;
        $$("[data-id]", f).forEach((b) => (b.onclick = async () => {
          const m = pubPorId(b.dataset.id);
          if (!(await UI.confirmar(`Pedir troca para ${m.apelido}?`, "A pessoa recebe o pedido no app e escolhe qual data dela passa para você. A escala só muda quando ela aceitar.", "Enviar pedido"))) return;
          try { await API.pedirTroca(o.a.id, m.id); fechar(); UI.aviso(`Pedido enviado para ${m.apelido}! ⏳`, "ok"); aoFim(); }
          catch (e) { UI.aviso(e.message, "erro"); }
        }));
      };
      desenhar();
      $("#bt", f).oninput = (e) => desenhar(e.target.value);
    }
  });
}

// Responder um pedido: aceitar escolhendo a data que passo (ou só substituir), ou recusar
function responderTroca(t, aoFim) {
  const o = acharAloc(t.alocacao_origem);
  if (!o) return UI.aviso("Essa escala mudou e o pedido não vale mais.", "erro");
  const agora = new Date();
  const ehPosta = o.a.funcao === "posta";
  const diasDele = new Set((estado.cels || []).filter((c) => (c.alocacoes || []).some((a) => a.membro_id === t.solicitante_id && a.funcao === o.a.funcao)).map((c) => c.id));
  let minhas = (estado.cels || []).flatMap((c) => (c.alocacoes || []).filter((a) => a.membro_id === estado.eu.id && a.funcao === o.a.funcao).map((a) => ({ a, c })))
    .filter((x) => inicioCel(x.c) > agora && x.c.id !== o.c.id && !diasDele.has(x.c.id));
  // Já sirvo em outra missa nesse mesmo dia: só dá para trocar entregando esse horário (senão eu serviria 2 vezes no dia)
  const mesmoDia = !ehPosta ? minhas.filter((x) => x.c.data === o.c.data) : [];
  if (mesmoDia.length) minhas = mesmoDia;
  const bloqueio = (o.c.alocacoes || []).some((a) => a.membro_id === estado.eu.id && a.funcao === o.a.funcao) ? `Você já vai ${funcaoTxt(o.a)} nessa missa.` : "";
  UI.folha(`<h3>Pedido de troca 🔁</h3>
    <div class="quem-pediu">${fotoPub(t.solicitante_id)}<p class="sub" style="margin:0"><b>${esc(nomePorId(t.solicitante_id))}</b> não pode ${funcaoTxt(o.a)} e pediu para você assumir:</p></div>
    <div class="cel-card" style="margin-bottom:14px;${UI.estiloIgreja(igrejaDe(o.c))}"><div class="cel-cab">
      <div class="cel-data"><b>${+o.c.data.slice(8)}</b><small>${UI.MESES_CURTOS[+o.c.data.slice(5, 7) - 1]}</small></div>
      <div class="cel-info"><b>${ehPosta ? "📲 " : ""}${esc(o.c.titulo)}</b><small>${UI.quando(inicioCel(o.c))} · ${UI.hora(o.c.hora_inicio)}${ehPosta ? " · postagem" : ` · chegar ${horaChegada(o.c)}`}</small></div></div></div>
    ${bloqueio ? `<div class="alerta"><span class="ico">⚠️</span><span>${bloqueio} Não dá para aceitar.</span></div>` : `
    <p style="font-weight:700;margin:0 0 8px">${minhas.length ? "Qual data sua você passa para essa pessoa?" : "Você não tem outra data para trocar."}</p>
    <p class="dica" style="margin:-4px 2px 10px">${mesmoDia.length ? "Você já serve nesse dia, então a troca é com esse seu horário." : minhas.length ? "Toque no dia que você quer passar." : "Você vai no lugar da pessoa, e ela ganha prioridade na escala do próximo mês."}</p>
    <div class="opcoes" id="ops">${minhas.map((x) => `<button class="opcao" data-d="${x.a.id}"><span class="cel-data" style="width:44px;height:44px;flex:none"><b>${+x.c.data.slice(8)}</b><small>${UI.MESES_CURTOS[+x.c.data.slice(5, 7) - 1]}</small></span>
      <span><b>${esc(x.c.titulo)}</b><small>${UI.quando(inicioCel(x.c))} · ${UI.hora(x.c.hora_inicio)}</small></span></button>`).join("")}
      ${!minhas.length ? `<button class="opcao ativa" data-d=""><span style="font-size:22px">🤝</span><span><b>Só substituir</b><small>Eu vou no lugar, sem passar data</small></span></button>` : ""}</div>`}
    <div class="acoes"><button class="btn btn-perigo" id="recusar">Recusar</button>${bloqueio ? "" : `<button class="btn btn-verde" id="aceitar" ${minhas.length ? "disabled" : ""}>✅ Aceitar</button>`}</div>`, {
    aoAbrir: (f, fechar) => {
      $$("#ops .opcao", f).forEach((b) => (b.onclick = () => {
        $$("#ops .opcao", f).forEach((x) => x.classList.toggle("ativa", x === b));
        const ac = $("#aceitar", f); if (ac) ac.disabled = false;
      }));
      const ac = $("#aceitar", f);
      if (ac) ac.onclick = () => UI.carregando(ac, async () => {
        const destino = $("#ops .opcao.ativa", f)?.dataset.d || null;
        try { await API.aceitarTroca(t.id, destino); fechar(); UI.aviso("Troca feita! A escala já foi atualizada 💙", "ok"); aoFim(); }
        catch (e) { UI.aviso(e.message, "erro"); }
      });
      $("#recusar", f).onclick = async () => {
        try { await API.responderTroca(t.id, "recusada"); fechar(); UI.aviso("Pedido recusado.", "ok"); aoFim(); }
        catch (e) { UI.aviso(e.message, "erro"); }
      };
    }
  });
}

// Pedidos recebidos, no Início
function trocasRecebidasHTML() {
  return trocasRecebidas().map((t) => {
    const o = acharAloc(t.alocacao_origem);
    return o ? `<div class="alerta troca-alerta">${fotoPub(t.solicitante_id)}<span><b>${esc(nomePorId(t.solicitante_id))}</b> pediu para trocar com você${o.a.funcao === "posta" ? " (postagem)" : ""}: <b>${esc(o.c.titulo)}</b> · ${UI.quando(inicioCel(o.c))}, ${UI.hora(o.c.hora_inicio)}</span>
      <button class="btn btn-primario btn-sm" data-responder="${t.id}">Responder</button></div>` : "";
  }).join("");
}

/* ---------------------------------------------------------------------
   PEDIR UMA ARTE (para quem marcou 🎨 Artes no perfil)
   --------------------------------------------------------------------- */
const MSG_ARTE = "Oi, {nome}! Tudo bem? 🎨\nPreciso de uma arte para a PASCOM:\n\n📌 *Sobre:* {assunto}\n📅 *Para o dia:* {dia}\n📝 *Detalhes:* {detalhes}\n\nVocê consegue me ajudar? Obrigado(a)! 🙏";
function pedirArte() {
  const artistas = (estado.pubs || []).filter((m) => m.ativo && (m.gostos || []).includes("Artes") && m.whatsapp && m.id !== estado.eu.id);
  UI.folha(`<h3>Pedir uma arte 🎨</h3><p class="sub">Preencha e escolha quem vai fazer. Abre o WhatsApp com a mensagem pronta.</p>
    <div class="campo"><label for="aa">Sobre o que é a arte?</label><div class="entrada-campo"><input id="aa" maxlength="80" placeholder="Ex.: Festa de São Cristóvão"></div></div>
    <div class="campo"><label for="ad">Para que dia?</label><div class="entrada-campo"><input id="ad" type="date"></div></div>
    <div class="campo"><label for="ax">Detalhes (opcional)</label><div class="entrada-campo"><textarea id="ax" maxlength="300" placeholder="Ex.: horário, tamanho para o Stories, frase..."></textarea></div></div>
    <p style="font-weight:700;margin:6px 2px 8px">Quem vai fazer?</p>
    <div class="opcoes" id="art">${artistas.map((m) => `<button class="opcao" data-id="${m.id}">${fotoPub(m.id)}<span style="flex:1"><b>${esc(m.apelido)}</b><small>🎨 Faz artes</small></span><span style="color:var(--verde);font-weight:700">WhatsApp ›</span></button>`).join("")
      || `<div class="vazio" style="padding:10px"><small>Ninguém marcou 🎨 Artes no perfil ainda.</small></div>`}</div>`, {
    aoAbrir: (f, fechar) => $$("#art [data-id]", f).forEach((b) => (b.onclick = () => {
      const assunto = $("#aa", f).value.trim(), dia = $("#ad", f).value;
      if (!assunto) return UI.aviso("Escreva sobre o que é a arte.", "erro");
      if (!dia) return UI.aviso("Escolha o dia.", "erro");
      const m = pubPorId(b.dataset.id), d = new Date(dia + "T12:00");
      const msg = (estado.config?.msg_arte || MSG_ARTE).replace(/\{nome\}/g, m.apelido).replace(/\{assunto\}/g, assunto)
        .replace(/\{dia\}/g, `${UI.DIAS[d.getDay()].toLowerCase()}, ${d.getDate()} de ${UI.MESES[d.getMonth()]}`)
        .replace(/\{detalhes\}/g, $("#ax", f).value.trim() || "—") + `\n— ${estado.eu.apelido}`;
      window.open(`https://wa.me/${UI.soNumeros(m.whatsapp)}?text=${encodeURIComponent(msg)}`, "_blank");
      fechar();
    }))
  });
}

/* ---------------------------------------------------------------------
   ANIVERSÁRIOS
   --------------------------------------------------------------------- */
const FRASE_ANIV = "Feliz aniversário, {nome}! 🎉 Que Nossa Senhora do Rosário interceda por você e que Deus abençoe sua vida com muita paz e alegria. Obrigado por evangelizar com a gente na PASCOM! 📸";
const ehMeuAniversario = () => estado.eu?.aniversario === UI.hojeMMDD();
const fraseAniversario = (nome) => (estado.config?.frase_aniversario || FRASE_ANIV).replace(/\{nome\}/g, nome);
function aniversariantesHojeHTML() {
  const hoje = UI.hojeMMDD();
  return (estado.pubs || []).filter((m) => m.ativo && m.aniversario === hoje && m.id !== estado.eu.id).map((m) => `<div class="aniv-card">${fotoPub(m.id)}
    <span>🎂 Hoje é aniversário de <b>${esc(m.apelido)}</b>! Mande seus parabéns no grupo 🎉</span></div>`).join("");
}

/* ---------- ABA: ESCALA ---------- */
let abaEsc = "proximas";
let relogioEscala = null;
function abaEscala(el) {
  const proximas = (estado.cels || []).filter((c) => !jaPassou(c));
  const meusProx = proximas.filter(ehMinha);
  const passados = minhasCels().filter(jaPassou).sort((a, b) => (b.data + b.hora_inicio).localeCompare(a.data + a.hora_inicio));
  const pend = pendentes().length;
  const lista = abaEsc === "proximas" ? proximas : abaEsc === "meus" ? meusProx : passados;
  const vazio = {
    proximas: ["🗓️", "Nenhuma celebração pela frente", "Quando a coordenação publicar a escala, ela aparece aqui."],
    meus: ["🙋", "Você não tem dias marcados", "Quando você for escalado(a), seus próximos dias aparecem aqui."],
    passados: ["✅", "Nada por aqui ainda", "Depois que um dia seu terminar, ele vem para cá para você marcar o envio do material."]
  }[abaEsc];

  let corpo;
  if (!lista.length) corpo = `<div class="cartao"><div class="vazio"><div class="ico">${vazio[0]}</div><b>${vazio[1]}</b>${vazio[2]}</div></div>`;
  else if (abaEsc === "passados") {
    corpo = `${pend ? `<div class="alerta"><span class="ico">📤</span><span>Você tem <b>${pend}</b> dia(s) para marcar o envio do material.</span></div>` : ""}
      <div class="lista-cels">${lista.map(celMembroHTML).join("")}</div>`;
  } else {
    const porMes = {};
    for (const c of lista) (porMes[c.data.slice(0, 7)] = porMes[c.data.slice(0, 7)] || []).push(c);
    corpo = Object.entries(porMes).map(([ym, lst]) => `<div class="mes-linha"><h3 class="mes-titulo">${UI.MESES[+ym.slice(5) - 1].replace(/^./, (l) => l.toUpperCase())} de ${ym.slice(0, 4)}</h3>
      <button class="btn btn-claro btn-sm" data-baixar="${ym}">📄 Baixar</button></div>
      <div class="lista-cels">${lst.map(celMembroHTML).join("")}</div>`).join("");
  }
  el.innerHTML = `<div class="abas">
      <button data-t="proximas" class="${abaEsc === "proximas" ? "on" : ""}">Próximas</button>
      <button data-t="meus" class="${abaEsc === "meus" ? "on" : ""}">Meus dias${meusProx.length ? ` (${meusProx.length})` : ""}</button>
      <button data-t="passados" class="${abaEsc === "passados" ? "on" : ""}">Passaram${pend ? ` (${pend})` : ""}</button>
    </div>${corpo}${rodape()}`;
  $$(".abas button", el).forEach((b) => (b.onclick = () => { abaEsc = b.dataset.t; abaEscala(el); window.scrollTo({ top: 0 }); }));
  $$("[data-baixar]", el).forEach((b) => (b.onclick = () => baixarMes(b.dataset.baixar)));
  ligarEscala(el);
  ligarTrocas(el);

  // Com o app aberto: quando uma missa termina, ela muda de aba sozinha
  clearInterval(relogioEscala);
  const assinatura = () => (estado.cels || []).filter(jaPassou).length;
  const atual = assinatura();
  relogioEscala = setInterval(() => {
    if (estado.aba !== "escala" || !document.body.contains(el)) return clearInterval(relogioEscala);
    if (assinatura() !== atual) abaEscala(el);
  }, 30000);
}

// Imagem, PDF ou texto do mês (escala completa, com o meu nome em destaque)
function baixarMes(ym) {
  const [ano, mes] = ym.split("-").map(Number);
  const cels = (estado.cels || []).filter((c) => c.data.slice(0, 7) === ym).map((c) => {
    const p = postaEm(c);
    return {
      data: c.data, hora_inicio: c.hora_inicio, titulo: c.titulo, local: c.local, tipo: tipoCel(c),
      cor: UI.corIgreja(igrejaDe(c)), chegada: horaChegada(c), com_postagem: c.com_postagem, pasta_url: c.pasta_url,
      servem: servemEm(c).map((a) => ({ nome: nomePorId(a.membro_id), eu: a.membro_id === estado.eu.id })),
      posta: p ? { nome: nomePorId(p.membro_id), eu: p.membro_id === estado.eu.id } : null
    };
  });
  PDFEscala.abrir({ ano, mes, cels, config: estado.config, destaque: `${estado.eu.apelido} (você)`, arquivo: `Escala PASCOM ${UI.MESES[mes - 1]} ${ano}` });
}

/* ---------- ABA: DICAS ---------- */
// dica é "nova" quando foi criada ou editada depois da última vez que abri as dicas
function dicasNovas() {
  const visto = estado.eu?.tutorial_visto_em ? new Date(estado.eu.tutorial_visto_em) : null;
  return (estado.dicas || []).flatMap((s) => s.tutorial_itens || []).filter((i) => !visto || new Date(i.atualizado_em) > visto);
}
function dicasHTML() {
  // na primeira vez tudo é novo: não precisa marcar cada uma
  const novas = new Set(estado.eu?.tutorial_visto_em ? dicasNovas().map((i) => i.id) : []);
  const secoes = (estado.dicas || []).filter((s) => (s.tutorial_itens || []).length);
  if (!secoes.length) return `<div class="cartao"><div class="vazio"><div class="ico">💡</div><b>Nenhuma dica ainda</b>A coordenação vai colocar as orientações aqui.</div></div>`;
  const recados = secoes.flatMap((s) => s.tutorial_itens.filter((i) => i.destaque));
  return `${secoes.map((s) => {
      const itens = s.tutorial_itens.filter((i) => !i.destaque);
      if (!itens.length) return "";
      return `<div class="cartao dicas-secao"><h3><span class="ico">${esc(s.icone || "💡")}</span>${esc(s.titulo)}</h3>
        ${itens.map((i, n) => `<div class="dica-item"><span class="n">${n + 1}</span><p>${esc(i.texto)}${novas.has(i.id) ? `<span class="selo-novo">Novo</span>` : ""}</p></div>`).join("")}</div>`;
    }).join("")}
    ${recados.map((i) => `<div class="recado"><p>${esc(i.texto)}${novas.has(i.id) ? `<span class="selo-novo">Novo</span>` : ""}</p></div>`).join("")}`;
}
async function abaDicas(el) {
  el.innerHTML = `<p class="passo-sub" style="margin:0 0 14px">Cuidados para mantermos um padrão nas fotos e vídeos. 📸</p>
    <div class="entra-lista">${dicasHTML()}</div>${rodape()}`;
  // marca como visto (o selo "Novo" some na próxima vez)
  if (dicasNovas().length) {
    const agora = new Date().toISOString();
    try { await API.atualizarEu(estado.eu.id, { tutorial_visto_em: agora }); estado.eu.tutorial_visto_em = agora; marcarBolinha("dicas", false); }
    catch (e) { /* sem internet: tenta da próxima vez */ }
  }
}

/* ---------- ABA: PERFIL ---------- */
function abaPerfil(el) {
  const eu = estado.eu;
  const item = (id, ico, t, s) => `<button class="item" id="${id}"><span class="ico">${ico}</span><span class="txt"><b>${t}</b><small>${s}</small></span><span class="seta">${ICONES.seta}</span></button>`;
  const gostos = (eu.gostos || []).length ? eu.gostos.join(", ") : "Fotos, vídeos, artes...";
  el.innerHTML = `<div class="entra-lista">
    <section class="perfil-capa"><div class="perfil-linha">
      ${avatarHTML(eu, "tocar")}
      <div style="min-width:0"><h1>${esc(eu.apelido)}</h1>
        <p class="ola" style="margin-top:2px">${esc(eu.nome_completo)}</p>
        <p class="ola">${esc(UI.telefoneBonito(eu.telefone))}</p>${chipsEu(eu)}</div>
    </div></section>
    ${!eu.foto_url ? `<div class="alerta"><span class="ico">📸</span><span>Adicione sua foto para completar o perfil.</span><button class="btn btn-primario btn-sm" id="por-foto">Adicionar</button></div>` : ""}

    <div class="cartao">
      ${item("aj-dados", "✏️", "Meus dados", "Apelido e foto")}
      ${item("aj-gostos", "🎬", "O que gosto de fazer", esc(gostos))}
      ${item("aj-aniv", "🎂", "Meu aniversário", eu.aniversario ? UI.aniversarioBonito(eu.aniversario) : "Opcional, para receber os parabéns")}
      ${item("aj-disp", "📍", "Onde e quando posso servir", "Igrejas, horários e festas")}
    </div>

    <div class="cartao">
      <div class="item" style="cursor:default"><span class="ico">⏸️</span><span class="txt"><b>Ficar inativo</b><small>Não entra nas próximas escalas</small></span>
        <label class="switch"><input type="checkbox" id="inativo" ${eu.ativo ? "" : "checked"} aria-label="Ficar inativo"><span></span></label></div>
      ${item("aj-corrigir", "📝", "Corrigir nome ou telefone", "Pede à coordenação pelo WhatsApp")}
      ${item("aj-dicas", "💡", "Dicas da PASCOM", "Orientações para fotos e vídeos")}
      ${item("aj-arte", "🎨", "Pedir uma arte", "Abre o WhatsApp de quem faz as artes")}
      ${item("aj-guia", "❓", "Como usar o app", "Escala, trocas, material e mais")}
      <button class="item" id="sair"><span class="ico" style="background:var(--perigo-claro);color:var(--perigo)">${ICONES.sair}</span><span class="txt"><b style="color:var(--perigo)">Sair</b></span></button>
      ${coordNesteAparelho() ? `<a class="item" href="${IR_PAINEL}" style="text-decoration:none;color:inherit"><span class="ico">🔐</span><span class="txt"><b>Painel do coordenador</b><small>Entra na área da coordenação</small></span><span class="seta">${ICONES.seta}</span></a>` : ""}
    </div>
    ${rodape()}
  </div>`;

  const recarregar = () => estado.aba === "perfil" && irPara("perfil");
  $(".avatar.tocar", el).onclick = () => trocarFoto();
  const pf = $("#por-foto", el);
  if (pf) pf.onclick = () => trocarFoto();
  $("#aj-dados", el).onclick = painelDados;
  $("#aj-gostos", el).onclick = () => UI.painel("O que gosto de fazer", `<div class="cartao"><p class="passo-sub" style="margin:0 0 14px">Toque para marcar ou desmarcar. Salva sozinho.</p><div id="gostos"></div></div>
    <p class="dica" style="margin:0 6px">Quem marca <b>🎨 Artes</b> aparece na lista do botão "Pedir uma arte".</p>`,
    (p, { salvo }) => montarGostos($("#gostos", p), { salvo: () => { salvo(); } }));
  $("#aj-aniv", el).onclick = () => editarAniversario("Meu aniversário", eu.aniversario, async (v) => {
    await API.atualizarEu(eu.id, { aniversario: v || null }); eu.aniversario = v || null; recarregar();
  });
  $("#aj-disp", el).onclick = painelDisponibilidade;
  $("#aj-corrigir", el).onclick = () => pedirAoCoordenador(
    `Olá! Sou ${eu.nome_completo} (${UI.telefoneBonito(eu.telefone)}) e preciso corrigir meus dados no app da PASCOM.\n\nO que precisa mudar: `);
  $("#aj-dicas", el).onclick = () => irPara("dicas");
  $("#aj-arte", el).onclick = pedirArte;
  $("#aj-guia", el).onclick = guiaMembro;
  $("#inativo", el).onchange = async (e) => {
    const ativo = !e.target.checked;
    try {
      await API.atualizarEu(eu.id, { ativo });
      eu.ativo = ativo;
      UI.aviso(ativo ? "Você voltou a entrar nas escalas 💙" : "Pronto. Você fica fora das próximas escalas.", "ok");
      recarregar();
    } catch (err) { e.target.checked = !e.target.checked; UI.aviso(err.message, "erro"); }
  };
  $("#sair", el).onclick = async () => {
    if (!(await UI.confirmar("Sair da conta?", "Você vai precisar do telefone e da senha para entrar de novo.", "Sair", "btn-perigo"))) return;
    await API.sair(); estado.eu = null; estado.aba = "inicio"; telaEntrar();
  };
}

/* ---------- Painel: meus dados ---------- */
function painelDados() {
  const eu = estado.eu;
  UI.painel("Meus dados", `
    <div class="cartao" style="display:grid;justify-items:center;gap:12px">
      <div class="foto-circulo" id="fc" ${eu.foto_url ? `style="background-image:url('${esc(eu.foto_url)}')"` : ""}>${eu.foto_url ? "" : UI.iniciais(eu.apelido)}</div>
      <button class="btn btn-claro btn-sm" id="foto">📸 Trocar foto</button>
    </div>
    <div class="cartao">
      <div class="campo"><label>Nome completo</label><div class="entrada-campo"><input value="${esc(eu.nome_completo)}" disabled></div>
        <p class="dica" data-fixa="1">🔒 Só a coordenação altera. Use "Corrigir nome ou telefone".</p></div>
      <div class="campo"><label>Telefone</label><div class="entrada-campo"><input value="${esc(UI.telefoneBonito(eu.telefone))}" disabled></div></div>
      <div class="campo" style="margin:0"><label for="ap">Como quer ser chamado(a)?</label><div class="entrada-campo"><input id="ap" value="${esc(eu.apelido)}" maxlength="30"></div>
        <p class="dica" data-fixa="1">Salva sozinho enquanto você digita.</p></div>
    </div>`, (p, { salvo }) => {
    let t;
    $("#ap", p).oninput = (e) => {
      clearTimeout(t);
      t = setTimeout(async () => {
        const v = e.target.value.trim();
        if (!v) return;
        try { await API.atualizarEu(eu.id, { apelido: v }); eu.apelido = v; salvo(); } catch (err) { UI.aviso(err.message, "erro"); }
      }, 700);
    };
    $("#foto", p).onclick = () => trocarFoto(() => {
      const fc = $("#fc", p); fc.style.backgroundImage = `url('${eu.foto_url}')`; fc.textContent = "";
      fc.classList.remove("tem"); void fc.offsetWidth; fc.classList.add("tem"); salvo();
    });
  });
}

/* ---------- Aniversário ---------- */
function editarAniversario(titulo, valor, salvar) {
  UI.folha(`<h3>🎂 ${esc(titulo)}</h3><p class="sub">Só o dia e o mês. No dia, a equipe vê um aviso para mandar os parabéns.</p>
    <div id="an">${UI.seletorAniversario(valor)}</div>
    <button class="btn btn-primario btn-bloco" id="ok" style="margin-top:14px">Salvar</button>
    ${valor ? `<button class="btn btn-fantasma btn-bloco btn-sm" id="tirar" style="margin-top:6px">Tirar aniversário</button>` : ""}`, {
    aoAbrir: (f, fechar) => {
      $("#ok", f).onclick = () => UI.carregando($("#ok", f), async () => {
        const v = UI.lerAniversario($("#an", f));
        if (v === null) return UI.aviso("Escolha o dia e o mês (ou deixe os dois em branco).", "erro");
        try { await salvar(v); fechar(); UI.aviso("Aniversário salvo! 🎂", "ok"); } catch (e) { UI.aviso(e.message, "erro"); }
      });
      const t = $("#tirar", f);
      if (t) t.onclick = async () => { try { await salvar(""); fechar(); } catch (e) { UI.aviso(e.message, "erro"); } };
    }
  });
}

/* ---------- Painel: onde e quando posso servir ---------- */
function painelDisponibilidade() {
  const eu = estado.eu;
  UI.painel("Onde e quando posso servir", `
    <div class="alerta"><span class="ico">💡</span><span><b>Posso</b> = consigo servir. <b>Prefiro</b> = é onde eu mais gosto. O que ficar em "Não posso", a escala evita. Salva sozinho.</span></div>
    <div id="disp"><div class="esqueleto" style="height:140px"></div></div>`, async (p, { salvo }) => {
    let minha = [], fora = new Set();
    try {
      const [d, f] = await Promise.all([API.minhaDisp(eu.id), API.minhasFestasFora(eu.id)]);
      minha = d || []; fora = new Set((f || []).map((x) => x.festividade_id));
    } catch (e) { UI.aviso(e.message, "erro"); }
    const nivel = (id) => minha.find((d) => d.horario_id === id)?.nivel || "nao";
    const seg = (id, v) => `<div class="seg" data-id="${id}">
      ${[["nao", "Não posso"], ["pode", "Posso"], ["prefere", "Prefiro"]].map(([k, t]) => `<button data-v="${k}" class="${v === k ? "on" : ""}">${t}</button>`).join("")}</div>`;
    const igs = estado.igrejas.filter((i) => i.ativa && (i.horarios || []).some((h) => h.ativo));
    const festas = estado.festas || [];
    const dm = (d) => `${+d.slice(8)}/${d.slice(5, 7)}`;

    $("#disp", p).innerHTML = (igs.length || festas.length) ? `
      ${igs.map((ig) => `<div class="cartao disp-igreja"><h3><span class="cor" style="background:${UI.corIgreja(ig)}"></span>${esc(ig.nome)}</h3>
        ${(ig.horarios || []).filter((h) => h.ativo).sort((a, b) => a.dia_semana - b.dia_semana || a.hora_inicio.localeCompare(b.hora_inicio))
          .map((h) => `<div class="disp-linha"><b>${UI.descreverHorario(h)}</b>${seg(h.id, nivel(h.id))}</div>`).join("")}
      </div>`).join("")}
      ${festas.length ? `<div class="cartao"><h3>🎉 Festividades</h3>
        <p class="dica" style="margin:-6px 0 4px">Não pode servir em alguma festa? Toque em "Não posso" e você fica fora da escala dela.</p>
        ${festas.map((f) => `<div class="festa-linha"><span class="txt"><b>${esc(f.titulo)}</b><small>${esc(f.igrejas?.nome || "")} · ${dm(f.data_inicio)} a ${dm(f.data_fim)}</small></span>
          <button class="btn-nao-posso ${fora.has(f.id) ? "on" : ""}" data-festa="${f.id}">${fora.has(f.id) ? "🚫 Não posso" : "Não posso"}</button></div>`).join("")}</div>` : ""}`
      : `<div class="cartao"><div class="vazio"><div class="ico">⛪</div><b>Nada para escolher ainda</b>Quando a coordenação cadastrar as igrejas e os horários, eles aparecem aqui.</div></div>`;

    $$(".seg", p).forEach((s) => $$("button", s).forEach((b) => (b.onclick = async () => {
      if (b.classList.contains("on")) return;
      const antes = $(".on", s);
      $$("button", s).forEach((x) => x.classList.toggle("on", x === b));
      try {
        await API.salvarDisp(eu.id, { horario_id: s.dataset.id }, b.dataset.v);
        minha = minha.filter((d) => d.horario_id !== s.dataset.id);
        if (b.dataset.v !== "nao") minha.push({ horario_id: s.dataset.id, nivel: b.dataset.v });
        salvo();
      } catch (e) { $$("button", s).forEach((x) => x.classList.toggle("on", x === antes)); UI.aviso(e.message, "erro"); }
    })));
    $$("[data-festa]", p).forEach((b) => (b.onclick = async () => {
      const marcar = !b.classList.contains("on");
      try {
        await API.festaNaoPosso(eu.id, b.dataset.festa, marcar);
        b.classList.toggle("on", marcar); b.textContent = marcar ? "🚫 Não posso" : "Não posso"; salvo();
      } catch (e) { UI.aviso(e.message, "erro"); }
    }));
  });
}

/* ---------------------------------------------------------------------
   Falar com a coordenação (se houver mais de um contato, a pessoa escolhe)
   --------------------------------------------------------------------- */
function pedirAoCoordenador(msg) {
  const contatos = (Array.isArray(estado.config?.contatos) ? estado.config.contatos : []).filter((k) => UI.soNumeros(k.telefone));
  const abrir = (k) => window.open(`https://wa.me/${UI.soNumeros(k.telefone)}?text=${encodeURIComponent(msg)}`, "_blank");
  if (!contatos.length) return UI.aviso("A coordenação ainda não cadastrou os contatos.", "erro");
  if (contatos.length === 1) return abrir(contatos[0]);
  UI.folha(`<h3>Falar com a coordenação 💬</h3><p class="sub">Escolha com quem você quer falar. A mensagem já vai pronta.</p>
    <div class="opcoes">${contatos.map((k, i) => `<button class="opcao" data-k="${i}"><span class="avatar sm">${UI.iniciais(k.nome)}</span>
      <span style="flex:1"><b>${esc(k.nome)}</b><small>${esc(UI.telefoneBonito(k.telefone))}</small></span><span style="color:var(--verde);font-weight:700">WhatsApp ›</span></button>`).join("")}</div>`, {
    aoAbrir: (f, fechar) => $$("[data-k]", f).forEach((b) => (b.onclick = () => { fechar(); abrir(contatos[+b.dataset.k]); }))
  });
}

/* ---------------------------------------------------------------------
   PWA: instalar e funcionar offline (casca do app)
   --------------------------------------------------------------------- */
if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

iniciar();


/* =====================================================================
   COMO USAR O APP (guia da equipe)
   ===================================================================== */
const GUIA_MEMBRO = [
  { ico: "🏠", titulo: "Início", texto: "É a primeira tela. Nela você vê:\n- *Sua próxima escala*, com o horário de chegada\n- Pedidos de troca que chegaram para você\n- Quem faz aniversário hoje\n- Os links da PASCOM (grupos, pasta) e o botão *Pedir uma arte*" },
  { ico: "🗓️", titulo: "Ver a escala", texto: "Toque em *Escala* na barra de baixo.\n- *Próximas*: todas as missas do mês, com quem serve e quem posta\n- *Meus dias*: só as missas em que você está\n- *Passaram*: as que já aconteceram\n\nNo seu cartão aparece o *horário de chegada*. Chegue nesse horário, não no horário da missa.\n\nPara guardar a escala do mês, toque em *📄 Baixar* e escolha imagem, PDF ou texto." },
  { ico: "📲", titulo: "Quem posta", texto: "Cada missa tem uma pessoa que posta no Instagram da paróquia (selo *📲 Insta*).\n\nSe você serviu e *não* é quem posta, mande suas fotos e vídeos para essa pessoa. O botão de WhatsApp aparece no seu cartão depois que a missa termina." },
  { ico: "📤", titulo: "Depois da missa: enviar o material", texto: "Quando a missa termina, aparecem no seu cartão:\n- O botão para falar com quem posta pelo WhatsApp\n- A pasta do dia, se a coordenação colocou uma\n- *📤 Enviei o material*: toque depois de mandar tudo\n\nA coordenação acompanha quem já enviou." },
  { ico: "🙋", titulo: "Não posso ir: como trocar", texto: "Na PASCOM ninguém falta: quem não pode ir troca com alguém.\n- No seu cartão, toque em *🙋 Não posso ir nesse dia*. O app abre uma mensagem pronta para pedir troca no grupo\n- Combinou com alguém? Toque em *Pedir troca* e escolha a pessoa\n- A pessoa recebe o pedido no Início dela. Se ela também tiver dia na escala, escolhe qual passa para você\n- A escala só muda quando ela aceita\n\nNa troca de *postagem*, só aparece quem tem o selo 📲 Insta." },
  { ico: "🔁", titulo: "Recebi um pedido de troca", texto: "O pedido aparece no Início. Toque nele: se você tiver dias na escala, escolha qual passa em troca e toque em *Aceitar*. Se não tiver, é só aceitar e assumir o dia da pessoa. Se não puder, toque em *Recusar*." },
  { ico: "🎨", titulo: "Pedir uma arte", texto: "No Início ou no Perfil, toque em *Pedir uma arte*. Preencha o assunto, o dia e os detalhes e escolha quem vai fazer. O WhatsApp abre com a mensagem pronta." },
  { ico: "👤", titulo: "Seu perfil", texto: "No *Perfil* você pode:\n- Trocar a foto e o apelido\n- Marcar o que gosta de fazer (fotos, vídeos, artes...)\n- Colocar seu aniversário\n- Dizer *onde e quando pode servir*: isso ajuda a montar a escala\n- Ficar *inativo* por um tempo (você não entra nas próximas escalas)\n\nNome completo e telefone só a coordenação muda. Use *Corrigir nome ou telefone*." },
  { ico: "📱", titulo: "Instalar no celular", texto: "Assim o app abre direto da tela inicial, como um aplicativo.\n\n*Android (Chrome):* toque nos três pontinhos ⋮ e depois em *Adicionar à tela inicial* (ou *Instalar app*).\n\n*iPhone (Safari):* toque no botão de compartilhar e depois em *Adicionar à Tela de Início*." },
  { ico: "🔑", titulo: "Esqueci minha senha", texto: "Fale com a coordenação. Ela cria uma senha nova para você, e aí é só entrar com seu telefone e a senha nova." }
];
function guiaMembro() {
  UI.painel("Como usar o app", `<div class="guia-topo"><div class="ico">📘</div><h3>Guia da PASCOM</h3><p>Toque em um assunto para abrir.</p></div>${UI.guiaHTML(GUIA_MEMBRO)}`);
}
