/* =====================================================================
   COORDENADOR — ESCALA DO MÊS, EVENTOS E FESTIVIDADES
   (usa E, q, sb, registrar, avatar, membro... de coord.js)
   ===================================================================== */
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const MESES_NOME = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const ESC = { ano: null, mes: null, escala: null, cels: [], alocs: [] };   // escala aberta no editor

/* ---------- Dados da escala ---------- */
async function carregarEtapa5() {
  try {
    const [festas, ajustes, festaInd, escalas, servicos] = await Promise.all([
      q(sb.from("festividades").select("*").order("data_inicio")),
      q(sb.from("festividade_ajustes").select("*").order("data").order("hora_inicio")),
      q(sb.from("festividade_indisponivel").select("*")),
      q(sb.from("escalas").select("*").order("ano").order("mes")),
      q(sb.from("servicos_membros").select("*"))
    ]);
    Object.assign(E, { festas: festas || [], ajustes: ajustes || [], festaInd: festaInd || [], escalas: escalas || [], servicos: servicos || [] });
    return true;
  } catch (e) {
    UI.aviso(e.message, "erro");
    Object.assign(E, { festas: [], ajustes: [], festaInd: [], escalas: [], servicos: [] });
    return false;
  }
}

/* ---------- Ajudantes ---------- */
const nomeM = (id) => membro(id)?.apelido || "(removido)";
const avatarM = (id) => { const m = membro(id); return m ? avatar(m) : `<div class="avatar sm">?</div>`; };
const dataBonita = (iso) => { const d = new Date(iso + "T12:00"); return `${UI.DIAS_CURTOS[d.getDay()]}, ${d.getDate()}/${String(d.getMonth() + 1).padStart(2, "0")}`; };
const doisDiasAtras = () => { const d = new Date(); d.setDate(d.getDate() - 2); return UI.isoData(d); };
const tipoCel = (c) => (c.festividade_id ? "festa" : c.evento_id ? "evento" : "missa");
function terminou(c) {
  const fim = new Date(c.data + "T" + (c.hora_fim || c.hora_inicio).slice(0, 5) + ":00");
  if (!c.hora_fim) fim.setMinutes(fim.getMinutes() + (E.config?.duracao_padrao_min || 90));
  return fim < new Date();
}
function chaveCelebracao(c) {
  if (c.horario_id) return `h|${c.horario_id}|${c.data}`;
  if (c.festividade_id) return `f|${c.festividade_id}|${c.data}|${String(c.hora_inicio).slice(0, 5)}`;
  return `x|${c.id}`;
}
// Minutos de antecedência: o do dia > o da igreja > o padrão
function minutosChegada(c) {
  const ig = E.igrejas.find((i) => i.id === c.igreja_id);
  return c.chegada_min ?? ig?.chegada_min ?? E.config?.chegada_min ?? 30;
}
function horaChegada(c) {
  const [h, m] = c.hora_inicio.slice(0, 5).split(":").map(Number);
  const t = h * 60 + m - minutosChegada(c);
  const hh = Math.floor(((t % 1440) + 1440) % 1440 / 60), mm = ((t % 60) + 60) % 60;
  return UI.hora(`${hh}:${String(mm).padStart(2, "0")}`);
}
const servemEm = (c, alocs) => alocs.filter((a) => a.celebracao_id === c.id && a.funcao === "serve");
const postaEm = (c, alocs) => alocs.find((a) => a.celebracao_id === c.id && a.funcao === "posta");

/* =====================================================================
   CARTÃO DE UMA CELEBRAÇÃO (escala e eventos)
   ===================================================================== */
function cartaoCelebracao(c, alocs, { editavel = true, mostrarTrava = true } = {}) {
  const tipo = tipoCel(c);
  const passou = terminou(c);
  const servem = servemEm(c, alocs);
  const posta = postaEm(c, alocs);
  const ig = E.igrejas.find((i) => i.id === c.igreja_id);
  const trava = (a) => mostrarTrava && editavel && !passou ? `<button class="trava ${a.travado ? "on" : ""}" data-travar="${a.id}" title="Travar" aria-label="Travar">${a.travado ? "🔒" : "🔓"}</button>` : "";

  const linhasServe = servem.map((a) => {
    const tambemPosta = posta && posta.membro_id === a.membro_id;
    return `<div class="vaga">${avatarM(a.membro_id)}
      <button class="vaga-nome" data-trocar="${a.id}" ${editavel ? "" : "disabled"}><b>${esc(nomeM(a.membro_id))}${tambemPosta ? " 📲" : ""}</b>
        ${a.nao_pode ? `<small class="alerta-txt">não pode ir</small>` : tambemPosta ? `<small>também posta</small>` : ""}</button>
      ${passou ? `<span class="chip ${a.material_enviado ? "verde" : ""}" title="Material">${a.material_enviado ? "📤 Enviou" : a.presenca === false ? "Faltou" : "⏳ Sem envio"}</span>
        <button class="trava ${a.presenca === false ? "on" : ""}" data-faltou="${a.id}" title="Marcar falta (imprevisto)" aria-label="Marcar falta">✕</button>` : ""}
      ${trava(a)}</div>`;
  }).join("");
  const vazias = Array.from({ length: Math.max(0, c.vagas - servem.length) }, () =>
    `<button class="vaga vazia" data-add="${c.id}" data-funcao="serve" ${editavel ? "" : "disabled"}>+ Escolher quem serve</button>`).join("");

  let blocoPosta = "";
  if (c.com_postagem) {
    const serveTambem = posta && servem.some((a) => a.membro_id === posta.membro_id);
    blocoPosta = `<div class="grupo-vaga"><small>📲 Quem posta</small>${posta
      ? `<div class="vaga posta">${avatarM(posta.membro_id)}
          <button class="vaga-nome" data-trocar="${posta.id}" ${editavel ? "" : "disabled"}><b>${esc(nomeM(posta.membro_id))}</b>
            <small>${posta.nao_pode ? `<span class="alerta-txt">não pode</span>` : serveTambem ? "está servindo nesta missa" : "recebe o material e posta"}</small></button>
          ${trava(posta)}</div>`
      : `<button class="vaga vazia posta" data-add="${c.id}" data-funcao="posta" ${editavel ? "" : "disabled"}>+ Escolher quem posta</button>`}</div>`;
  }

  return `<div class="cel-card ${tipo} ${passou ? "passado" : ""}" data-cel="${c.id}" style="${UI.estiloIgreja(ig)}">
    <div class="cel-cab">
      <div class="cel-data ${c.data === UI.isoData(new Date()) ? "hoje" : ""}"><b>${+c.data.slice(8)}</b><small>${UI.MESES_CURTOS[+c.data.slice(5, 7) - 1]}</small></div>
      <div class="cel-info"><b>${esc(c.titulo)}</b><small>${dataBonita(c.data)} · ${UI.hora(c.hora_inicio)}${c.local ? " · " + esc(c.local) : ""}</small></div>
      ${tipo === "festa" ? `<span class="selo">🎉 Festa</span>` : tipo === "evento" ? `<span class="selo">⭐ Evento</span>` : ""}
    </div>
    <div class="cel-chegada">🕐 Chegar ${horaChegada(c)}${c.pasta_url ? ` · <a href="${esc(c.pasta_url)}" target="_blank" rel="noopener">📁 Pasta</a>` : ""}${c.com_postagem ? "" : " · sem postagem"}</div>
    <div class="grupo-vaga"><small>👥 Servem · ${servem.length}/${c.vagas}</small>${linhasServe}${vazias}</div>
    ${blocoPosta}
    ${editavel ? `<div class="cel-rodape"><button class="btn btn-claro btn-sm" data-ajustar="${c.id}">⚙️ Ajustar este dia</button>
      ${!passou && c.data === UI.isoData(new Date()) && servem.length && (c.escala_id == null || ESC.escala?.status === "publicada")
        ? `<button class="btn ${c.presenca_liberada ? "btn-fantasma" : "btn-claro"} btn-sm" data-liberar="${c.id}">${c.presenca_liberada ? "✅ Liberado · desfazer" : "🔓 Liberar envio do material"}</button>` : ""}</div>` : ""}
  </div>`;
}

