/* =====================================================================
   PDF, IMAGEM E TEXTO DA ESCALA — visual da PASCOM
   Faixa preta com a logo, linhas por celebração (data, igreja, chegada,
   quem serve e quem posta). PDF em folhas A4; imagem numa peça só.
   Usado pelo app da equipe e pela coordenação.

   PDFEscala.abrir({ ano, mes, cels, config, destaque, rascunho, arquivo })
     cels: [{ data, hora_inicio, titulo, local, tipo: "missa"|"festa"|"evento", cor, chegada,
              servem: [{ nome, eu }], posta: { nome, eu, servindo } | null, com_postagem, pasta_url }]
   PDFEscala.texto({ ano, mes, cels, config })  →  texto pronto para o WhatsApp
   ===================================================================== */
const PDFEscala = (() => {
  const BASE = (document.currentScript?.src || "").replace(/js\/pdf\.js.*$/, "");   // raiz do app
  const carregar = (src) => new Promise((ok, erro) => {
    if (document.querySelector(`script[data-lib="${src}"]`)) return ok();
    const s = document.createElement("script");
    s.src = BASE + src; s.dataset.lib = src; s.onload = ok; s.onerror = () => erro(new Error("Não foi possível carregar " + src));
    document.head.append(s);
  });
  const bibliotecas = async () => { await carregar("vendor/html2canvas.min.js"); await carregar("vendor/jspdf.umd.min.js"); };

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DIAS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
  const DIAS_TXT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const hora = (t) => { const [h, m] = String(t).split(":"); return m === "00" ? `${+h}h` : `${+h}h${m}`; };

  // Imagem embutida (o desenho da página não aceita endereço de fora)
  async function embutir(url, padrao) {
    for (const u of [url, BASE + padrao]) {
      if (!u) continue;
      try {
        const b = await (await fetch(u, { mode: "cors" })).blob();
        return await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); });
      } catch (e) { /* tenta a próxima */ }
    }
    return "";
  }

  const ESTILO = `
    .pdfp { font-family: "Outfit", "Segoe UI", Roboto, Arial, sans-serif; color: #17171b; }
    .pdfp * { box-sizing: border-box; }
    .pdfp .pg { width: 794px; background: #fff; position: relative; overflow: hidden; }
    .pdfp .pg.a4 { height: 1123px; display: flex; flex-direction: column; }
    .pdfp .cab { background: #0e0e10; color: #fff; padding: 26px 34px 22px; display: flex; align-items: center; gap: 20px; position: relative; flex-shrink: 0; }
    .pdfp .cab::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 6px; background: #a33f48; }
    .pdfp .cab .logo { height: 86px; width: auto; max-width: 220px; object-fit: contain; }
    .pdfp .cab .t { flex: 1; }
    .pdfp .cab small { display: block; font-size: 13px; font-weight: 700; letter-spacing: .22em; color: #f07a84; }
    .pdfp .cab h1 { margin: 2px 0 0; font-size: 40px; font-weight: 700; line-height: 1; text-transform: uppercase; letter-spacing: .02em; }
    .pdfp .cab h1 span { color: #a7a7b0; font-weight: 500; }
    .pdfp .cab p { margin: 6px 0 0; font-size: 13px; color: #a7a7b0; }
    .pdfp .cab .brasao { height: 80px; width: auto; }
    .pdfp .faixa { display: flex; gap: 18px; justify-content: center; padding: 12px 34px; font-size: 12px; font-weight: 600; color: #62626c; flex-shrink: 0; }
    .pdfp .faixa b { color: #17171b; }
    .pdfp .corpo { padding: 0 34px; flex: 1; min-height: 0; overflow: hidden; }
    .pdfp .semana { margin: 10px 0 6px; font-size: 11.5px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: #a33f48; }
    .pdfp .linha { display: flex; align-items: stretch; border-radius: 14px; background: #f4f3f1; margin-bottom: 8px; overflow: hidden; break-inside: avoid; }
    .pdfp .linha.eu { border: 2.5px solid #0e0e10; }
    .pdfp .dt { width: 66px; flex-shrink: 0; background: #0e0e10; color: #fff; display: flex; align-items: center; justify-content: center; text-align: center; }
    .pdfp .linha.festa .dt, .pdfp .linha.evento .dt { background: #a33f48; }
    .pdfp .dt b { display: block; font-size: 24px; line-height: 26px; font-weight: 700; }
    .pdfp .dt small { display: block; font-size: 11px; line-height: 14px; font-weight: 700; color: #cfcfd6; letter-spacing: .08em; }
    .pdfp .cor { width: 6px; flex-shrink: 0; }
    .pdfp .info { flex: 1; min-width: 0; padding: 10px 14px; display: flex; gap: 14px; align-items: center; }
    .pdfp .onde { width: 230px; flex-shrink: 0; }
    .pdfp .onde b { display: block; font-size: 15px; font-weight: 700; line-height: 1.15; }
    .pdfp .onde small { display: block; font-size: 12px; color: #62626c; margin-top: 2px; }
    .pdfp .onde .chegar { display: block; margin-top: 3px; font-size: 12px; font-weight: 700; color: #8c3139; }
    .pdfp .selo { font-size: 11px; font-weight: 700; color: #a33f48; margin-left: 6px; letter-spacing: .06em; }
    .pdfp .quem { flex: 1; min-width: 0; font-size: 13.5px; line-height: 1.35; }
    .pdfp .quem .serve { font-weight: 600; }
    .pdfp .quem .posta { margin-top: 4px; font-size: 12.5px; color: #8c3139; font-weight: 600; }
    .pdfp .quem .eu { color: #a33f48; font-weight: 700; text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 3px; }
    .pdfp .quem .vazio { color: #a7a7b0; font-style: italic; font-weight: 500; }
    .pdfp .rod { display: flex; justify-content: space-between; align-items: center; padding: 12px 34px 18px; font-size: 11px; color: #62626c; border-top: 1px solid #e6e4e0; margin-top: 8px; flex-shrink: 0; }
    .pdfp .rod i { color: #a33f48; font-style: normal; }
    .pdfp .marca { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; }
    .pdfp .marca span { transform: rotate(-28deg); font-size: 120px; font-weight: 800; color: rgba(163,63,72,.09); letter-spacing: .1em; }
  `;

  // Segunda-feira da semana de uma data (para agrupar por semana)
  function inicioSemana(iso) { const d = new Date(iso + "T12:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
  const tituloSemana = (seg) => { const dom = new Date(seg); dom.setDate(seg.getDate() + 6); return `Semana de ${seg.getDate()}/${String(seg.getMonth() + 1).padStart(2, "0")} a ${dom.getDate()}/${String(dom.getMonth() + 1).padStart(2, "0")}`; };

  function linhaHTML(c) {
    const d = new Date(c.data + "T12:00");
    const temEu = c.servem.some((x) => x.eu) || c.posta?.eu;
    const nome = (x) => (x.eu ? `<span class="eu">★ ${esc(x.nome)}</span>` : esc(x.nome));
    const serve = c.servem.length ? c.servem.map(nome).join(" · ") : `<span class="vazio">a definir</span>`;
    let posta = "";
    if (c.com_postagem !== false) posta = `<div class="posta">📲 Posta: ${c.posta ? nome(c.posta) : `<span class="vazio">a definir</span>`}</div>`;
    return `<div class="linha ${c.tipo} ${temEu ? "eu" : ""}">
      <div class="dt"><div><b>${d.getDate()}</b><small>${DIAS[d.getDay()]}</small></div></div>
      <div class="cor" style="background:${esc(c.cor || "#a33f48")}"></div>
      <div class="info"><div class="onde"><b>${esc(c.titulo)}${c.tipo === "festa" ? `<span class="selo">FESTA</span>` : c.tipo === "evento" ? `<span class="selo">EVENTO</span>` : ""}</b>
          <small>${hora(c.hora_inicio)}${c.local ? " · " + esc(c.local) : ""}</small>
          ${c.chegada ? `<span class="chegar">🕐 Chegar ${esc(c.chegada)}</span>` : ""}</div>
        <div class="quem"><div class="serve">👥 ${serve}</div>${posta}</div></div>
    </div>`;
  }

  function cabecalho(o, img) {
    return `<div class="cab"><img class="logo" src="${img.logo}" alt="">
        <div class="t"><small>ESCALA ${esc((o.config?.nome_sistema || "PASCOM").toUpperCase())}</small>
          <h1>${esc(MESES[o.mes - 1])} <span>${o.ano}</span></h1>
          <p>${esc(o.config?.paroquia_nome || "Paróquia Nossa Senhora do Rosário")}</p></div>
        ${img.brasao ? `<img class="brasao" src="${img.brasao}" alt="">` : ""}</div>
      <div class="faixa"><span>👥 <b>Servem</b> na missa</span><span>📲 <b>Posta</b> no Instagram</span><span>🕐 <b>Chegar</b> no horário marcado</span>${o.destaque ? `<span>★ <b>${esc(o.destaque)}</b></span>` : ""}</div>`;
  }
  const rodape = (o, pg, total) => `<div class="rod"><span><i>✦</i> ${esc(o.config?.frase_rodape || "")}</span>
    <span>${total > 1 ? `Página ${pg} de ${total} · ` : ""}Gerado em ${new Date().toLocaleDateString("pt-BR")}</span></div>`;
  const marcaRascunho = (o) => (o.rascunho ? `<div class="marca"><span>RASCUNHO</span></div>` : "");

  // Monta os blocos (título da semana + linhas) na ordem
  function blocos(o) {
    const lista = []; let semana = "";
    for (const c of o.cels) {
      const s = tituloSemana(inicioSemana(c.data));
      if (s !== semana) { semana = s; lista.push(`<div class="semana">${s}</div>`); }
      lista.push(linhaHTML(c));
    }
    return lista;
  }

  // Páginas A4: vai enchendo e quebra quando passa do fim
  function paginar(caixa, o, img) {
    const paginas = [];
    let pg, corpo;
    const nova = () => {
      pg = document.createElement("div");
      pg.className = "pg a4";
      pg.innerHTML = `${paginas.length ? "" : cabecalho(o, img)}<div class="corpo" style="${paginas.length ? "padding-top:26px" : ""}"></div>${rodape(o, 0, 0)}${marcaRascunho(o)}`;
      caixa.append(pg); paginas.push(pg); corpo = pg.querySelector(".corpo");
    };
    nova();
    let ultimaSemana = null;
    for (const html of blocos(o)) {
      const t = document.createElement("div"); t.innerHTML = html; const el = t.firstElementChild;
      corpo.append(el);
      if (el.offsetTop + el.offsetHeight > corpo.offsetTop + corpo.clientHeight) {
        el.remove(); nova();
        if (!el.classList.contains("semana") && ultimaSemana) corpo.insertAdjacentHTML("beforeend", ultimaSemana.replace("</div>", " (continua)</div>"));
        corpo.append(el);
      }
      if (el.classList.contains("semana")) ultimaSemana = el.outerHTML;
    }
    paginas.forEach((p, i) => (p.querySelector(".rod").outerHTML = rodape(o, i + 1, paginas.length)));
    return paginas;
  }

  function continuo(caixa, o, img) {
    const pg = document.createElement("div");
    pg.className = "pg";
    pg.innerHTML = `${cabecalho(o, img)}<div class="corpo">${blocos(o).join("")}</div>${rodape(o, 1, 1)}${marcaRascunho(o)}`;
    caixa.append(pg);
    return pg;
  }

  function montarCaixa() {
    const caixa = document.createElement("div");
    caixa.className = "pdfp";
    caixa.style.cssText = "position:absolute;left:-10000px;top:0;z-index:-1;width:794px;";
    caixa.innerHTML = `<style>${ESTILO}</style>`;
    document.body.append(caixa);
    return caixa;
  }
  const foto = (el) => window.html2canvas(el, {
    scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false,
    width: el.offsetWidth, height: el.offsetHeight, windowWidth: 794, windowHeight: el.offsetHeight, scrollX: 0, scrollY: 0
  });
  const imagens = async (o) => ({
    logo: await embutir(o.config?.logo_url, "icons/logo-pascom.png"),
    brasao: await embutir(o.config?.paroquia_logo_url, "icons/brasao.png")
  });

  async function gerarPDF(o) {
    await bibliotecas();
    const img = await imagens(o);
    const caixa = montarCaixa();
    try {
      await document.fonts?.ready;
      const paginas = paginar(caixa, o, img);
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
      for (let i = 0; i < paginas.length; i++) {
        const cv = await foto(paginas[i]);
        if (i) pdf.addPage();
        pdf.addImage(cv.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 210, 297);
      }
      return pdf.output("blob");
    } finally { caixa.remove(); }
  }

  async function gerarPNG(o) {
    await bibliotecas();
    const img = await imagens(o);
    const caixa = montarCaixa();
    try {
      await document.fonts?.ready;
      const cv = await foto(continuo(caixa, o, img));
      return await new Promise((ok) => cv.toBlob(ok, "image/png"));
    } finally { caixa.remove(); }
  }

  // Texto para o grupo (no WhatsApp, *asteriscos* viram negrito)
  function texto(o) {
    const linhas = [`📸 *ESCALA ${(o.config?.nome_sistema || "PASCOM").toUpperCase()} – ${MESES[o.mes - 1].toUpperCase()}/${o.ano}*`, ""];
    for (const c of o.cels) {
      const d = new Date(c.data + "T12:00");
      linhas.push(`${c.tipo === "festa" ? "🎉" : c.tipo === "evento" ? "⭐" : "⛪"} *${c.titulo}*`);
      linhas.push(`📅 ${DIAS_TXT[d.getDay()]}, ${c.data.slice(8)}/${c.data.slice(5, 7)} · ${hora(c.hora_inicio)}${c.chegada ? ` (chegar ${c.chegada})` : ""}`);
      linhas.push(`👥 ${c.servem.length ? c.servem.map((x) => x.nome).join(" · ") : "_a definir_"}`);
      if (c.com_postagem !== false) linhas.push(`📲 Posta: ${c.posta ? c.posta.nome : "_a definir_"}`);
      if (c.pasta_url) linhas.push(`📁 Pasta: ${c.pasta_url}`);
      linhas.push("");
    }
    if (o.config?.frase_rodape) linhas.push(`✦ ${o.config.frase_rodape}`);
    return linhas.join("\n").trim();
  }

  // Baixa o arquivo (ou abre o "compartilhar" do celular)
  async function entregar(blob, nome, compartilhar) {
    const arquivo = new File([blob], nome, { type: blob.type });
    if (compartilhar && navigator.canShare && navigator.canShare({ files: [arquivo] })) {
      try { await navigator.share({ files: [arquivo], title: nome }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = nome; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  // Janela com as opções: PDF, imagem ou texto
  function abrir(o) {
    const podeCompartilhar = !!(navigator.canShare && navigator.share);
    const base = o.arquivo || "Escala";
    const nomeMes = MESES[o.mes - 1];
    UI.folha(`<h3>Escala de ${nomeMes} 📄</h3><p class="sub">${o.cels.length} celebrações${o.rascunho ? " · <b>rascunho</b>" : ""}</p>
      <div class="opcoes">
        <button class="opcao" data-f="png"><span style="font-size:24px">🖼️</span><span><b>Imagem</b><small>Para mandar no grupo do WhatsApp</small></span></button>
        <button class="opcao" data-f="pdf"><span style="font-size:24px">📄</span><span><b>PDF</b><small>Para imprimir ou guardar (folha A4)</small></span></button>
        <button class="opcao" data-f="txt"><span style="font-size:24px">📋</span><span><b>Texto</b><small>Do jeito que vocês já mandam no grupo</small></span></button>
      </div>
      ${podeCompartilhar ? `<label class="item" style="cursor:pointer;margin-top:6px"><span class="ico">📤</span><span class="txt"><b>Compartilhar direto</b><small>Abre o WhatsApp e outros apps em vez de só baixar</small></span>
        <span class="switch"><input type="checkbox" id="comp" checked><span></span></span></label>` : ""}`, {
      aoAbrir: (f, fechar) => $$("[data-f]", f).forEach((b) => (b.onclick = () => {
        if (b.dataset.f === "txt") { fechar(); return mostrarTexto(texto(o)); }
        UI.carregando(b, async () => {
          const compartilhar = !!$("#comp", f)?.checked;
          try {
            const blob = b.dataset.f === "pdf" ? await gerarPDF(o) : await gerarPNG(o);
            await entregar(blob, `${base}.${b.dataset.f}`, compartilhar);
            fechar();
          } catch (e) { console.error(e); UI.aviso("Não deu para gerar: " + e.message, "erro"); }
        });
      }))
    });
  }

  function mostrarTexto(t) {
    UI.folha(`<h3>Escala em texto 📋</h3><p class="sub">Pronto para colar no grupo. No WhatsApp, os *asteriscos* viram negrito.</p>
      <div class="entrada-campo" style="padding:10px 12px"><textarea id="tx" readonly style="min-height:300px;font-size:13.5px;width:100%">${esc(t)}</textarea></div>
      <div class="acoes"><button class="btn btn-claro" id="cp">📋 Copiar</button><button class="btn btn-verde" id="wa">💬 WhatsApp</button></div>`, {
      aoAbrir: (f) => {
        $("#cp", f).onclick = async () => { try { await navigator.clipboard.writeText(t); UI.aviso("Copiado! Cole no grupo.", "ok"); } catch (e) { $("#tx", f).select(); UI.aviso("Segure no texto e copie.", "erro"); } };
        $("#wa", f).onclick = async () => {
          if (navigator.share) { try { await navigator.share({ text: t }); return; } catch (e) { if (e.name === "AbortError") return; } }
          window.open(`https://wa.me/?text=${encodeURIComponent(t)}`, "_blank");
        };
      }
    });
  }

  // Cartão de aniversário (imagem quadrada para o grupo)
  async function cartaoAniversario({ nome, foto, config }) {
    await bibliotecas();
    const logo = await embutir(config?.logo_url, "icons/logo-pascom.png");
    const brasao = await embutir(config?.paroquia_logo_url, "icons/brasao.png");
    const fotoDados = foto ? await embutir(foto, "") : "";
    const ini = String(nome || "?").trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
    const caixa = montarCaixa();
    const el = document.createElement("div");
    el.style.cssText = "width:540px;height:540px;position:relative;overflow:hidden;background:#0e0e10;color:#fff;text-align:center;font-family:'Outfit','Segoe UI',Roboto,Arial,sans-serif;";
    el.innerHTML = `
      <div style="position:absolute;left:0;right:0;top:0;height:8px;background:#a33f48"></div>
      <div style="position:absolute;right:-110px;top:-110px;width:300px;height:300px;border-radius:50%;background:#a33f48;opacity:.25"></div>
      <div style="position:absolute;left:-80px;bottom:-120px;width:260px;height:260px;border-radius:50%;background:#a33f48;opacity:.18"></div>
      ${logo ? `<img src="${logo}" style="position:relative;display:block;margin:24px auto 0;height:54px;width:auto;max-width:240px;object-fit:contain">` : ""}
      <div style="position:relative;margin:18px auto 0;width:216px;height:216px;border-radius:50%;padding:6px;background:#a33f48">
        <div style="width:100%;height:100%;border-radius:50%;border:5px solid #0e0e10;${fotoDados ? `background:url('${fotoDados}') center/cover` : "background:#2a2a30"};font-size:74px;font-weight:700;line-height:194px;color:#fff">${fotoDados ? "" : esc(ini)}</div></div>
      <div style="position:relative;margin-top:18px;font-size:16px;font-weight:700;letter-spacing:.3em;color:#f07a84">FELIZ ANIVERSÁRIO</div>
      <div style="position:relative;margin:6px 30px 0;font-size:${String(nome).length > 22 ? 32 : String(nome).length > 14 ? 40 : 48}px;font-weight:700;line-height:1.08">${esc(nome)}</div>
      <div style="position:absolute;left:0;right:0;bottom:18px;display:flex;align-items:center;justify-content:center;gap:10px">
        ${brasao ? `<img src="${brasao}" style="height:40px;width:auto;display:block">` : ""}
        <span style="font-size:13px;color:#b9b9c2;letter-spacing:.02em">${esc(config?.paroquia_nome || "Paróquia Nossa Senhora do Rosário")}</span>
      </div>`;
    caixa.append(el);
    try {
      await document.fonts?.ready;
      const cv = await window.html2canvas(el, { scale: 2, useCORS: true, logging: false, backgroundColor: "#0e0e10", width: 540, height: 540, windowWidth: 540, windowHeight: 540 });
      return await new Promise((ok) => cv.toBlob(ok, "image/png"));
    } finally { caixa.remove(); }
  }

  return { abrir, gerarPDF, gerarPNG, texto, entregar, embutir, bibliotecas, montarCaixa, cartaoAniversario };
})();
