/* =====================================================================
   GERADOR DE ESCALA — PASCOM
   Monta as celebrações do mês e escolhe, em cada uma:
     1) QUEM SERVE (a quantidade de vagas do horário)
     2) QUEM POSTA (uma pessoa com o selo 📲 Insta)
   Não fala com o banco: recebe os dados e devolve o plano.

   Regras de quem serve:
   • Missas fixas do mês (toda semana ou "1ª sexta do mês" etc.), menos as exceções.
   • Festa que COMEÇA no mês entra inteira (mesmo os dias do mês seguinte).
     Dias de festa já gerados num mês anterior não são gerados de novo.
   • Durante a festa, as missas fixas das outras igrejas não entram
     (a não ser as marcadas como "continuam durante a festa").
   • Pontos: quem está há mais tempo sem servir vem primeiro; "prefiro" e "posso"
     ganham pontos; quem já serviu no mês perde muito; evita a mesma igreja seguida;
     quem vem faltando perde um pouco.
   • Ninguém serve duas vezes no mesmo dia. Respeita o limite do mês
     (só passa se não houver mais ninguém, e avisa).
   • Quem marcou "não posso" numa festa não entra nela. Inativo não entra.

   Regras de quem posta (só nas celebrações com "precisa de postagem"):
   • Se alguém que está servindo tem o selo 📲, ELE MESMO posta
     (se forem dois, posta quem postou há mais tempo).
   • Se ninguém que serve tem o selo, escolhe alguém com o selo pelo rodízio
     de postagem: quem postou há mais tempo e menos vezes no mês, dentro do limite.

   Alocações TRAVADAS (das duas funções) são mantidas ao gerar de novo.
   ===================================================================== */
