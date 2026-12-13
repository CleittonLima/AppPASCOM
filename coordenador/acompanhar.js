/* =====================================================================
   COORDENADOR — ASSIDUIDADE E ANIVERSARIANTES
   (usa E, q, sb, registrar, avatar, membro... de coord.js
    e carregarEtapa5, nomeM, dataBonita de escala.js)
   ===================================================================== */

/* ---------- Números de cada pessoa ---------- */
let AS = { aba: "todos", periodo: "3m", ordem: "menos" };

// Já terminou? (o dia passou, ou é hoje e a missa já acabou)
function servicoPassou(s) {
  const hoje = hojeISO();
  if (s.data < hoje) return true;
  if (s.data > hoje || !s.hora_inicio) return false;
  const fim = new Date(`${s.data}T${(s.hora_fim || s.hora_inicio).slice(0, 5)}:00`);
  if (!s.hora_fim) fim.setMinutes(fim.getMinutes() + (E.config?.duracao_padrao_min || 90));
  return fim < new Date();
}

function estatisticas() {
  const desde = new Date(); desde.setMonth(desde.getMonth() - 3);
  const limite = AS.periodo === "3m" ? UI.isoData(desde) : "0000";
  return E.membros.map((m) => {
    const meus = (E.servicos || []).filter((s) => s.membro_id === m.id && s.data >= limite);
    const passados = meus.filter(servicoPassou);
    const serviu = passados.filter((s) => (s.funcao || "serve") === "serve");
    const r = {
      m, lista: meus.sort((a, b) => b.data.localeCompare(a.data)),
      serve: serviu.filter((s) => s.presenca !== false).length,
      posta: passados.filter((s) => s.funcao === "posta").length,
      enviou: serviu.filter((s) => s.material_enviado).length,
      semEnvio: serviu.filter((s) => !s.material_enviado && s.presenca !== false).length,
      faltas: serviu.filter((s) => s.presenca === false).length,
      proximos: meus.filter((s) => !servicoPassou(s)).length
    };
    r.ultima = serviu[0]?.data || null;
    return r;
  });
}

