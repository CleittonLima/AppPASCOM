/* =====================================================================
   PASCOM · Coordenação — PEDIDOS DE ENTRADA
   Quem cria a conta pelo app fica aguardando aqui.
   Aceitar → usa o app · Excluir → a conta some do banco · Bloquear → não entra mais
   ===================================================================== */

const pedidosAguardando = () => (E.pedidos || []).filter((m) => m.status === "pendente");
const pedidosBloqueados = () => (E.pedidos || []).filter((m) => m.status === "bloqueado");

// Bolinha no ☰ e número no menu
function atualizarContadorPedidos() {
  const n = pedidosAguardando().length;
  const item = $('.lateral [data-s="pedidos"]');
  if (item) { item.querySelector(".contador")?.remove(); if (n) item.insertAdjacentHTML("beforeend", `<span class="contador">${n}</span>`); }
  const ham = $("#abrir-menu");
  if (ham) { ham.querySelector(".bolinha")?.remove(); if (n) ham.insertAdjacentHTML("beforeend", `<span class="bolinha"></span>`); }
}

function haQuanto(iso) {
  if (!iso) return "";
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  if (min < 2) return "agora há pouco";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} hora${h > 1 ? "s" : ""}`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

function secPedidos(el) {
  const ag = pedidosAguardando().sort((a, b) => String(a.pedido_em || a.criado_em).localeCompare(String(b.pedido_em || b.criado_em)));
  const bl = pedidosBloqueados().sort((a, b) => a.apelido.localeCompare(b.apelido));
  const tel = (m) => UI.telefoneBonito(m.telefone);
  const cartao = (m, bloqueado) => `<div class="pedido-card ${bloqueado ? "bloqueado" : ""}">
      <div class="pedido-topo">${avatar(m, "")}
        <div class="txt"><b>${esc(m.nome_completo)}</b>
          <small>${m.apelido && m.apelido !== m.nome_completo ? `“${esc(m.apelido)}” · ` : ""}${bloqueado ? "🔒 Bloqueado" : `Pediu ${haQuanto(m.pedido_em || m.criado_em)}`}</small></div></div>
      <a class="pedido-tel" href="https://wa.me/${esc(m.telefone)}" target="_blank" rel="noopener">💬 ${esc(tel(m))}</a>
      ${!bloqueado && ((m.gostos || []).length || m.aniversario) ? `<div class="chips">${(m.gostos || []).map((g) => `<span class="chip">${esc(g)}</span>`).join("")}${m.aniversario ? `<span class="chip">🎂 ${m.aniversario.slice(3)}/${m.aniversario.slice(0, 2)}</span>` : ""}</div>` : ""}
      <div class="pedido-acoes">${bloqueado
        ? `<button class="btn btn-claro btn-sm" data-desbloq="${m.id}">Desbloquear</button><button class="btn btn-perigo-claro btn-sm" data-excluir="${m.id}">Excluir</button>`
        : `<button class="btn btn-primario btn-sm" data-aceitar="${m.id}">✓ Aceitar</button><button class="btn btn-perigo-claro btn-sm" data-excluir="${m.id}">Excluir</button><button class="btn btn-fantasma btn-sm" data-bloq="${m.id}">🔒 Bloquear</button>`}</div>
    </div>`;

  el.innerHTML = `<div class="entra-lista">
    ${alerta("🆕", "Quem cria a conta espera aqui até você aceitar. O texto da tela de espera muda em <b>Configurações</b>.", `<button class="btn btn-claro btn-sm" data-ver-tela>Ver tela</button>`)}
    <div class="cartao"><h3>⏳ Aguardando aprovação <span class="chip ${ag.length ? "ac" : ""}" style="margin-left:auto">${ag.length}</span></h3>
      ${ag.length ? `<div class="pedidos-lista">${ag.map((m) => cartao(m, false)).join("")}</div>`
        : `<div class="vazio"><div class="ico">✅</div><b>Nenhum pedido agora</b>Quando alguém criar a conta, aparece aqui.</div>`}
    </div>
    ${bl.length ? `<div class="cartao"><h3>🔒 Bloqueados <span class="chip" style="margin-left:auto">${bl.length}</span></h3>
      <p class="dica" style="margin:-6px 0 12px">Não conseguem entrar no app nem criar outra conta com o mesmo número.</p>
      <div class="pedidos-lista">${bl.map((m) => cartao(m, true)).join("")}</div></div>` : ""}
  </div>`;

  const achar = (id) => (E.pedidos || []).find((m) => m.id === id);
  const mudar = async (m, status, msg, acao) => {
    try {
      await q(sb.from("membros").update({ status }).eq("id", m.id));
      registrar(acao, m.nome_completo); UI.aviso(msg, "ok");
      await carregar(); atualizarContadorPedidos(); secPedidos(el);
    } catch (e) { UI.aviso(e.message, "erro"); }
  };
  $$("[data-aceitar]", el).forEach((b) => (b.onclick = () => UI.carregando(b, async () => {
    const m = achar(b.dataset.aceitar);
    await mudar(m, "aprovado", `${m.apelido} agora faz parte da PASCOM! 🎉`, "Entrada aceita");
  })));
  $$("[data-bloq]", el).forEach((b) => (b.onclick = async () => {
    const m = achar(b.dataset.bloq);
    if (!(await UI.confirmar(`Bloquear ${m.apelido}?`, "A pessoa não consegue mais entrar no app nem criar outra conta com esse número. Dá para desbloquear depois.", "Bloquear", "btn-perigo"))) return;
    await mudar(m, "bloqueado", `${m.apelido} foi bloqueado(a).`, "Acesso bloqueado");
  }));
  $$("[data-desbloq]", el).forEach((b) => (b.onclick = async () => {
    const m = achar(b.dataset.desbloq);
    if (!(await UI.confirmar(`Desbloquear ${m.apelido}?`, "Volta para a lista de aguardando aprovação. Aí você decide se aceita ou exclui.", "Desbloquear"))) return;
    await mudar(m, "pendente", `${m.apelido} voltou para aguardando.`, "Acesso desbloqueado");
  }));
  $$("[data-excluir]", el).forEach((b) => (b.onclick = async () => {
    const m = achar(b.dataset.excluir);
    if (!(await UI.confirmar(`Excluir a conta de ${m.apelido}?`, "A conta é apagada do banco e não dá para desfazer. Com o mesmo número, a pessoa consegue criar uma conta nova (que volta para cá).", "Excluir", "btn-perigo"))) return;
    try {
      await q(sb.from("membros").delete().eq("id", m.id));
      registrar("Pedido de entrada excluído", m.nome_completo); UI.aviso("Conta excluída.", "ok");
      await carregar(); atualizarContadorPedidos(); secPedidos(el);
    } catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $("[data-ver-tela]", el).onclick = () => previaTelaEspera();
}

// Prévia de como a pessoa vê a tela de espera (usa o texto salvo ou o que está sendo editado)
function previaTelaEspera(config = E.config) {
  const c = config || {};
  const html = (bloq) => UI.esperaHTML({ config: c, nome: "Maria", logo: c.logo_url || LOGO_PADRAO, brasao: c.paroquia_logo_url || BRASAO, bloqueado: bloq, previa: true });
  UI.folha(`<h3>👀 Como a pessoa vê</h3>
    <div class="seg cheio pv-seg" id="pv-seg" style="margin-bottom:12px"><button class="on" data-v="espera">Aguardando</button><button data-v="bloq">Bloqueado</button></div>
    <div id="pv">${html(false)}</div>`, {
    aoAbrir: (f) => $$("#pv-seg button", f).forEach((b) => (b.onclick = () => {
      $$("#pv-seg button", f).forEach((x) => x.classList.toggle("on", x === b));
      $("#pv", f).innerHTML = html(b.dataset.v === "bloq");
    }))
  });
}