// Liga os botões de um conjunto de cartões
function ligarCartoes(el, aoMudar) {
  const achar = (id) => ESC.alocs.find((a) => a.id === id);
  const cel = (id) => ESC.cels.find((x) => x.id === id);
  $$("[data-travar]", el).forEach((b) => (b.onclick = async () => {
    const a = achar(b.dataset.travar);
    try { await q(sb.from("alocacoes").update({ travado: !a.travado }).eq("id", a.id)); a.travado = !a.travado; b.classList.toggle("on", a.travado); b.textContent = a.travado ? "🔒" : "🔓"; }
    catch (e) { UI.aviso(e.message, "erro"); }
  }));
  // Falta só em caso de imprevisto (na PASCOM quem não pode troca com alguém)
  $$("[data-faltou]", el).forEach((b) => (b.onclick = async () => {
    const a = achar(b.dataset.faltou);
    const faltou = a.presenca !== false;
    if (faltou && !(await UI.confirmar(`Marcar falta de ${nomeM(a.membro_id)}?`, "Use só quando a pessoa não foi por um imprevisto de última hora.", "Marcar falta", "btn-perigo"))) return;
    try {
      await q(sb.from("alocacoes").update({ presenca: faltou ? false : null, material_enviado: faltou ? false : a.material_enviado, presenca_marcada_em: new Date().toISOString() }).eq("id", a.id));
      registrar(faltou ? "Falta marcada" : "Falta desmarcada", nomeM(a.membro_id));
      aoMudar();
    } catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $$("[data-liberar]", el).forEach((b) => (b.onclick = async () => {
    const c = cel(b.dataset.liberar);
    try {
      await q(sb.from("celebracoes").update({ presenca_liberada: !c.presenca_liberada }).eq("id", c.id));
      registrar(c.presenca_liberada ? "Liberação desfeita" : "Envio do material liberado", `${c.titulo} · ${dataBonita(c.data)}`);
      if (!c.presenca_liberada) UI.aviso("Pronto! Quem serviu já pode marcar o envio do material.", "ok");
      aoMudar();
    } catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $$("[data-trocar]", el).forEach((b) => (b.onclick = () => { const a = achar(b.dataset.trocar); escolherPessoa(cel(a.celebracao_id), a.funcao, a, aoMudar); }));
  $$("[data-add]", el).forEach((b) => (b.onclick = () => escolherPessoa(cel(b.dataset.add), b.dataset.funcao, null, aoMudar)));
  $$("[data-ajustar]", el).forEach((b) => (b.onclick = () => ajustarCelebracao(cel(b.dataset.ajustar), aoMudar)));
}

// Quantas vezes a pessoa serve/posta no mês (o que está aberto + o que está em outros lugares)
function vezesNoMes(id, funcao, ym) {
  const abertos = new Set(ESC.cels.map((x) => x.id));
  const aqui = ESC.alocs.filter((a) => a.membro_id === id && a.funcao === funcao && ESC.cels.find((x) => x.id === a.celebracao_id)?.data.slice(0, 7) === ym).length;
  const fora = (E.servicos || []).filter((s) => s.membro_id === id && (s.funcao || "serve") === funcao && s.data.slice(0, 7) === ym && !abertos.has(s.celebracao_id)).length;
  return aqui + fora;
}

// Escolher quem serve ou quem posta (troca, adiciona ou tira)
function escolherPessoa(c, funcao, atual, aoMudar) {
  const ehPosta = funcao === "posta";
  const ym = c.data.slice(0, 7);
  const servindoAqui = new Set(servemEm(c, ESC.alocs).map((a) => a.membro_id));
  const servindoNoDia = (id) => ESC.alocs.some((a) => a.membro_id === id && a.funcao === "serve" && (!atual || a.id !== atual.id)
    && ESC.cels.find((x) => x.id === a.celebracao_id)?.data === c.data);
  const nivel = (id) => {
    if (c.festividade_id) return (E.festaInd || []).some((x) => x.festividade_id === c.festividade_id && x.membro_id === id) ? "fora" : "";
    if (!c.horario_id) return "";
    const ds = E.disp.filter((d) => d.membro_id === id);
    const d = ds.find((x) => x.horario_id === c.horario_id);
    return d ? d.nivel : ds.length ? "naomarcou" : "";
  };
  const base = ehPosta ? E.membros.filter((m) => m.insta) : E.membros;
  const ordem = { prefere: 0, pode: 1, "": 2, naomarcou: 3, fora: 4 };
  const lista = base.map((m) => {
    const x = { m, mes: vezesNoMes(m.id, funcao, ym), aqui: servindoAqui.has(m.id) };
    x.n = ehPosta ? "" : nivel(m.id);
    x.dia = !ehPosta && servindoNoDia(m.id);
    x.bloq = !m.ativo || x.dia || x.n === "fora" || (atual && atual.membro_id === m.id);
    return x;
  }).sort((a, b) => (a.bloq ? 1 : 0) - (b.bloq ? 1 : 0)
    || (ehPosta ? (b.aqui ? 1 : 0) - (a.aqui ? 1 : 0) : ordem[a.n] - ordem[b.n])
    || a.mes - b.mes || a.m.apelido.localeCompare(b.m.apelido));
  const chipN = { prefere: `<span class="chip ac">Prefere</span>`, pode: `<span class="chip escuro">Pode</span>`, naomarcou: `<span class="chip">Não marcou este horário</span>`, fora: `<span class="chip">Não pode nesta festa</span>` };

  UI.folha(`<h3>${atual ? "Trocar" : "Escolher"} ${ehPosta ? "quem posta 📲" : "quem serve"}</h3>
    <p class="sub">${esc(c.titulo)} · ${dataBonita(c.data)} · ${UI.hora(c.hora_inicio)}</p>
    ${ehPosta && !base.length ? `<div class="alerta"><span class="ico">📲</span><span>Ninguém tem o selo do Insta. Marque na ficha do membro.</span></div>` : ""}
    ${atual ? `<button class="btn btn-perigo btn-bloco btn-sm" id="tirar" style="margin-bottom:12px">Tirar ${esc(nomeM(atual.membro_id))} e deixar vazio</button>` : ""}
    <div class="entrada-campo" style="margin-bottom:8px"><input id="bu" placeholder="🔎 Buscar"></div><div id="lu"></div>`, {
    aoAbrir: (f, fechar) => {
      const desenhar = (t = "") => {
        const s = t.toLowerCase();
        $("#lu", f).innerHTML = lista.filter((x) => !s || x.m.apelido.toLowerCase().includes(s) || x.m.nome_completo.toLowerCase().includes(s)).map((x) =>
          `<button class="pessoa-btn" data-id="${x.m.id}" ${x.bloq ? "disabled style='opacity:.45'" : ""}>
            <div class="pessoa">${avatar(x.m)}<div class="txt"><b>${esc(x.m.apelido)}</b>
            <small>${ehPosta ? "posta" : "serve"} ${x.mes}x neste mês${!x.m.ativo ? " · inativo" : ""}${x.dia ? " · já serve neste dia" : ""}${atual && atual.membro_id === x.m.id ? " · é quem está agora" : ""}</small>
            <div class="chips">${ehPosta && x.aqui ? `<span class="chip ac">Está servindo nesta missa</span>` : ""}${chipN[x.n] || ""}</div></div></div></button>`).join("")
          || `<div class="vazio" style="padding:14px"><small>Ninguém encontrado.</small></div>`;
        $$("[data-id]", f).forEach((b) => (b.onclick = async () => {
          const m = membro(b.dataset.id);
          try {
            if (atual) {
              await q(sb.from("alocacoes").update({ membro_id: m.id, nao_pode: false, travado: true }).eq("id", atual.id));
              registrar("Escala alterada", `${c.titulo} ${dataBonita(c.data)}${ehPosta ? " (postagem)" : ""}: ${nomeM(atual.membro_id)} → ${m.apelido}`);
            } else {
              await q(sb.from("alocacoes").insert({ celebracao_id: c.id, funcao, membro_id: m.id, travado: true }));
              registrar(ehPosta ? "Escolhido para postar" : "Pessoa escalada", `${c.titulo} ${dataBonita(c.data)}: ${m.apelido}`);
            }
            fechar(); aoMudar();
          } catch (e) { UI.aviso(e.message, "erro"); }
        }));
      };
      desenhar();
      $("#bu", f).oninput = (e) => desenhar(e.target.value);
      const t = $("#tirar", f);
      if (t) t.onclick = async () => {
        try { await q(sb.from("alocacoes").delete().eq("id", atual.id)); registrar("Tirado da escala", `${c.titulo} ${dataBonita(c.data)}: ${nomeM(atual.membro_id)}`); fechar(); aoMudar(); }
        catch (e) { UI.aviso(e.message, "erro"); }
      };
    }
  });
}

// Ajustes de um dia: vagas (+/−), postagem, pasta das fotos, chegada
function ajustarCelebracao(c, aoMudar) {
  const ig = E.igrejas.find((i) => i.id === c.igreja_id);
  const padraoCheg = ig?.chegada_min ?? E.config?.chegada_min ?? 30;
  let vagas = c.vagas;
  UI.folha(`<h3>⚙️ Ajustar este dia</h3><p class="sub">${esc(c.titulo)} · ${dataBonita(c.data)} · ${UI.hora(c.hora_inicio)}. Só muda este dia.</p>
    <div class="campo"><label>👥 Quantas pessoas servem</label>
      <div class="passo-vagas"><button type="button" id="menos" aria-label="Menos">−</button><b id="nv">${vagas}</b><button type="button" id="mais" aria-label="Mais">+</button></div>
      <p class="dica" id="dv" hidden></p></div>
    <div class="item" style="cursor:default"><span class="ico">📲</span><span class="txt"><b>Precisa de alguém para postar</b><small>Desligue se esse dia não vai ter postagem</small></span>
      <label class="switch"><input type="checkbox" id="cp" ${c.com_postagem ? "checked" : ""}><span></span></label></div>
    <div class="campo" style="margin-top:12px"><label>📁 Pasta das fotos e vídeos (opcional)</label><div class="entrada-campo"><input id="pu" inputmode="url" value="${esc(c.pasta_url || "")}" placeholder="https://drive.google.com/..."></div>
      <p class="dica" data-fixa="1">Aparece no card de quem está escalado.</p></div>
    <div class="campo"><label>🕐 Chegar quantos minutos antes</label><div class="entrada-campo"><input id="ch" type="number" min="0" max="180" step="5" inputmode="numeric" value="${c.chegada_min ?? ""}" placeholder="Padrão: ${padraoCheg}"><span class="prefixo">min</span></div></div>
    <button class="btn btn-primario btn-bloco" id="ok">Salvar</button>`, {
    aoAbrir: (f, fechar) => {
      const ocupadas = servemEm(c, ESC.alocs).length;
      const mostrar = () => {
        $("#nv", f).textContent = vagas;
        const d = $("#dv", f);
        d.hidden = vagas >= ocupadas;
        d.textContent = `Hoje tem ${ocupadas} pessoa(s) escalada(s). Ao salvar, sai(em) quem foi escolhido por último.`;
      };
      $("#menos", f).onclick = () => { vagas = Math.max(0, vagas - 1); mostrar(); };
      $("#mais", f).onclick = () => { vagas = Math.min(10, vagas + 1); mostrar(); };
      $("#ok", f).onclick = () => UI.carregando($("#ok", f), async () => {
        const pasta = $("#pu", f).value.trim();
        if (pasta && !/^https?:\/\/\S+$/.test(pasta)) return UI.aviso("O link da pasta precisa começar com https://", "erro");
        const ch = $("#ch", f).value.trim();
        const dados = { vagas, com_postagem: $("#cp", f).checked, pasta_url: pasta || null, chegada_min: ch === "" ? null : Math.min(180, Math.max(0, parseInt(ch, 10) || 0)) };
        try {
          await q(sb.from("celebracoes").update(dados).eq("id", c.id));
          // vagas a menos: tira os últimos não travados primeiro
          const sobra = servemEm(c, ESC.alocs).sort((a, b) => (a.travado ? 1 : 0) - (b.travado ? 1 : 0)).slice(0, Math.max(0, ocupadas - vagas));
          if (sobra.length) await q(sb.from("alocacoes").delete().in("id", sobra.map((a) => a.id)));
          const p = postaEm(c, ESC.alocs);
          if (!dados.com_postagem && p) await q(sb.from("alocacoes").delete().eq("id", p.id));
          registrar("Dia ajustado", `${c.titulo} ${dataBonita(c.data)}: ${vagas} vaga(s)${dados.com_postagem ? "" : ", sem postagem"}`);
          fechar(); UI.aviso("Dia ajustado!", "ok"); aoMudar();
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
      mostrar();
    }
  });
}

/* =====================================================================
   ESCALA DO MÊS
   ===================================================================== */
async function secEscala(el) {
  el.innerHTML = `<div class="esqueleto" style="height:160px"></div>`;
  await carregarEtapa5();
  const agora = new Date();
  if (!ESC.ano) { const p = new Date(agora.getFullYear(), agora.getMonth() + 1, 1); ESC.ano = p.getFullYear(); ESC.mes = p.getMonth() + 1; }
  const opcoes = [-1, 0, 1, 2].map((k) => { const d = new Date(agora.getFullYear(), agora.getMonth() + k, 1); return { ano: d.getFullYear(), mes: d.getMonth() + 1, k }; });
  el.innerHTML = `<div class="filtros" id="meses">${opcoes.map((o) => {
      const e = E.escalas.find((x) => x.ano === o.ano && x.mes === o.mes);
      const st = e ? (e.status === "publicada" ? " ✅" : " ✏️") : "";
      return `<button class="tag ${o.ano === ESC.ano && o.mes === ESC.mes ? "on" : ""}" data-a="${o.ano}" data-m="${o.mes}">${cap(MESES_NOME[o.mes - 1])}${o.k === -1 ? " (anterior)" : o.k === 0 ? " (atual)" : ""}${st}</button>`;
    }).join("")}</div>
    <div id="editor"></div>`;
  $$("#meses [data-a]", el).forEach((b) => (b.onclick = () => { ESC.ano = +b.dataset.a; ESC.mes = +b.dataset.m; secEscala(el); }));
  await abrirEditor($("#editor", el));
}

async function carregarEscalaAberta() {
  ESC.escala = E.escalas.find((x) => x.ano === ESC.ano && x.mes === ESC.mes) || null;
  ESC.cels = []; ESC.alocs = [];
  if (!ESC.escala) return;
  ESC.cels = await q(sb.from("celebracoes").select("*").eq("escala_id", ESC.escala.id).order("data").order("hora_inicio"));
  const ids = ESC.cels.map((c) => c.id);
  ESC.alocs = ids.length ? await q(sb.from("alocacoes").select("*").in("celebracao_id", ids)) : [];
}

async function abrirEditor(el) {
  try { await carregarEscalaAberta(); } catch (e) { return UI.aviso(e.message, "erro"); }
  const nomeMes = `${MESES_NOME[ESC.mes - 1]} de ${ESC.ano}`;
  const agora = new Date();
  const idx = ESC.ano * 12 + ESC.mes, idxAtual = agora.getFullYear() * 12 + agora.getMonth() + 1;
  const ym = `${ESC.ano}-${String(ESC.mes).padStart(2, "0")}`;

  if (!ESC.escala) {
    if (idx < idxAtual) { el.innerHTML = `<div class="cartao"><div class="vazio"><div class="ico">🗓️</div><b>Sem escala de ${cap(nomeMes)}</b>Escalas antigas são apagadas sozinhas (o histórico de quem serviu fica guardado).</div></div>`; return; }
    const festasNoMes = E.festas.filter((f) => f.data_inicio.slice(0, 7) === ym);
    const comSelo = E.membros.filter((m) => m.ativo && m.insta).length;
    el.innerHTML = `<div class="cartao">
      <div class="vazio"><div class="ico">✨</div><b>Escala de ${cap(nomeMes)}</b>O sistema monta as missas do mês, escolhe quem serve com rodízio e depois quem posta. Sai como <span style="font-weight:700;color:var(--texto)">rascunho</span>: você ajusta e depois publica.</div>
      ${!E.igrejas.some((i) => i.ativa && (i.horarios || []).some((h) => h.ativo)) ? `<div class="alerta"><span class="ico">⛪</span><span>Cadastre as igrejas e os horários antes de gerar.</span></div>` : ""}
      ${!comSelo ? `<div class="alerta"><span class="ico">📲</span><span>Ninguém tem o selo do Insta: a escala vai sair sem quem posta. Marque na ficha de quem tem acesso.</span></div>` : ""}
      ${festasNoMes.length ? `<div class="alerta"><span class="ico">🎉</span><span>${festasNoMes.map((f) => `<b>${esc(f.titulo)}</b> (${dataBonita(f.data_inicio)} a ${dataBonita(f.data_fim)})`).join(", ")} entra inteira nesta escala.</span></div>` : ""}
      <button class="btn btn-primario btn-bloco" id="gerar">✨ Gerar escala de ${MESES_NOME[ESC.mes - 1]}</button></div>`;
    $("#gerar", el).onclick = () => UI.carregando($("#gerar", el), () => gerar(el));
    return;
  }

  const anterior = idx < idxAtual;
  const pub = ESC.escala.status === "publicada";
  const vagasTot = ESC.cels.reduce((s, c) => s + c.vagas, 0);
  const vagasOk = ESC.alocs.filter((a) => a.funcao === "serve").length;
  const comPost = ESC.cels.filter((c) => c.com_postagem);
  const postOk = comPost.filter((c) => postaEm(c, ESC.alocs)).length;
  const semServir = E.membros.filter((m) => m.ativo && !ESC.alocs.some((a) => a.membro_id === m.id && a.funcao === "serve"));
  const naoPode = ESC.alocs.filter((a) => a.nao_pode);

  el.innerHTML = `
    <div class="escala-topo cartao">
      <div class="escala-status"><span class="chip ${pub ? "verde" : "ac"}">${pub ? "✅ Publicada" : "✏️ Rascunho: só a coordenação vê"}</span>
        <b>${cap(nomeMes)}</b><small>${ESC.cels.length} celebrações · ${vagasOk}/${vagasTot} vagas · ${postOk}/${comPost.length} com quem posta</small></div>
      <div class="acoes" style="margin-top:12px"><button class="btn btn-primario btn-sm" id="baixar">📄 Imagem, PDF ou texto</button></div>
      ${anterior ? `<p class="dica" style="margin:10px 0 0">Mês anterior: só a coordenação vê. Dá para conferir os envios e marcar falta.</p>` : `
      <div class="acoes" style="margin-top:12px">
        <button class="btn btn-claro btn-sm" id="regerar">🔄 Gerar de novo</button>
        ${pub ? `<button class="btn btn-claro btn-sm" id="despublicar">↩️ Voltar a rascunho</button>` : `<button class="btn btn-verde btn-sm" id="publicar">✅ Publicar</button>`}
        <button class="btn btn-perigo btn-sm" id="apagar">🗑️ Apagar</button>
      </div>
      <p class="dica" style="margin:10px 0 0">Toque num nome para trocar. 🔒 = travado: fica igual ao gerar de novo (quem você escolhe à mão já entra travado). </p>`}
    </div>
    ${naoPode.length ? `<div class="alerta"><span class="ico">🙋</span><span>${naoPode.length} pessoa(s) marcaram que não podem ir. Toque no nome para trocar.</span></div>` : ""}
    ${!anterior && semServir.length ? `<details class="cartao detalhes"><summary>👥 ${semServir.length} ativo(s) sem servir neste mês</summary><p>${semServir.map((m) => esc(m.apelido)).join(" · ")}</p></details>` : ""}
    <div id="cards" class="lista-cels"></div>`;

  const cards = $("#cards", el);
  cards.innerHTML = ESC.cels.length ? ESC.cels.map((c) => cartaoCelebracao(c, ESC.alocs, { editavel: true, mostrarTrava: !anterior })).join("")
    : `<div class="cartao"><div class="vazio"><b>Nenhuma celebração</b>Cadastre igrejas e horários e gere de novo.</div></div>`;
  ligarCartoes(cards, () => abrirEditor(el));

  const b = (id) => $("#" + id, el);
  b("baixar").onclick = () => UI.carregando(b("baixar"), () => baixarEscala(!pub));
  if (b("regerar")) b("regerar").onclick = async () => {
    if (!(await UI.confirmar("Gerar de novo?", "Quem está 🔒 travado fica, e os dias que você ajustou mantêm as vagas. O resto é escolhido de novo.", "Gerar de novo"))) return;
    UI.carregando(b("regerar"), () => gerar(el));
  };
  if (b("publicar")) b("publicar").onclick = async () => {
    const faltas = vagasTot - vagasOk + (comPost.length - postOk);
    if (!(await UI.confirmar("Publicar a escala?", `Toda a equipe vai ver a escala no app.${faltas ? ` Ainda há ${faltas} lugar(es) vazio(s).` : ""}`, "Publicar", "btn-verde"))) return;
    try { await q(sb.from("escalas").update({ status: "publicada", publicada_em: new Date().toISOString() }).eq("id", ESC.escala.id)); registrar("Escala publicada", nomeMes); UI.aviso("Escala publicada! 🎉", "ok"); secEscala($("#sec")); }
    catch (e) { UI.aviso(e.message, "erro"); }
  };
  if (b("despublicar")) b("despublicar").onclick = async () => {
    if (!(await UI.confirmar("Voltar para rascunho?", "A equipe deixa de ver essa escala até você publicar de novo.", "Voltar"))) return;
    try { await q(sb.from("escalas").update({ status: "rascunho" }).eq("id", ESC.escala.id)); registrar("Escala voltou para rascunho", nomeMes); secEscala($("#sec")); }
    catch (e) { UI.aviso(e.message, "erro"); }
  };
  if (b("apagar")) b("apagar").onclick = async () => {
    if (!(await UI.confirmar(`Apagar a escala de ${nomeMes}?`, "Apaga as celebrações, quem está escalado e as presenças deste mês. Não dá para desfazer.", "Apagar", "btn-perigo"))) return;
    try { await q(sb.from("escalas").delete().eq("id", ESC.escala.id)); registrar("Escala apagada", nomeMes); await carregarEtapa5(); secEscala($("#sec")); }
    catch (e) { UI.aviso(e.message, "erro"); }
  };
}

/* ---------- Imagem, PDF ou texto da escala aberta ---------- */
// Converte celebrações (com alocacoes) no formato do PDF
function celsParaPDF(lista) {
  return lista.map((c) => {
    const al = c.alocacoes || [];
    const servem = al.filter((a) => a.funcao === "serve").map((a) => ({ nome: nomeM(a.membro_id), id: a.membro_id }));
    const p = al.find((a) => a.funcao === "posta");
    return {
      data: c.data, hora_inicio: c.hora_inicio, titulo: c.titulo, local: c.local, tipo: tipoCel(c),
      cor: UI.corIgreja(E.igrejas.find((i) => i.id === c.igreja_id)), chegada: horaChegada(c),
      servem, com_postagem: c.com_postagem, pasta_url: c.pasta_url,
      posta: p ? { nome: nomeM(p.membro_id), servindo: servem.some((s) => s.id === p.membro_id) } : null
    };
  });
}
async function baixarEscala(rascunho) {
  const ym = `${ESC.ano}-${String(ESC.mes).padStart(2, "0")}`;
  try {
    // esta escala + eventos e dias de festa de outra escala que caem neste mês
    const outras = await q(sb.from("celebracoes").select("*, alocacoes(*)").or(`escala_id.is.null,escala_id.neq.${ESC.escala.id}`)
      .gte("data", `${ym}-01`).lte("data", UI.isoData(new Date(ESC.ano, ESC.mes, 0))));
    const todas = [...ESC.cels.map((c) => ({ ...c, alocacoes: ESC.alocs.filter((a) => a.celebracao_id === c.id) })), ...(outras || [])]
      .sort((a, b) => (a.data + a.hora_inicio).localeCompare(b.data + b.hora_inicio));
    PDFEscala.abrir({ ano: ESC.ano, mes: ESC.mes, cels: celsParaPDF(todas), config: E.config, rascunho, arquivo: `Escala PASCOM ${cap(MESES_NOME[ESC.mes - 1])} ${ESC.ano}` });
  } catch (e) { UI.aviso(e.message, "erro"); }
}

/* ---------- Gerar / gerar de novo ---------- */
async function gerar(el) {
  const ano = ESC.ano, mes = ESC.mes;
  const ym = `${ano}-${String(mes).padStart(2, "0")}`;
  const nomeMes = `${MESES_NOME[mes - 1]} de ${ano}`;
  try {
    await carregarEtapa5();
    let escala = E.escalas.find((x) => x.ano === ano && x.mes === mes);
    if (!escala) {
      const velhas = E.escalas.filter((x) => x.ano * 12 + x.mes < ano * 12 + mes - 1);
      if (velhas.length && !(await UI.confirmar("Escala antiga será apagada",
        `Ao criar ${nomeMes}, a escala de ${velhas.map((v) => MESES_NOME[v.mes - 1]).join(", ")} é apagada (o histórico de quem serviu fica guardado).`, "Continuar"))) return;
      [escala] = await q(sb.from("escalas").insert({ ano, mes }).select());
      await carregarEtapa5();
    }
    ESC.escala = escala;
    await carregarEscalaAberta();

    // O que já está escolhido neste mês fora desta escala (eventos, dias de festa de outra escala)
    const fimMes = UI.isoData(new Date(ano, mes, 0));
    const outras = await q(sb.from("celebracoes").select("*, alocacoes(*)").or(`escala_id.is.null,escala_id.neq.${escala.id}`).gte("data", `${ym}-01`).lte("data", fimMes));
    const festasOutras = await q(sb.from("celebracoes").select("festividade_id,data").not("festividade_id", "is", null).neq("escala_id", escala.id));
    const festaDiasJaGerados = new Set((festasOutras || []).map((c) => `${c.festividade_id}|${c.data}`));
    const extras = (outras || []).flatMap((c) => (c.alocacoes || []).map((a) => ({ data: c.data, igreja_id: c.igreja_id, membro_id: a.membro_id, funcao: a.funcao })));

    // Histórico para o rodízio (sem esta própria escala)
    const idsEsta = new Set(ESC.cels.map((c) => c.id));
    const limite2 = doisDiasAtras();
    const historico = E.servicos.filter((s) => !idsEsta.has(s.celebracao_id)).map((s) => ({ ...s, naoConfirmado: s.presenca == null && s.data <= limite2 }));

    // Travadas e vagas ajustadas à mão (ficam iguais)
    const travadas = {}, vagas = {};
    for (const c of ESC.cels) {
      const t = ESC.alocs.filter((a) => a.celebracao_id === c.id && a.travado);
      if (t.length) travadas[chaveCelebracao(c)] = t;
      vagas[chaveCelebracao(c)] = c.vagas;
    }

    // Quem foi substituído(a) numa troca nos últimos 75 dias ganha prioridade
    let prioridade = new Set();
    try {
      const desde = new Date(); desde.setDate(desde.getDate() - 75);
      const subs = await q(sb.from("trocas").select("solicitante_id, alocacao_origem").eq("status", "aceita").is("alocacao_destino", null).gte("respondida_em", desde.toISOString()));
      prioridade = new Set((subs || []).map((t) => t.solicitante_id));
    } catch (e) { }

    const plano = Gerador.celebracoesDoMes(ano, mes, { igrejas: E.igrejas, excecoes: E.excecoes, festividades: E.festas, ajustes: E.ajustes, festaDiasJaGerados });
    const r = Gerador.escalar(plano, {
      membros: E.membros, disp: E.disp, festaInd: E.festaInd, historico, igrejas: E.igrejas,
      limite: E.config?.limite_mensal || 2, limitePostagem: E.config?.limite_postagem_mensal || 4,
      travadas, extras, prioridade, vagas
    });

    // Salva: celebrações que sumiram saem; as que ficam perdem só quem não está travado
    const novasChaves = new Set(r.celebracoes.map((c) => c.chave));
    const existentes = Object.fromEntries(ESC.cels.map((c) => [chaveCelebracao(c), c]));
    const sair = ESC.cels.filter((c) => !novasChaves.has(chaveCelebracao(c))).map((c) => c.id);
    if (sair.length) await q(sb.from("celebracoes").delete().in("id", sair));
    const manter = ESC.cels.filter((c) => novasChaves.has(chaveCelebracao(c))).map((c) => c.id);
    if (manter.length) await q(sb.from("alocacoes").delete().in("celebracao_id", manter).eq("travado", false));

    const criar = r.celebracoes.filter((c) => !existentes[c.chave]);
    let criadas = [];
    if (criar.length) {
      criadas = await q(sb.from("celebracoes").insert(criar.map((c) => ({
        escala_id: escala.id, data: c.data, hora_inicio: c.hora_inicio, hora_fim: c.hora_fim, titulo: c.titulo, local: c.local,
        igreja_id: c.igreja_id, horario_id: c.horario_id, festividade_id: c.festividade_id,
        vagas: c.vagas, com_postagem: c.com_postagem, chegada_min: null
      }))).select());
    }
    const idPorChave = Object.fromEntries(Object.entries(existentes).map(([k, c]) => [k, c.id]));
    (criadas || []).forEach((c) => (idPorChave[chaveCelebracao(c)] = c.id));
    // quem continua com postagem no banco (dia ajustado à mão manda)
    const semPost = new Set(ESC.cels.filter((c) => !c.com_postagem).map(chaveCelebracao));
    const novasAlocs = r.celebracoes.flatMap((c) => c.alocacoes.filter((a) => !a.travado && !(a.funcao === "posta" && semPost.has(c.chave)))
      .map((a) => ({ celebracao_id: idPorChave[c.chave], funcao: a.funcao, membro_id: a.membro_id, travado: false })));
    for (let i = 0; i < novasAlocs.length; i += 200) await q(sb.from("alocacoes").insert(novasAlocs.slice(i, i + 200)));

    registrar("Escala gerada", nomeMes);
    await abrirEditor(el);
    if (r.avisos.length) {
      UI.folha(`<h3>Escala gerada ✨</h3><p class="sub">Confira estes pontos antes de publicar:</p>
        <div class="avisos-lista">${r.avisos.map((a) => `<div class="aviso-item ${a.tipo}">${a.tipo === "vaga" ? "⚠️" : "🔁"} ${esc(a.texto)}</div>`).join("")}</div>
        <button class="btn btn-primario btn-bloco" data-fechar style="margin-top:14px">Entendi</button>`);
    } else UI.aviso("Escala gerada! Confira e publique. ✨", "ok");
  } catch (e) { UI.aviso(e.message, "erro"); }
}

/* =====================================================================
   EVENTOS E FESTIVIDADES
   ===================================================================== */
let ABA_EV = "eventos";
async function secEventos(el) {
  el.innerHTML = `<div class="esqueleto" style="height:120px"></div>`;
  await carregarEtapa5();
  el.innerHTML = `<div class="abas"><button data-t="eventos" class="${ABA_EV === "eventos" ? "on" : ""}">⭐ Eventos</button>
      <button data-t="festas" class="${ABA_EV === "festas" ? "on" : ""}">🎉 Festividades</button></div><div id="ev"></div>`;
  $$(".abas button", el).forEach((b) => (b.onclick = () => { ABA_EV = b.dataset.t; secEventos(el); }));
  (ABA_EV === "eventos" ? abaEventos : abaFestas)($("#ev", el));
}

/* ---------- Eventos (pessoas escolhidas à mão) ---------- */
async function abaEventos(el) {
  let todos = [], cels = [], alocs = [];
  try {
    todos = await q(sb.from("eventos").select("*").order("data").order("hora_inicio"));
    cels = await q(sb.from("celebracoes").select("*").not("evento_id", "is", null));
    alocs = cels.length ? await q(sb.from("alocacoes").select("*").in("celebracao_id", cels.map((c) => c.id))) : [];
  } catch (e) { UI.aviso(e.message, "erro"); }
  E.todosEventos = todos;
  const hoje = hojeISO();
  const futuros = todos.filter((e) => e.data >= hoje);
  const passados = todos.filter((e) => e.data < hoje).reverse().slice(0, 10);
  const card = (ev, passado) => {
    const c = cels.find((x) => x.evento_id === ev.id);
    const serv = c ? alocs.filter((a) => a.celebracao_id === c.id && a.funcao === "serve").length : 0;
    const post = c && alocs.some((a) => a.celebracao_id === c.id && a.funcao === "posta");
    const ig = E.igrejas.find((i) => i.id === ev.igreja_id);
    const d = new Date(ev.data + "T12:00");
    const completo = serv >= ev.vagas && (!ev.com_postagem || post);
    return `<div class="cel-card evento ${passado ? "passado" : ""}" style="${UI.estiloIgreja(ig)}">
      <div class="cel-cab"><div class="cel-data"><b>${d.getDate()}</b><small>${UI.MESES_CURTOS[d.getMonth()]}</small></div>
        <div class="cel-info"><b>${esc(ev.titulo)}</b><small>${UI.DIAS[d.getDay()]} · ${UI.hora(ev.hora_inicio)} · ${esc(ig?.nome || ev.local || "")}</small></div>
        <button class="icone-btn" data-editar="${ev.id}" aria-label="Editar">✏️</button></div>
      <button class="btn ${completo ? "btn-claro" : "btn-primario"} btn-bloco btn-sm" data-pessoas="${ev.id}" style="margin-top:10px">👥 Servem ${serv}/${ev.vagas}${ev.com_postagem ? ` · 📲 ${post ? "posta ✓" : "falta quem posta"}` : ""}</button>
    </div>`;
  };
  el.innerHTML = `<div class="ferramentas"><span style="flex:1;color:var(--texto-2);font-size:14px">Missas extras e datas especiais. Você escolhe quem vai.</span>
      <button class="btn btn-primario" id="novo">+ Novo evento</button></div>
    <div class="lista-cels">${futuros.map((e) => card(e)).join("") || `<div class="cartao"><div class="vazio"><div class="ico">⭐</div><b>Nenhum evento</b>Ex.: Missa de Natal, Ano Novo, Crisma.</div></div>`}</div>
    ${passados.length ? `<h3 class="hist-dia">Já passaram</h3><div class="lista-cels">${passados.map((e) => card(e, true)).join("")}</div>` : ""}`;
  $("#novo", el).onclick = () => formEvento(null);
  $$("[data-editar]", el).forEach((b) => (b.onclick = () => formEvento(todos.find((e) => e.id === b.dataset.editar))));
  $$("[data-pessoas]", el).forEach((b) => (b.onclick = () => painelPessoasEvento(todos.find((e) => e.id === b.dataset.pessoas))));
}

const celebracaoDoEvento = (ev) => ({
  evento_id: ev.id, data: ev.data, hora_inicio: ev.hora_inicio, hora_fim: ev.hora_fim, titulo: ev.titulo,
  igreja_id: ev.igreja_id, local: ev.local, vagas: ev.vagas, com_postagem: ev.com_postagem, chegada_min: ev.chegada_min, pasta_url: ev.pasta_url
});

// Garante a celebração do evento e abre a escolha de pessoas
async function painelPessoasEvento(ev) {
  try {
    let [c] = await q(sb.from("celebracoes").select("*").eq("evento_id", ev.id));
    if (!c) [c] = await q(sb.from("celebracoes").insert(celebracaoDoEvento(ev)).select());
    UI.painel(ev.titulo, `<div id="pe"></div>`, (p) => {
      const desenhar = async () => {
        [c] = await q(sb.from("celebracoes").select("*").eq("id", c.id));
        ESC.cels = [c];
        ESC.alocs = await q(sb.from("alocacoes").select("*").eq("celebracao_id", c.id));
        $("#pe", p).innerHTML = `<div class="alerta"><span class="ico">💡</span>
          <span>Veja no grupo quem pode ir e escolha aqui. Aparece para a equipe assim que salvar, e conta no rodízio.</span></div>
          ${cartaoCelebracao(c, ESC.alocs, { editavel: true, mostrarTrava: false })}`;
        ligarCartoes(p, desenhar);
      };
      desenhar();
    });
  } catch (e) { UI.aviso(e.message, "erro"); }
}

function formEvento(ev) {
  const hhmm = (t) => (t ? t.slice(0, 5) : "");
  const T = 'type="text" inputmode="numeric" maxlength="5" data-hora';
  UI.folha(`<h3>${ev ? "Editar evento" : "Novo evento"}</h3>
    <div class="campo"><label>Nome do evento</label><div class="entrada-campo"><input id="et" value="${esc(ev?.titulo || "")}" placeholder="Ex.: Missa de Natal"></div></div>
    <div class="campo"><label>Onde?</label><div class="entrada-campo"><select id="ei" class="sel">
      ${E.igrejas.map((i) => `<option value="${i.id}" ${ev?.igreja_id === i.id ? "selected" : ""}>${esc(i.nome)}</option>`).join("")}
      <option value="" ${ev && !ev.igreja_id ? "selected" : ""}>Outro local...</option></select></div></div>
    <div id="outro" ${(ev && !ev.igreja_id) || !E.igrejas.length ? "" : "hidden"}>
      <div class="campo"><label>Local</label><div class="entrada-campo"><input id="el" value="${esc(ev?.local || "")}"></div></div>
      <div class="campo"><label>Link do Maps (opcional)</label><div class="entrada-campo"><input id="em" value="${esc(ev?.maps_url || "")}" placeholder="https://..."></div></div>
    </div>
    <div class="campo"><label>Data</label><div class="entrada-campo"><input id="ed" type="date" value="${ev?.data || ""}"></div></div>
    <div class="linha-2">
      <div class="campo"><label>Início</label><div class="entrada-campo"><input id="eh" ${T} placeholder="19:00" value="${hhmm(ev?.hora_inicio)}"></div></div>
      <div class="campo"><label>Término (opcional)</label><div class="entrada-campo"><input id="ef" ${T} placeholder="opcional" value="${hhmm(ev?.hora_fim)}"></div></div>
    </div>
    <div class="linha-2">
      <div class="campo"><label>👥 Pessoas</label><div class="entrada-campo"><input id="evagas" type="number" min="1" max="10" inputmode="numeric" value="${ev ? ev.vagas : 2}"></div></div>
      <div class="campo"><label>🕐 Chegar antes</label><div class="entrada-campo"><input id="ec" type="number" min="0" max="180" step="5" inputmode="numeric" value="${ev?.chegada_min ?? ""}" placeholder="padrão"><span class="prefixo">min</span></div></div>
    </div>
    <div class="item" style="cursor:default"><span class="ico">📲</span><span class="txt"><b>Precisa de alguém para postar</b></span>
      <label class="switch"><input type="checkbox" id="ep" ${!ev || ev.com_postagem ? "checked" : ""}><span></span></label></div>
    <div class="campo" style="margin-top:12px"><label>📁 Pasta das fotos (opcional)</label><div class="entrada-campo"><input id="eu" inputmode="url" value="${esc(ev?.pasta_url || "")}" placeholder="https://drive.google.com/..."></div></div>
    <div class="campo"><label>Observação (opcional)</label><div class="entrada-campo"><input id="eo" value="${esc(ev?.observacao || "")}"></div></div>
    <button class="btn btn-primario btn-bloco" id="es">Salvar</button>
    ${ev ? `<button class="btn btn-perigo btn-bloco" id="ex" style="margin-top:10px">🗑️ Excluir evento</button>` : ""}`, {
    aoAbrir: (f, fechar) => {
      const sel = $("#ei", f);
      $$("[data-hora]", f).forEach(UI.mascaraHora);
      sel.onchange = () => ($("#outro", f).hidden = !!sel.value);
      $("#es", f).onclick = () => UI.carregando($("#es", f), async () => {
        const ini = UI.lerHora($("#eh", f).value), fim = UI.lerHora($("#ef", f).value);
        const ch = $("#ec", f).value.trim(), pasta = $("#eu", f).value.trim();
        const dados = {
          titulo: $("#et", f).value.trim(), igreja_id: sel.value || null,
          local: sel.value ? null : $("#el", f).value.trim() || null, maps_url: sel.value ? null : $("#em", f).value.trim() || null,
          data: $("#ed", f).value, hora_inicio: ini, hora_fim: fim || null,
          vagas: Math.min(10, Math.max(1, parseInt($("#evagas", f).value, 10) || 1)), com_postagem: $("#ep", f).checked,
          chegada_min: ch === "" ? null : Math.min(180, Math.max(0, parseInt(ch, 10) || 0)), pasta_url: pasta || null,
          observacao: $("#eo", f).value.trim() || null
        };
        if (!dados.titulo) return UI.aviso("Dê um nome ao evento.", "erro");
        if (ini === null || fim === null) return UI.aviso("Horário inválido. Use o formato 19:00.", "erro");
        if (!dados.data || !ini) return UI.aviso("Preencha a data e o horário (ex.: 19:00).", "erro");
        if (fim && fim <= ini) return UI.aviso("O término precisa ser depois do início.", "erro");
        if (!dados.igreja_id && !dados.local) return UI.aviso("Escreva o local.", "erro");
        if (pasta && !/^https?:\/\/\S+$/.test(pasta)) return UI.aviso("O link da pasta precisa começar com https://", "erro");
        try {
          if (ev) {
            await q(sb.from("eventos").update(dados).eq("id", ev.id));
            const { evento_id, ...resto } = celebracaoDoEvento({ ...ev, ...dados });
            await q(sb.from("celebracoes").update(resto).eq("evento_id", ev.id));   // a celebração acompanha o evento
            if (!dados.com_postagem) {
              const [c] = await q(sb.from("celebracoes").select("id").eq("evento_id", ev.id));
              if (c) await q(sb.from("alocacoes").delete().eq("celebracao_id", c.id).eq("funcao", "posta"));
            }
            registrar("Evento editado", dados.titulo);
          } else { await q(sb.from("eventos").insert(dados)); registrar("Evento criado", `${dados.titulo} · ${dados.data.split("-").reverse().join("/")}`); }
          fechar(); UI.aviso("Evento salvo!", "ok"); await carregar(); ir("eventos");
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
      const x = $("#ex", f);
      if (x) x.onclick = async () => {
        fechar();
        if (!(await UI.confirmar("Excluir evento?", `${ev.titulo}: quem foi escolhido também sai.`, "Excluir", "btn-perigo"))) return;
        try { await q(sb.from("eventos").delete().eq("id", ev.id)); registrar("Evento excluído", ev.titulo); UI.aviso("Excluído.", "ok"); await carregar(); ir("eventos"); }
        catch (e) { UI.aviso(e.message, "erro"); }
      };
    }
  });
}

/* ---------- Festividades ---------- */
function abaFestas(el) {
  const hoje = hojeISO();
  const futuras = E.festas.filter((f) => f.data_fim >= hoje);
  const passadas = E.festas.filter((f) => f.data_fim < hoje).reverse().slice(0, 6);
  const card = (f, passada) => {
    const ig = E.igrejas.find((i) => i.id === f.igreja_id);
    const dias = Math.round((new Date(f.data_fim) - new Date(f.data_inicio)) / 864e5) + 1;
    const fora = E.festaInd.filter((x) => x.festividade_id === f.id).length;
    return `<div class="cel-card festa ${passada ? "passado" : ""}" data-festa="${f.id}" style="cursor:pointer;${UI.estiloIgreja(ig)}">
      <div class="cel-cab"><div class="cel-data"><b>${dias}</b><small>dias</small></div>
        <div class="cel-info"><b>${esc(f.titulo)}</b><small>${dataBonita(f.data_inicio)} a ${dataBonita(f.data_fim)} · ${UI.hora(f.hora_inicio)} · ${esc(ig?.nome || "")}</small>
          <div class="chips"><span class="chip">${f.vagas} 👥 por dia${f.com_postagem ? " · 📲" : ""}</span>${fora ? `<span class="chip">${fora} não pode(m)</span>` : ""}</div></div>
        <span class="selo">🎉</span></div></div>`;
  };
  el.innerHTML = `<div class="ferramentas"><span style="flex:1;color:var(--texto-2);font-size:14px">Festas das capelas. A escala da festa sai junto com a do mês em que ela começa.</span>
      <button class="btn btn-primario" id="nova">+ Nova festa</button></div>
    <div class="lista-cels">${futuras.map((f) => card(f)).join("") || `<div class="cartao"><div class="vazio"><div class="ico">🎉</div><b>Nenhuma festividade</b>Ex.: Festa de São Cristóvão, 9 dias.</div></div>`}</div>
    ${passadas.length ? `<h3 class="hist-dia">Já passaram</h3><div class="lista-cels">${passadas.map((f) => card(f, true)).join("")}</div>` : ""}`;
  $("#nova", el).onclick = () => formFesta(null);
  $$("[data-festa]", el).forEach((c) => (c.onclick = () => painelFesta(c.dataset.festa)));
}

function formFesta(f, aoFim) {
  const hhmm = (t) => (t ? t.slice(0, 5) : "");
  const T = 'type="text" inputmode="numeric" maxlength="5" data-hora';
  UI.folha(`<h3>${f ? "Editar festividade" : "Nova festividade"}</h3>
    <div class="campo"><label>Nome</label><div class="entrada-campo"><input id="ft" value="${esc(f?.titulo || "")}" placeholder="Ex.: Festa de São Cristóvão"></div></div>
    <div class="campo"><label>Capela ou igreja da festa</label><div class="entrada-campo"><select id="fi" class="sel">
      ${E.igrejas.map((i) => `<option value="${i.id}" ${f?.igreja_id === i.id ? "selected" : ""}>${esc(i.nome)}</option>`).join("")}</select></div></div>
    <div class="linha-2">
      <div class="campo"><label>Primeiro dia</label><div class="entrada-campo"><input id="fd1" type="date" value="${f?.data_inicio || ""}"></div></div>
      <div class="campo"><label>Último dia</label><div class="entrada-campo"><input id="fd2" type="date" value="${f?.data_fim || ""}"></div></div>
    </div>
    <div class="linha-2">
      <div class="campo"><label>Horário (todo dia)</label><div class="entrada-campo"><input id="fh" ${T} placeholder="19:00" value="${hhmm(f?.hora_inicio)}"></div></div>
      <div class="campo"><label>Término (opcional)</label><div class="entrada-campo"><input id="fhf" ${T} placeholder="opcional" value="${hhmm(f?.hora_fim)}"></div></div>
    </div>
    <div class="linha-2">
      <div class="campo"><label>👥 Pessoas por dia</label><div class="entrada-campo"><input id="fv" type="number" min="1" max="10" inputmode="numeric" value="${f ? f.vagas : 2}"></div></div>
      <div class="campo"><label>🕐 Chegar antes</label><div class="entrada-campo"><input id="fc" type="number" min="0" max="180" step="5" inputmode="numeric" value="${f?.chegada_min ?? ""}" placeholder="padrão"><span class="prefixo">min</span></div></div>
    </div>
    <div class="item" style="cursor:default"><span class="ico">📲</span><span class="txt"><b>Precisa de alguém para postar</b></span>
      <label class="switch"><input type="checkbox" id="fp" ${!f || f.com_postagem ? "checked" : ""}><span></span></label></div>
    <div class="campo" style="margin-top:12px"><label>Missas fixas que CONTINUAM durante a festa</label>
      <p class="dica" data-fixa="1" style="margin:0 4px 8px">Normalmente nenhuma. Marque só se alguma igreja mantiver missa.</p>
      <div class="tags" id="mant">${E.igrejas.map((i) => `<button type="button" class="tag ${(f?.igrejas_mantidas || []).includes(i.id) ? "on" : ""}" data-i="${i.id}">${esc(i.nome)}</button>`).join("")}</div></div>
    <div class="campo"><label>Observação (opcional)</label><div class="entrada-campo"><input id="fo" value="${esc(f?.observacao || "")}"></div></div>
    <button class="btn btn-primario btn-bloco" id="fs">Salvar</button>
    ${f ? `<button class="btn btn-perigo btn-bloco" id="fx" style="margin-top:10px">🗑️ Excluir festividade</button>` : ""}`, {
    aoAbrir: (fl, fechar) => {
      $$("[data-hora]", fl).forEach(UI.mascaraHora);
      $$("#mant .tag", fl).forEach((b) => (b.onclick = () => b.classList.toggle("on")));
      $("#fs", fl).onclick = () => UI.carregando($("#fs", fl), async () => {
        const ini = UI.lerHora($("#fh", fl).value), fim = UI.lerHora($("#fhf", fl).value);
        const ch = $("#fc", fl).value.trim();
        const dados = {
          titulo: $("#ft", fl).value.trim(), igreja_id: $("#fi", fl).value || null,
          data_inicio: $("#fd1", fl).value, data_fim: $("#fd2", fl).value, hora_inicio: ini, hora_fim: fim || null,
          vagas: Math.min(10, Math.max(1, parseInt($("#fv", fl).value, 10) || 1)), com_postagem: $("#fp", fl).checked,
          chegada_min: ch === "" ? null : Math.min(180, Math.max(0, parseInt(ch, 10) || 0)),
          igrejas_mantidas: $$("#mant .tag.on", fl).map((b) => b.dataset.i), observacao: $("#fo", fl).value.trim() || null
        };
        if (!dados.titulo) return UI.aviso("Dê um nome à festa.", "erro");
        if (!dados.igreja_id) return UI.aviso("Cadastre a igreja da festa antes.", "erro");
        if (!dados.data_inicio || !dados.data_fim) return UI.aviso("Preencha o primeiro e o último dia.", "erro");
        if (dados.data_fim < dados.data_inicio) return UI.aviso("O último dia precisa ser depois do primeiro.", "erro");
        if (!ini || fim === null) return UI.aviso("Preencha o horário (ex.: 19:00).", "erro");
        if (fim && fim <= ini) return UI.aviso("O término precisa ser depois do início.", "erro");
        try {
          if (f) { await q(sb.from("festividades").update(dados).eq("id", f.id)); registrar("Festividade editada", dados.titulo); }
          else { const [n] = await q(sb.from("festividades").insert(dados).select()); f = n; registrar("Festividade criada", `${dados.titulo} (${dataBonita(dados.data_inicio)} a ${dataBonita(dados.data_fim)})`); }
          fechar(); UI.aviso("Festividade salva! 🎉", "ok"); await carregarEtapa5();
          if (aoFim) aoFim(); else { ir("eventos"); painelFesta(f.id); }
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
      const x = $("#fx", fl);
      if (x) x.onclick = async () => {
        fechar();
        if (!(await UI.confirmar("Excluir festividade?", `${f.titulo}: os dias dela que já estão numa escala também saem.`, "Excluir", "btn-perigo"))) return;
        try { await q(sb.from("festividades").delete().eq("id", f.id)); registrar("Festividade excluída", f.titulo); await carregarEtapa5(); ir("eventos"); }
        catch (e) { UI.aviso(e.message, "erro"); }
      };
    }
  });
}

function painelFesta(id) {
  const f0 = E.festas.find((x) => x.id === id);
  UI.painel(f0.titulo, `<div id="pf"></div>`, (p, { salvo, fechar }) => {
    const desenhar = () => {
      const f = E.festas.find((x) => x.id === id);
      if (!f) return fechar();
      const ig = E.igrejas.find((i) => i.id === f.igreja_id);
      const mant = E.igrejas.filter((i) => (f.igrejas_mantidas || []).includes(i.id));
      const fora = E.festaInd.filter((x) => x.festividade_id === f.id).map((x) => membro(x.membro_id)).filter(Boolean);
      const dias = [];
      for (let d = new Date(f.data_inicio + "T12:00"); UI.isoData(d) <= f.data_fim; d.setDate(d.getDate() + 1)) dias.push(UI.isoData(d));
      $("#pf", p).innerHTML = `<div class="entra-lista">
        <div class="cel-card festa" style="${UI.estiloIgreja(ig)}"><div class="cel-cab"><div class="cel-data"><b>${dias.length}</b><small>dias</small></div>
          <div class="cel-info"><b>${esc(f.titulo)}</b><small>${esc(ig?.nome || "")} · ${dataBonita(f.data_inicio)} a ${dataBonita(f.data_fim)}</small>
          <div class="chips"><span class="chip">${UI.hora(f.hora_inicio)} todo dia</span><span class="chip">${f.vagas} 👥 por dia${f.com_postagem ? " · 📲" : ""}</span></div></div>
          <button class="icone-btn" id="editar" aria-label="Editar">✏️</button></div></div>
        <div class="cartao"><h3>⛪ Durante a festa</h3>
          <p style="margin:0;color:var(--texto-2);font-size:14px">${mant.length ? `Continuam as missas fixas de: <b>${mant.map((i) => esc(i.nome)).join(", ")}</b>. As outras não entram na escala.` : "Nenhuma missa fixa das outras igrejas entra na escala nesses dias."}</p></div>
        <div class="cartao"><h3>📅 Dias da festa</h3>
          <p class="dica" style="margin:-6px 0 8px">Toque num dia para mudar o horário ou colocar 2 celebrações.</p>
          ${dias.map((d) => {
            const aj = E.ajustes.filter((a) => a.festividade_id === f.id && a.data === d);
            return `<button class="item" data-dia="${d}"><span class="ico">${aj.length ? "✏️" : "🎉"}</span><span class="txt"><b>${dataBonita(d)}</b>
              <small>${aj.length ? aj.map((a) => UI.hora(a.hora_inicio) + (a.nota ? " · " + esc(a.nota) : "")).join("  +  ") : UI.hora(f.hora_inicio) + " (padrão)"}</small></span><span class="seta">${ICONES.seta}</span></button>`;
          }).join("")}
        </div>
        <div class="cartao"><h3>🙅 Não podem servir nesta festa</h3>
          ${fora.length ? fora.map((m) => `<div class="pessoa">${avatar(m)}<div class="txt"><b>${esc(m.apelido)}</b><small>${esc(m.nome_completo)}</small></div></div>`).join("") : `<p style="margin:0;color:var(--texto-2)">Ninguém marcou.</p>`}
        </div></div>`;
      $("#editar", p).onclick = () => formFesta(f, () => { salvo(); desenhar(); });
      $$("[data-dia]", p).forEach((b) => (b.onclick = () => ajustarDia(f, b.dataset.dia, () => { salvo(); desenhar(); })));
    };
    desenhar();
  });
}

// Mudar o horário de um dia da festa (ou colocar 2 celebrações)
function ajustarDia(f, dia, aoFim) {
  const atuais = E.ajustes.filter((a) => a.festividade_id === f.id && a.data === dia);
  const linhas = atuais.length ? atuais.map((a) => ({ ini: a.hora_inicio.slice(0, 5), nota: a.nota || "" })) : [{ ini: f.hora_inicio.slice(0, 5), nota: "" }];
  const T = 'type="text" inputmode="numeric" maxlength="5" data-hora';
  UI.folha(`<h3>${dataBonita(dia)}</h3><p class="sub">${esc(f.titulo)}: horários deste dia.</p>
    <div id="lin"></div>
    <button class="btn btn-claro btn-bloco btn-sm" id="mais">+ Outra celebração neste dia</button>
    <button class="btn btn-primario btn-bloco" id="ok" style="margin-top:12px">Salvar</button>
    ${atuais.length ? `<button class="btn btn-fantasma btn-bloco btn-sm" id="padrao" style="margin-top:6px">Voltar ao horário padrão (${UI.hora(f.hora_inicio)})</button>` : ""}`, {
    aoAbrir: (fl, fechar) => {
      const desenhar = () => {
        $("#lin", fl).innerHTML = linhas.map((l, i) => `<div class="linha-2" style="align-items:end">
          <div class="campo"><label>Horário</label><div class="entrada-campo"><input ${T} data-i="${i}" data-c="ini" value="${l.ini}"></div></div>
          <div class="campo"><label>Nota (opcional)</label><div class="entrada-campo"><input data-i="${i}" data-c="nota" value="${esc(l.nota)}" placeholder="Ex.: Procissão">
            ${linhas.length > 1 ? `<button class="link-btn" style="text-decoration:none" data-del="${i}" type="button" aria-label="Tirar">🗑️</button>` : ""}</div></div></div>`).join("");
        $$("[data-hora]", fl).forEach(UI.mascaraHora);
        $$("#lin input", fl).forEach((inp) => (inp.oninput = () => (linhas[+inp.dataset.i][inp.dataset.c] = inp.value)));
        $$("[data-del]", fl).forEach((b) => (b.onclick = () => { linhas.splice(+b.dataset.del, 1); desenhar(); }));
      };
      desenhar();
      $("#mais", fl).onclick = () => { linhas.push({ ini: "", nota: "" }); desenhar(); };
      $("#ok", fl).onclick = () => UI.carregando($("#ok", fl), async () => {
        $$("#lin input[data-c='ini']", fl).forEach((inp) => (linhas[+inp.dataset.i].ini = inp.value));
        const lidas = linhas.map((l) => ({ ini: UI.lerHora(l.ini), nota: l.nota.trim() }));
        if (lidas.some((l) => !l.ini)) return UI.aviso("Preencha todos os horários (ex.: 17:00).", "erro");
        try {
          await q(sb.from("festividade_ajustes").delete().eq("festividade_id", f.id).eq("data", dia));
          const igualPadrao = lidas.length === 1 && lidas[0].ini === f.hora_inicio.slice(0, 5) && !lidas[0].nota;
          if (!igualPadrao) await q(sb.from("festividade_ajustes").insert(lidas.map((l) => ({ festividade_id: f.id, data: dia, hora_inicio: l.ini, nota: l.nota || null }))));
          registrar("Dia da festa ajustado", `${f.titulo} · ${dataBonita(dia)}`);
          await carregarEtapa5(); fechar(); aoFim();
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
      const pd = $("#padrao", fl);
      if (pd) pd.onclick = async () => {
        try { await q(sb.from("festividade_ajustes").delete().eq("festividade_id", f.id).eq("data", dia)); await carregarEtapa5(); fechar(); aoFim(); }
        catch (e) { UI.aviso(e.message, "erro"); }
      };
    }
  });
}