async function secAssiduidade(el) {
  el.innerHTML = `<div class="esqueleto" style="height:200px"></div>`;
  await carregarEtapa5();
  const est = estatisticas();
  const ativos = est.filter((x) => x.m.ativo);
  const ABAS = [["todos", "Todos", () => true], ["semenvio", "⏳ Sem envio", (x) => x.semEnvio > 0], ["faltas", "✕ Faltas", (x) => x.faltas > 0]];
  const f = ABAS.find((a) => a[0] === AS.aba)[2];
  const ord = { menos: (a, b) => a.serve - b.serve || a.m.apelido.localeCompare(b.m.apelido), mais: (a, b) => b.serve - a.serve || a.m.apelido.localeCompare(b.m.apelido), nome: (a, b) => a.m.apelido.localeCompare(b.m.apelido) }[AS.ordem];
  const lista = (AS.aba === "todos" ? ativos : est).filter(f).sort(ord);
  const totServe = ativos.reduce((s, x) => s + x.serve + x.semEnvio, 0), totEnvio = ativos.reduce((s, x) => s + x.enviou, 0);

  el.innerHTML = `<div class="entra-lista">
    <div class="numeros">
      <div class="numero destaque"><span class="i">👥</span><b>${ativos.reduce((s, x) => s + x.serve, 0)}</b><small>Vezes que serviram</small></div>
      <div class="numero"><span class="i">📲</span><b>${ativos.reduce((s, x) => s + x.posta, 0)}</b><small>Postagens</small></div>
      <div class="numero"><span class="i">📤</span><b>${totServe ? Math.round((100 * totEnvio) / totServe) : 0}%</b><small>Material enviado</small></div>
      <div class="numero"><span class="i">⏳</span><b>${est.reduce((s, x) => s + x.semEnvio, 0)}</b><small>Ainda sem envio</small></div>
    </div>
    <div class="filtros">${ABAS.map(([k, t, fn]) => `<button class="tag ${AS.aba === k ? "on" : ""}" data-aba="${k}">${t}<small>${(k === "todos" ? ativos : est).filter(fn).length}</small></button>`).join("")}</div>
    <div class="ferramentas">
      <div class="entrada-campo"><select id="periodo" class="sel"><option value="3m" ${AS.periodo === "3m" ? "selected" : ""}>Últimos 3 meses</option><option value="tudo" ${AS.periodo === "tudo" ? "selected" : ""}>Tudo guardado</option></select></div>
      <div class="entrada-campo"><select id="ordem" class="sel"><option value="menos" ${AS.ordem === "menos" ? "selected" : ""}>Menos serviram</option><option value="mais" ${AS.ordem === "mais" ? "selected" : ""}>Mais serviram</option><option value="nome" ${AS.ordem === "nome" ? "selected" : ""}>Nome</option></select></div>
    </div>
    <div class="lista-membros">${lista.map((x) => `<button class="membro-card ${x.m.ativo ? "" : "inativo"}" data-id="${x.m.id}">${avatar(x.m)}
        <span class="txt"><b>${esc(x.m.apelido)}${x.m.insta ? " 📲" : ""}</b>
          <small>${x.ultima ? `Serviu por último ${dataBonita(x.ultima)}` : "Não serviu no período"}${x.proximos ? ` · ${x.proximos} pela frente` : ""}</small>
          <span class="chips"><span class="chip escuro">👥 ${x.serve}</span>${x.posta ? `<span class="chip">📲 ${x.posta}</span>` : ""}
            ${x.enviou ? `<span class="chip verde">📤 ${x.enviou}</span>` : ""}${x.semEnvio ? `<span class="chip">⏳ ${x.semEnvio} sem envio</span>` : ""}${x.faltas ? `<span class="chip">✕ ${x.faltas} falta(s)</span>` : ""}</span></span>
        <span class="seta">${ICONES.seta}</span></button>`).join("")
      || `<div class="cartao"><div class="vazio"><div class="ico">✅</div><b>Ninguém aqui</b>${AS.aba === "semenvio" ? "Todo mundo marcou o envio do material." : AS.aba === "faltas" ? "Nenhuma falta no período." : "Ninguém ativo ainda."}</div></div>`}</div>
    <p class="dica" style="margin:12px 4px">👥 serviu · 📲 postou · 📤 marcou que enviou o material · ⏳ serviu e ainda não marcou o envio · ✕ faltou (imprevisto marcado pela coordenação)</p>
  </div>`;
  $$("[data-aba]", el).forEach((b) => (b.onclick = () => { AS.aba = b.dataset.aba; secAssiduidade(el); }));
  $("#periodo", el).onchange = (e) => { AS.periodo = e.target.value; secAssiduidade(el); };
  $("#ordem", el).onchange = (e) => { AS.ordem = e.target.value; secAssiduidade(el); };
  $$(".membro-card", el).forEach((b) => (b.onclick = () => painelAssiduidade(b.dataset.id, () => secAssiduidade(el))));
}