const Gerador = (() => {
  const DIA = 864e5;
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const dataLocal = (s) => new Date(s + "T12:00:00");
  const hhmm = (t) => (t ? String(t).slice(0, 5) : null);
  const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const dm = (data) => `${data.slice(8)}/${data.slice(5, 7)}`;

  function horarioNoDia(h, d) {
    if (d.getDay() !== h.dia_semana) return false;
    const s = h.semanas;
    if (!s || !s.length) return true;
    const semana = Math.ceil(d.getDate() / 7);
    const x = new Date(d); x.setDate(d.getDate() + 7);
    return s.includes(semana) || (s.includes(-1) && x.getMonth() !== d.getMonth());
  }

  /* ------------------------------------------------------------------
     1) CELEBRAÇÕES DO MÊS
     dados: { igrejas (com horarios), excecoes, festividades, ajustes,
              festaDiasJaGerados: Set("festaId|aaaa-mm-dd") }
     ------------------------------------------------------------------ */
  function celebracoesDoMes(ano, mes, dados) {
    const ini = new Date(ano, mes - 1, 1, 12), fim = new Date(ano, mes, 0, 12);
    const inicioISO = iso(ini), fimISO = iso(fim);
    const exc = new Set((dados.excecoes || []).map((x) => `${x.horario_id}|${x.data}`));
    const festas = dados.festividades || [];
    const jaGerados = dados.festaDiasJaGerados || new Set();
    const ajustes = dados.ajustes || [];
    const lista = [];
    const festasNoDia = (dISO) => festas.filter((f) => f.data_inicio <= dISO && dISO <= f.data_fim);

    // Missas fixas
    for (let d = new Date(ini); d <= fim; d = new Date(d.getTime() + DIA)) {
      const dISO = iso(d);
      const ativas = festasNoDia(dISO);
      for (const ig of dados.igrejas || []) {
        if (!ig.ativa) continue;
        if (ativas.length && !ativas.every((f) => (f.igrejas_mantidas || []).includes(ig.id))) continue;
        for (const h of ig.horarios || []) {
          if (!h.ativo || !horarioNoDia(h, d) || exc.has(`${h.id}|${dISO}`)) continue;
          lista.push({
            chave: `h|${h.id}|${dISO}`, data: dISO, hora_inicio: hhmm(h.hora_inicio), hora_fim: hhmm(h.hora_fim),
            titulo: ig.nome, local: ig.endereco || null, igreja_id: ig.id, horario_id: h.id, festividade_id: null,
            vagas: h.vagas ?? 1, com_postagem: h.com_postagem !== false, chegada_min: ig.chegada_min ?? null
          });
        }
      }
    }

    // Festas
    for (const f of festas) {
      const comecaNoMes = f.data_inicio >= inicioISO && f.data_inicio <= fimISO;
      const continuaNoMes = f.data_inicio < inicioISO && f.data_fim >= inicioISO;
      if (!comecaNoMes && !continuaNoMes) continue;
      const ig = (dados.igrejas || []).find((i) => i.id === f.igreja_id);
      for (let d = dataLocal(f.data_inicio); iso(d) <= f.data_fim; d = new Date(d.getTime() + DIA)) {
        const dISO = iso(d);
        if (continuaNoMes && (dISO < inicioISO || dISO > fimISO)) continue;
        if (jaGerados.has(`${f.id}|${dISO}`)) continue;
        const doDia = ajustes.filter((a) => a.festividade_id === f.id && a.data === dISO);
        const horarios = doDia.length ? doDia.map((a) => ({ ini: a.hora_inicio, fim: a.hora_fim, nota: a.nota }))
                                      : [{ ini: f.hora_inicio, fim: f.hora_fim, nota: null }];
        for (const hr of horarios) lista.push({
          chave: `f|${f.id}|${dISO}|${hhmm(hr.ini)}`, data: dISO, hora_inicio: hhmm(hr.ini), hora_fim: hhmm(hr.fim),
          titulo: f.titulo, local: hr.nota || null, igreja_id: f.igreja_id, horario_id: null, festividade_id: f.id,
          vagas: f.vagas ?? 1, com_postagem: f.com_postagem !== false, chegada_min: f.chegada_min ?? ig?.chegada_min ?? null
        });
      }
    }
    return lista.sort((a, b) => (a.data + a.hora_inicio).localeCompare(b.data + b.hora_inicio));
  }

  /* ------------------------------------------------------------------
     2) ESCOLHER AS PESSOAS
     dados: { membros, disp, festaInd, historico [{membro_id, data, igreja_id, funcao, presenca, naoConfirmado}],
              igrejas, limite, limitePostagem, prioridade: Set(membro_id),
              travadas: { [chave]: [{ funcao, membro_id }] },
              extras: [{ data, membro_id, funcao }]   (eventos do mês já escolhidos à mão),
              vagas: { [chave]: número }               (vagas mudadas à mão num dia) }
     ------------------------------------------------------------------ */
  function escalar(celebracoes, dados, { aleatorio = Math.random } = {}) {
    const limite = dados.limite || 2;
    const limitePost = dados.limitePostagem || 4;
    const nivelVal = { prefere: 2, pode: 1 };
    const pessoas = (dados.membros || []).map((m) => ({ m, id: m.id, nome: m.apelido, ativo: m.ativo !== false, insta: !!m.insta }));
    const porId = Object.fromEntries(pessoas.map((p) => [p.id, p]));

    for (const p of pessoas) {
      p.disp = {}; p.marcou = false; p.prefereIgreja = new Set();
      for (const d of dados.disp || []) {
        if (d.membro_id !== p.id || !d.horario_id) continue;
        p.marcou = true;
        if ((nivelVal[d.nivel] || 0) > (nivelVal[p.disp[d.horario_id]] || 0)) p.disp[d.horario_id] = d.nivel;
        if (d.nivel === "prefere") {
          const ig = (dados.igrejas || []).find((i) => (i.horarios || []).some((h) => h.id === d.horario_id));
          if (ig) p.prefereIgreja.add(ig.id);
        }
      }
      p.foraDaFesta = new Set((dados.festaInd || []).filter((x) => x.membro_id === p.id).map((x) => x.festividade_id));
      const hist = (dados.historico || []).filter((s) => s.membro_id === p.id).sort((a, b) => b.data.localeCompare(a.data));
      const serviu = hist.filter((s) => (s.funcao || "serve") === "serve");
      const postou = hist.filter((s) => s.funcao === "posta");
      p.ultima = serviu[0]?.data || null;
      p.ultimaIgreja = serviu[0]?.igreja_id || null;
      p.ultimaPost = postou[0]?.data || null;
      p.faltasSeguidas = 0;
      for (const s of serviu) { if (s.presenca === true) break; if (s.presenca === false || s.naoConfirmado) p.faltasSeguidas++; }
      p.serveMes = {}; p.postaMes = {}; p.dias = new Set();
      p.prioridade = (dados.prioridade || new Set()).has(p.id);
    }
    const somar = (obj, data) => { const k = data.slice(0, 7); obj[k] = (obj[k] || 0) + 1; };
    const noMes = (obj, data) => obj[data.slice(0, 7)] || 0;
    const marcarServe = (p, c) => { somar(p.serveMes, c.data); p.dias.add(c.data); if (!p.ultima || c.data >= p.ultima) { p.ultima = c.data; p.ultimaIgreja = c.igreja_id; } };
    const marcarPosta = (p, c) => { somar(p.postaMes, c.data); if (!p.ultimaPost || c.data >= p.ultimaPost) p.ultimaPost = c.data; };

    // Eventos já escolhidos à mão contam no rodízio
    for (const e of dados.extras || []) {
      const p = porId[e.membro_id]; if (!p) continue;
      if ((e.funcao || "serve") === "posta") marcarPosta(p, e); else marcarServe(p, e);
    }

    const resultado = celebracoes.map((c) => ({ ...c, vagas: (dados.vagas || {})[c.chave] ?? c.vagas, alocacoes: [] }));
    // Travadas ficam
    for (const c of resultado) {
      for (const t of (dados.travadas || {})[c.chave] || []) {
        const funcao = t.funcao || "serve";
        c.alocacoes.push({ funcao, membro_id: t.membro_id, travado: true });
        const p = porId[t.membro_id];
        if (p) funcao === "posta" ? marcarPosta(p, c) : marcarServe(p, c);
      }
    }

    const dias = (a, b) => Math.round((dataLocal(a) - dataLocal(b)) / DIA);
    const avisos = [];
    const passaramServe = new Set(), passaramPosta = new Set();

    for (const c of resultado) {
      // ---------- 1) quem serve ----------
      let falta = c.vagas - c.alocacoes.filter((a) => a.funcao === "serve").length;
      while (falta > 0) {
        const pontos = (p, relaxar) => {
          if (!p.ativo || p.dias.has(c.data)) return null;
          if (c.festividade_id && p.foraDaFesta.has(c.festividade_id)) return null;
          let nivel = null;
          if (c.horario_id) {
            nivel = p.disp[c.horario_id] || null;
            if (p.marcou && !nivel) return null;                    // marcou outros horários e não este
          } else if (c.festividade_id) {
            nivel = c.igreja_id && p.prefereIgreja.has(c.igreja_id) ? "prefere" : "pode";
          }
          const vezes = noMes(p.serveMes, c.data);
          if (!relaxar && vezes >= limite) return null;
          let pt = p.ultima ? Math.min(120, Math.max(0, dias(c.data, p.ultima))) : 150;
          if (nivel === "prefere") pt += 25; else if (nivel === "pode") pt += 10;
          pt -= 60 * vezes;
          if (p.ultimaIgreja && p.ultimaIgreja === c.igreja_id) pt -= 15;
          pt -= 4 * Math.min(p.faltasSeguidas, 5);
          if (relaxar && vezes >= limite) pt -= 200;
          if (p.prioridade) pt += 80;
          return pt + aleatorio() * 3;
        };
        let melhor = null, melhorP = -Infinity, relaxou = false;
        for (const relaxar of [false, true]) {
          for (const p of pessoas) { const v = pontos(p, relaxar); if (v !== null && v > melhorP) { melhor = p; melhorP = v; } }
          if (melhor) { relaxou = relaxar && noMes(melhor.serveMes, c.data) >= limite; break; }
        }
        if (!melhor) { avisos.push({ tipo: "vaga", texto: `${c.titulo} · ${dm(c.data)} ${c.hora_inicio}: falta${falta > 1 ? "m" : ""} ${falta} pessoa(s) para servir` }); break; }
        if (relaxou) passaramServe.add(melhor.id + "|" + c.data.slice(0, 7));
        c.alocacoes.push({ funcao: "serve", membro_id: melhor.id, travado: false });
        marcarServe(melhor, c);
        falta--;
      }

      // ---------- 2) quem posta ----------
      if (!c.com_postagem || c.alocacoes.some((a) => a.funcao === "posta")) continue;
      const servindo = c.alocacoes.filter((a) => a.funcao === "serve").map((a) => porId[a.membro_id]).filter((p) => p && p.insta);
      const ptPost = (p) => (p.ultimaPost ? Math.min(120, Math.max(0, dias(c.data, p.ultimaPost))) : 150) - 50 * noMes(p.postaMes, c.data) + aleatorio() * 3;
      let quem = null;
      if (servindo.length) {
        quem = servindo.sort((a, b) => ptPost(b) - ptPost(a))[0];        // quem serve e tem o selo: ele mesmo posta
      } else {
        let melhorP = -Infinity, relaxou = false;
        for (const relaxar of [false, true]) {
          for (const p of pessoas) {
            if (!p.ativo || !p.insta) continue;
            const vezes = noMes(p.postaMes, c.data);
            if (!relaxar && vezes >= limitePost) continue;
            let v = ptPost(p);
            if (p.dias.has(c.data)) v -= 10;                              // já serve em outra missa no mesmo dia
            if (relaxar) v -= 200;
            if (v > melhorP) { quem = p; melhorP = v; }
          }
          if (quem) { relaxou = relaxar; break; }
        }
        if (quem && relaxou) passaramPosta.add(quem.id + "|" + c.data.slice(0, 7));
      }
      if (!quem) { avisos.push({ tipo: "vaga", texto: `${c.titulo} · ${dm(c.data)} ${c.hora_inicio}: ninguém com o selo 📲 para postar` }); continue; }
      c.alocacoes.push({ funcao: "posta", membro_id: quem.id, travado: false });
      marcarPosta(quem, c);
    }

    for (const k of passaramServe) {
      const [id, ym] = k.split("|"); const p = porId[id];
      avisos.push({ tipo: "limite", texto: `${p.nome}: serve ${p.serveMes[ym]} vezes em ${MES[+ym.slice(5) - 1]} (limite ${limite}). Faltou gente disponível.` });
    }
    for (const k of passaramPosta) {
      const [id, ym] = k.split("|"); const p = porId[id];
      avisos.push({ tipo: "limite", texto: `${p.nome}: posta ${p.postaMes[ym]} vezes em ${MES[+ym.slice(5) - 1]} (limite ${limitePost}). Faltou gente com o selo 📲.` });
    }
    const mesGerado = celebracoes.length ? celebracoes[0].data.slice(0, 7) : "";
    const semServir = pessoas.filter((p) => p.ativo && !p.serveMes[mesGerado]).map((p) => p.nome);
    return { celebracoes: resultado, avisos, semServir };
  }

  return { celebracoesDoMes, escalar, horarioNoDia, iso };
})();
if (typeof module !== "undefined") module.exports = Gerador;