function painelAssiduidade(id, aoMudar) {
  const m = membro(id);
  UI.painel(m.apelido, `<div id="pa"></div>`, (p, { salvo }) => {
    const desenhar = () => {
      const x = estatisticas().find((s) => s.m.id === id);
      $("#pa", p).innerHTML = `<div class="entra-lista">
        <section class="perfil-capa"><div class="perfil-linha">${avatar(m, "")}
          <div style="min-width:0"><h1>${esc(m.apelido)}</h1><p class="ola">${esc(m.nome_completo)}</p>
          <div class="chips"><span class="chip escuro">👥 ${x.serve} serviu</span><span class="chip escuro">📲 ${x.posta} postou</span><span class="chip escuro">📤 ${x.enviou} enviou</span></div></div></div></section>
        <div class="cartao"><a class="item" href="https://wa.me/${esc(m.telefone)}" target="_blank" rel="noopener"><span class="ico">💬</span><span class="txt"><b>Conversar no WhatsApp</b><small>${esc(UI.telefoneBonito(m.telefone))}</small></span><span class="seta">${ICONES.seta}</span></a></div>
        <div class="cartao"><h3>🗓️ Dias (${AS.periodo === "3m" ? "últimos 3 meses" : "tudo"})</h3>
          ${x.lista.map((s) => {
            const passou = servicoPassou(s), serve = (s.funcao || "serve") === "serve";
            const status = !passou ? `<span class="chip">pela frente</span>` : !serve ? `<span class="chip">📲 postou</span>`
              : s.presenca === false ? `<span class="chip">✕ faltou</span>` : s.material_enviado ? `<span class="chip verde">📤 enviou</span>` : `<span class="chip">⏳ sem envio</span>`;
            return `<div class="hor-item"><div class="txt"><b>${dataBonita(s.data)} · ${esc(s.titulo || "")}</b><small>${serve ? "👥 Serviu" : "📲 Postou"}</small></div>
              ${status}${passou && serve && s.alocacao_id && s.presenca !== false ? `<button class="icone-btn" data-env="${s.alocacao_id}" title="${s.material_enviado ? "Desmarcar envio" : "Marcar que enviou"}">${s.material_enviado ? "↩️" : "📤"}</button>` : ""}</div>`;
          }).join("") || `<p style="margin:0;color:var(--texto-2)">Nada neste período.</p>`}
        </div></div>`;
      $$("[data-env]", p).forEach((b) => (b.onclick = async () => {
        const s = E.servicos.find((v) => v.alocacao_id === b.dataset.env);
        try {
          await q(sb.from("alocacoes").update({ material_enviado: !s.material_enviado, material_enviado_em: !s.material_enviado ? new Date().toISOString() : null }).eq("id", s.alocacao_id));
          registrar(s.material_enviado ? "Envio desmarcado" : "Envio marcado pela coordenação", `${m.apelido} · ${dataBonita(s.data)}`);
          s.material_enviado = !s.material_enviado; salvo(); desenhar(); aoMudar && aoMudar();
        } catch (e) { UI.aviso(e.message, "erro"); }
      }));
    };
    desenhar();
  });
}

/* =====================================================================
   ANIVERSARIANTES
   ===================================================================== */
const FRASE_ANIV_PADRAO = "Feliz aniversário, {nome}! 🎉 Que Nossa Senhora do Rosário interceda por você e que Deus abençoe sua vida com muita paz e alegria. Obrigado por evangelizar com a gente na PASCOM! 📸";
let MES_ANIV = null;
function secAniversarios(el) {
  const hoje = UI.hojeMMDD();
  const atual = hoje.slice(0, 2), prox = String(+atual % 12 + 1).padStart(2, "0");
  if (!MES_ANIV) MES_ANIV = atual;
  const lst = E.membros.filter((m) => m.ativo && m.aniversario && m.aniversario.slice(0, 2) === MES_ANIV)
    .sort((a, b) => a.aniversario.localeCompare(b.aniversario) || a.apelido.localeCompare(b.apelido));
  const nomeMes = (mm) => cap(MESES_NOME[+mm - 1]);
  el.innerHTML = `<div class="filtros">
      <button class="tag ${MES_ANIV === atual ? "on" : ""}" data-m="${atual}">${nomeMes(atual)} (este mês)</button>
      <button class="tag ${MES_ANIV === prox ? "on" : ""}" data-m="${prox}">${nomeMes(prox)}</button></div>
    <div class="alerta"><span class="ico">💡</span><span>A equipe coloca o aniversário (só dia e mês) no perfil. Toque em <b>Enviar</b> para gerar a imagem de parabéns.</span></div>
    <div class="cartao">${lst.length ? lst.map((m) => `<div class="pessoa">${avatar(m)}
        <div class="txt"><b>${esc(m.apelido)}${m.aniversario === hoje ? " 🎉" : ""}</b><small>${esc(UI.aniversarioBonito(m.aniversario))}${m.aniversario === hoje ? " · <b>hoje!</b>" : ""}</small></div>
        <button class="btn ${m.aniversario === hoje ? "btn-primario" : "btn-claro"} btn-sm" data-p="${m.id}">📤 Enviar</button></div>`).join("")
      : `<div class="vazio"><div class="ico">🎂</div><b>Nenhum aniversariante em ${nomeMes(MES_ANIV).toLowerCase()}</b>Quando a equipe colocar as datas, elas aparecem aqui.</div>`}</div>`;
  $$("[data-m]", el).forEach((b) => (b.onclick = () => { MES_ANIV = b.dataset.m; secAniversarios(el); }));
  $$("[data-p]", el).forEach((b) => (b.onclick = () => enviarParabens(membro(b.dataset.p))));
}

function enviarParabens(m) {
  const modelo = E.config?.frase_aniversario || FRASE_ANIV_PADRAO;
  UI.folha(`<h3>🎂 Parabéns para ${esc(m.apelido)}</h3><p class="sub">A imagem vai junto com a mensagem abaixo, como legenda. Mude a mensagem se quiser.</p>
    <div class="previa-aniv" id="prev"><div class="esqueleto" style="width:100%;aspect-ratio:1"></div></div>
    <div class="campo" style="margin-top:12px"><label>Mensagem</label><div class="entrada-campo"><textarea id="fr" rows="4">${esc(modelo.replace(/\{nome\}/g, m.apelido))}</textarea></div></div>
    <div class="acoes" style="flex-wrap:wrap"><button class="btn btn-claro btn-sm" id="copiar">📋 Copiar</button><button class="btn btn-fantasma btn-sm" id="padrao">Salvar como padrão</button></div>
    <button class="btn btn-verde btn-bloco" id="env" style="margin-top:10px">💬 Enviar no grupo</button>`, {
    aoAbrir: (f, fechar) => {
      let blob = null;
      const gerarImg = async () => {
        try {
          blob = await PDFEscala.cartaoAniversario({ nome: m.apelido, foto: m.foto_url, config: E.config });
          $("#prev", f).innerHTML = `<img src="${URL.createObjectURL(blob)}" alt="Cartão de aniversário">`;
        } catch (e) { $("#prev", f).innerHTML = `<p class="dica">Não deu para gerar a imagem: ${esc(e.message)}</p>`; }
      };
      gerarImg();
      $("#copiar", f).onclick = async () => {
        try { await navigator.clipboard.writeText($("#fr", f).value.trim()); UI.aviso("Mensagem copiada!", "ok"); }
        catch (e) { $("#fr", f).select(); UI.aviso("Segure no texto para copiar.", "erro"); }
      };
      $("#padrao", f).onclick = () => UI.carregando($("#padrao", f), async () => {
        const t = $("#fr", f).value.trim().split(m.apelido).join("{nome}");
        if (!t.includes("{nome}")) return UI.aviso("A mensagem precisa ter o nome da pessoa para virar padrão.", "erro");
        try { await q(sb.from("config").update({ frase_aniversario: t }).eq("id", 1)); E.config.frase_aniversario = t; registrar("Mensagem de aniversário alterada"); UI.aviso("Mensagem salva como padrão!", "ok"); }
        catch (e) { UI.aviso(e.message, "erro"); }
      });
      $("#env", f).onclick = () => UI.carregando($("#env", f), async () => {
        if (!blob) await gerarImg();
        if (!blob) return;
        const texto = $("#fr", f).value.trim();
        const arquivo = new File([blob], `Parabens ${m.apelido}.png`, { type: "image/png" });
        // A mensagem vai junto da imagem (no WhatsApp do celular ela vira a legenda da foto).
        // Também fica copiada: se algum app não colocar o texto junto, é só colar.
        try { await navigator.clipboard.writeText(texto); } catch (e) { }
        if (navigator.canShare && navigator.canShare({ files: [arquivo], text: texto })) {
          try { await navigator.share({ files: [arquivo], text: texto }); registrar("Parabéns enviado", m.apelido); fechar(); UI.aviso("A mensagem também ficou copiada, caso precise colar.", "ok"); return; }
          catch (e) { if (e.name === "AbortError") return; }
        }
        await PDFEscala.entregar(blob, `Parabens ${m.apelido}.png`, false);   // computador: baixa a imagem e abre o WhatsApp com a mensagem
        window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank");
        UI.aviso("Imagem baixada. Anexe na conversa do grupo.", "ok");
        registrar("Parabéns enviado", m.apelido);
      });
    }
  });
}
