// Painel "Meu desempenho" da área do aluno: números, anel de progresso,
// calendário de estudo, áreas de conhecimento e progresso por curso.
// Tudo é calculado no navegador a partir do catálogo e das aulas concluídas.
import { esc, diasDeEstudo, marcarDiaManual, diaLocal, MIN_ESTUDO } from "./app.js";

const DIA = 86400000;
const seg = (d) => { const [m, s] = String(d || "0:0").split(":").map(Number); return (m || 0) * 60 + (s || 0); };
const horas = (s) => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h}h${m ? String(m).padStart(2, "0") : ""}` : `${m} min`; };
const inicioDia = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const CORES = { feita: "#e8740a", andamento: "#4e8bab", falta: "rgba(255,255,255,.08)" };

// Dias de estudo (calendário), carregados uma vez por carregarEstudo()
let ESTUDO = {};
export async function carregarEstudo() { ESTUDO = await diasDeEstudo(); }
const estudouDia = (k) => { const d = ESTUDO[k]; return !!d && (d.min >= MIN_ESTUDO || d.manual); };
const autoDia = (k) => { const d = ESTUDO[k]; return !!d && d.min >= MIN_ESTUDO; };
// Marca/desmarca à mão e redesenha a faixa da semana e o calendário do mês (se aberto)
let redesenhar = [];
async function alternarDia(k) {
  const d = ESTUDO[k] || { min: 0, manual: false };
  const novo = !d.manual;
  try {
    if (!ESTUDO.exemplo) await marcarDiaManual(k, novo);
    ESTUDO[k] = { ...d, manual: novo };
  } catch (e) { alert(e.message); return; }
  redesenhar.forEach((f) => f());
}

export function montarDesempenho(el, { cursos, historico, abertas }) {
  const datas = new Map(historico.map((h) => [h.aula, h.concluida_em ? new Date(h.concluida_em).getTime() : null]));
  const aulas = cursos.flatMap((c) => c.modulos.flatMap((m) => m.aulas.map((a) => ({ ...a, curso: c, area: m.area || m.titulo, s: seg(a.duracao) }))));
  if (!aulas.length) { el.hidden = true; return; }
  const feita = (a) => datas.has(a.id);
  const nFeitas = aulas.filter(feita).length;
  const nAndamento = aulas.filter((a) => !feita(a) && abertas.has(a.id)).length;
  const nFalta = aulas.length - nFeitas - nAndamento;
  const pct = Math.round((nFeitas / aulas.length) * 100);
  const sFeito = aulas.filter(feita).reduce((s, a) => s + a.s, 0), sTotal = aulas.reduce((s, a) => s + a.s, 0);
  const concluidos = cursos.filter((c) => c.modulos.every((m) => m.aulas.every(feita))).length;

  // semana atual x anterior
  const agora = Date.now();
  const tempos = [...datas.values()].filter(Boolean);
  const semana = tempos.filter((t) => t > agora - 7 * DIA).length, semanaAnt = tempos.filter((t) => t <= agora - 7 * DIA && t > agora - 14 * DIA).length;
  // dias seguidos com pelo menos uma aula concluída (até hoje ou ontem)

  const kpi = (t, v, sub, extra = "") => `<div class="dp-kpi ${extra}"><span>${t}</span><b>${v}</b><em>${sub}</em></div>`;
  const varSem = semanaAnt ? (semana === semanaAnt ? "igual à semana anterior" : semana > semanaAnt ? `▲ ${semana - semanaAnt} a mais que a semana anterior` : `▼ ${semanaAnt - semana} a menos que a semana anterior`) : semana ? "ótimo começo" : "nenhuma ainda";

  el.hidden = false;
  el.innerHTML = `
    <div class="secao-tit"><h2>Meu desempenho</h2>${historico.exemplo ? `<span class="mono dp-ex">números de exemplo</span>` : ""}</div>
    <div class="dp-kpis">
      ${kpi("Cursos ativos", cursos.length, concluidos ? `${concluidos} concluído${concluidos > 1 ? "s" : ""}` : "nenhum concluído ainda")}
      ${kpi("Aulas concluídas", `${nFeitas}<small>/${aulas.length}</small>`, `${nAndamento} em andamento`)}
      ${kpi("Horas estudadas", horas(sFeito), `de ${horas(sTotal)} de conteúdo`)}
      ${kpi("Nesta semana", `${semana}<small> aula${semana === 1 ? "" : "s"}</small>`, varSem, semana > semanaAnt ? "sobe" : "")}
    </div>

    <div class="dp-linha">
      <div class="dp-bloco dp-anel-box">
        <h3>Progresso geral</h3>
        ${anel(pct, [[nFeitas, CORES.feita], [nAndamento, CORES.andamento]], aulas.length)}
        <ul class="dp-leg">
          <li><i style="background:${CORES.feita}"></i>Concluídas<b>${nFeitas}</b></li>
          <li><i style="background:${CORES.andamento}"></i>Em andamento<b>${nAndamento}</b></li>
          <li><i style="background:rgba(255,255,255,.18)"></i>Não iniciadas<b>${nFalta}</b></li>
        </ul>
      </div>
      <div class="dp-bloco" id="dp-agenda"></div>
    </div>

    <div class="dp-linha">
      <div class="dp-bloco">
        <h3>Áreas de conhecimento <small>% concluído</small></h3>
        ${areas(aulas, feita)}
      </div>
      <div class="dp-bloco">
        <h3>Por curso</h3>
        <div class="dp-cursos">${cursos.map((c) => cursoLinha(c, feita, abertas)).join("")}</div>
      </div>
    </div>`;
  const caixa = el.querySelector("#dp-agenda");
  {
    // o calendário do mês fica escondido; abre pelo link "Ver calendário do mês" da faixa da semana
    const [l1, l2] = el.querySelectorAll(".dp-linha");
    const areasBox = l2.firstElementChild;
    l1.appendChild(areasBox); l1.classList.add("dp-meio");
    caixa.remove(); caixa.classList.add("dp-agenda-solta"); caixa.hidden = true;
    l2.classList.add("dp-so-um"); l2.after(caixa);
    abrirAgenda = () => {
      caixa.hidden = false; agenda(caixa, tempos);
      if (!redesenhar.includes(redesenharAgenda)) redesenhar.push(redesenharAgenda);
      caixa.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    redesenharAgenda = () => agenda(caixa, tempos);
  }
}

function anel(pct, partes, total) {
  const r = 52, C = 2 * Math.PI * r;
  let ini = 0;
  const arcos = partes.map(([n, cor]) => {
    const len = total ? (n / total) * C : 0;
    const a = len ? `<circle r="${r}" cx="70" cy="70" fill="none" stroke="${cor}" stroke-width="14" stroke-linecap="butt" stroke-dasharray="${Math.max(0, len - 2)} ${C}" stroke-dashoffset="${-ini}" transform="rotate(-90 70 70)"/>` : "";
    ini += len; return a;
  }).join("");
  return `<div class="dp-anel"><svg viewBox="0 0 140 140" role="img" aria-label="${pct}% concluído">
    <circle r="${r}" cx="70" cy="70" fill="none" stroke="${CORES.falta}" stroke-width="14"/>${arcos}</svg>
    <div><b>${pct}%</b><span>concluído</span></div></div>`;
}

// ── Calendário de estudo (mês a mês, com filtro de mês e ano) ──
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
let mesVisto = null;
let abrirAgenda = () => {}, redesenharAgenda = () => {};

function agenda(box, tempos) {
  const estudo = ESTUDO, exemplo = !!estudo.exemplo;
  const estudou = estudouDia, auto = autoDia;
  const hoje = diaLocal();
  // o X vermelho só aparece a partir do primeiro dia de atividade do aluno
  const chaves = Object.keys(estudo).filter((k) => /^\d{4}-/.test(k)).concat(tempos.map((t) => diaLocal(t)));
  const inicio = chaves.length ? chaves.sort()[0] : hoje;
  const agora = new Date();
  if (!mesVisto) mesVisto = { m: agora.getMonth(), a: agora.getFullYear() };
  const { m, a } = mesVisto;
  const anoIni = Number(inicio.slice(0, 4));
  const anos = []; for (let y = Math.min(anoIni, a); y <= agora.getFullYear(); y++) anos.push(y);

  const primeiro = new Date(a, m, 1), nDias = new Date(a, m + 1, 0).getDate();
  const vazio = (primeiro.getDay() + 6) % 7; // semana começa na segunda
  let cel = "", nEst = 0, nPass = 0, minMes = 0, seq = 0, maiorSeq = 0;
  for (let i = 0; i < vazio; i++) cel += `<span class="dp-dia vazio"></span>`;
  for (let d = 1; d <= nDias; d++) {
    const k = `${a}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const reg = estudo[k] || null;
    let cls = "futuro", ic = "", dica = "";
    if (k <= hoje && k >= inicio) nPass += 1;
    if (reg && typeof reg === "object") minMes += reg.min || 0;
    if (estudou(k)) {
      nEst += 1; seq += 1; maiorSeq = Math.max(maiorSeq, seq);
      cls = auto(k) ? "ok" : "ok manual"; ic = "✓";
      dica = auto(k) ? `${Math.round(reg.min)} min de aula · check-in automático` : `Marcado por você${reg.min ? ` · ${Math.round(reg.min)} min de aula` : ""}`;
    } else if (k > hoje) { cls = "futuro"; dica = ""; }
    else if (k === hoje) { cls = "hoje"; dica = `Hoje · ${reg && reg.min ? `${Math.round(reg.min)} de ${MIN_ESTUDO} min` : "ainda sem aula"}`; seq = seq; }
    else if (k < inicio) { cls = "antes"; dica = ""; seq = 0; }
    else { cls = "faltou"; ic = "✕"; dica = "Sem estudo neste dia"; seq = 0; }
    if (k === hoje) cls += " e-hoje";
    const clicavel = k <= hoje && !auto(k);
    cel += `<button type="button" class="dp-dia ${cls}" data-k="${k}" ${clicavel ? "" : "disabled"} title="${esc(dica + (clicavel ? (estudou(k) ? " · toque para desmarcar" : " · toque para marcar que estudou") : ""))}">
      <span class="n">${d}</span>${ic ? `<span class="ic">${ic}</span>` : ""}</button>`;
  }
  const pctMes = nPass ? Math.round((nEst / nPass) * 100) : 0;
  const h = Math.floor(minMes / 60), mm = Math.round(minMes % 60);

  box.innerHTML = `
    <h3>Calendário de estudo ${exemplo ? `<small>exemplo</small>` : ""}</h3>
    <div class="dp-agenda">
      <div class="dp-agenda-cal">
        <div class="dp-filtro">
          <button type="button" class="dp-nav" data-d="-1" aria-label="Mês anterior">‹</button>
          <select aria-label="Mês">${MESES.map((n, i) => `<option value="${i}" ${i === m ? "selected" : ""}>${n}</option>`).join("")}</select>
          <select aria-label="Ano">${anos.map((y) => `<option ${y === a ? "selected" : ""}>${y}</option>`).join("")}</select>
          <button type="button" class="dp-nav" data-d="1" aria-label="Próximo mês">›</button>
        </div>
        <div class="dp-semana"><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span><span>Dom</span></div>
        <div class="dp-mes">${cel}</div>
        <div class="dp-agenda-leg">
          <span><i class="ok">✓</i>Assistiu ${MIN_ESTUDO}+ min (automático)</span>
          <span><i class="ok manual">✓</i>Marcado por você</span>
          <span><i class="faltou">✕</i>Não estudou</span>
        </div>
        <p class="dp-dica">Toque num dia que já passou para marcar que estudou (por exemplo, lendo a apostila).</p>
      </div>
      <div class="dp-ritmo">
        <div><b>${nEst}</b><span>dias estudados em ${MESES[m].toLowerCase()}</span></div>
        <div><b>${pctMes}%</b><span>dos dias até hoje</span><i class="dp-barra"><i style="width:${pctMes}%"></i></i></div>
        <div><b>${maiorSeq}</b><span>maior sequência no mês</span></div>
        <div><b>${h ? `${h}h${String(mm).padStart(2, "0")}` : `${mm} min`}</b><span>de aula no mês</span></div>
      </div>
    </div>`;

  const ir = (nm, na) => {
    const lim = new Date(agora.getFullYear(), agora.getMonth(), 1);
    const alvo = new Date(na, nm, 1);
    if (alvo > lim) return;
    mesVisto = { m: alvo.getMonth(), a: alvo.getFullYear() }; agenda(box, tempos);
  };
  const [selM, selA] = box.querySelectorAll("select");
  selM.onchange = () => ir(Number(selM.value), Number(selA.value));
  selA.onchange = () => ir(Number(selM.value), Number(selA.value));
  box.querySelectorAll(".dp-nav").forEach((b) => (b.onclick = () => ir(m + Number(b.dataset.d), a)));
  box.querySelector(".dp-mes").addEventListener("click", (e) => {
    const b = e.target.closest(".dp-dia[data-k]:not([disabled])"); if (!b) return;
    alternarDia(b.dataset.k);
  });
}

function areas(aulas, feita) {
  const mapa = new Map();
  aulas.forEach((a) => { const x = mapa.get(a.area) || { n: 0, f: 0 }; x.n += 1; x.f += feita(a) ? 1 : 0; mapa.set(a.area, x); });
  const lista = [...mapa.entries()].map(([nome, x]) => ({ nome, pct: Math.round((x.f / x.n) * 100), f: x.f, n: x.n }));
  const barras = `<ul class="dp-areas">${lista.map((a) => `<li><span>${esc(a.nome)}</span><b>${a.pct}%</b><i style="--w:${Math.max(2, a.pct)}%"></i><small>${a.f} de ${a.n} aulas</small></li>`).join("")}</ul>`;
  if (lista.length < 3) return barras;
  const resumo = `<p class="dp-radar-nota">${lista.map((a) => `${esc(a.nome)}: ${a.f} de ${a.n} aulas`).join(" · ")}</p>`;
  // gráfico de radar
  const N = lista.length, cx = 200, cy = 140, R = 92;
  const pt = (i, f) => { const ang = -Math.PI / 2 + (i * 2 * Math.PI) / N; return [cx + Math.cos(ang) * R * f, cy + Math.sin(ang) * R * f]; };
  const poli = (f) => lista.map((_, i) => pt(i, f).join(",")).join(" ");
  const aneis = [0.25, 0.5, 0.75, 1].map((f) => `<polygon points="${poli(f)}"/>`).join("");
  const eixos = lista.map((_, i) => { const [x, y] = pt(i, 1); return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`; }).join("");
  const dados = lista.map((a, i) => pt(i, Math.max(0.03, a.pct / 100)).join(",")).join(" ");
  const pontos = lista.map((a, i) => { const [x, y] = pt(i, Math.max(0.03, a.pct / 100)); return `<circle cx="${x}" cy="${y}" r="3.5"/>`; }).join("");
  const rot = lista.map((a, i) => {
    const [x0, y0] = pt(i, 1.16); const x = x0, y = y0 < cy - R * 0.9 ? y0 - 14 : y0;
    const anc = Math.abs(x - cx) < 8 ? "middle" : x > cx ? "start" : "end";
    const linhas = [];
    a.nome.split(" ").forEach((w) => { const u = linhas[linhas.length - 1]; if (u && (u + " " + w).length <= 14) linhas[linhas.length - 1] = u + " " + w; else linhas.push(w); });
    const y1 = y - (linhas.length - 1) * 15 * (y < cy ? 1 : 0);
    return `<text x="${x}" y="${y1}" text-anchor="${anc}">${linhas.map((l, k) => `<tspan x="${x}" dy="${k ? 15 : 0}">${esc(l)}</tspan>`).join("")}<tspan x="${x}" dy="16" class="p">${a.pct}% · ${a.f}/${a.n}</tspan></text>`;
  }).join("");
  return `<div class="dp-radar"><svg viewBox="-10 -18 420 318" role="img" aria-label="Percentual concluído por área de conhecimento">
    <g class="grade">${aneis}${eixos}</g><polygon class="dado" points="${dados}"/><g class="pts">${pontos}</g><g class="rot">${rot}</g></svg></div>`;
}

function cursoLinha(c, feita, abertas) {
  const aulas = c.modulos.flatMap((m) => m.aulas);
  const f = aulas.filter(feita).length, pct = Math.round((f / aulas.length) * 100);
  const mods = c.modulos.map((m) => {
    const mf = m.aulas.filter(feita).length, ma = m.aulas.filter((a) => !feita(a) && abertas.has(a.id)).length;
    return `<div class="dp-mod" title="${esc(m.titulo)}: ${mf} de ${m.aulas.length} aulas">
      <span>${esc(m.titulo.replace(/^Módulo (\d+) · /, "M$1 · "))}</span>
      <div class="dp-seg">${m.aulas.map((a) => `<i class="${feita(a) ? "f" : abertas.has(a.id) ? "a" : ""}"></i>`).join("")}</div>
      <small>${mf}/${m.aulas.length}${ma ? ` · ${ma} em andamento` : ""}</small></div>`;
  }).join("");
  const r = 22, C = 2 * Math.PI * r;
  return `<div class="dp-curso">
    <div class="dp-curso-cab">
      <svg viewBox="0 0 56 56" class="dp-mini"><circle r="${r}" cx="28" cy="28" fill="none" stroke="${CORES.falta}" stroke-width="6"/><circle r="${r}" cx="28" cy="28" fill="none" stroke="${CORES.feita}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(pct / 100) * C} ${C}" transform="rotate(-90 28 28)"/><text x="28" y="32" text-anchor="middle">${pct}%</text></svg>
      <div><b>${esc(c.titulo)}</b><span>${f} de ${aulas.length} aulas · ${c.modulos.length} módulos</span></div>
    </div>${mods}</div>`;
}

// ── Modelo 2: faixa da semana (estilo app de academia) ──
function sequenciaAtual() {
  const ok = estudouDia;
  let t = Date.now(), n = 0;
  if (!ok(diaLocal(t))) t -= DIA; // hoje ainda pode acontecer
  while (ok(diaLocal(t))) { n += 1; t -= DIA; }
  return n;
}

export function montarSemana(el) {
  if (!redesenhar.includes(el.__redesenhar)) { el.__redesenhar = () => montarSemana(el); redesenhar.push(el.__redesenhar); }
  const estudo = ESTUDO, exemplo = !!estudo.exemplo;
  const ok = estudouDia;
  const hoje = diaLocal(), agora = new Date();
  const seg = new Date(agora); seg.setHours(12, 0, 0, 0); seg.setDate(seg.getDate() - ((seg.getDay() + 6) % 7));
  const dias = Array.from({ length: 7 }, (_, i) => { const d = new Date(seg); d.setDate(seg.getDate() + i); return { k: diaLocal(d.getTime()), n: d.getDate() }; });
  const nomes = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
  const mesK = hoje.slice(0, 7);
  const noMes = Object.keys(estudo).filter((k) => k.startsWith(mesK) && ok(k)).length;
  const seq = sequenciaAtual();
  const semana = dias.filter((d) => ok(d.k)).length;

  // dias seguidos estudados viram uma "pílula" única
  let bolas = "", i = 0;
  while (i < 7) {
    if (ok(dias[i].k)) {
      let j = i; while (j + 1 < 7 && ok(dias[j + 1].k)) j += 1;
      bolas += `<div class="sm-pilula" style="grid-column:${i + 1} / ${j + 2}">${dias.slice(i, j + 1).map((d) => `<button type="button" class="sm-ck ${estudo[d.k].min >= MIN_ESTUDO ? "" : "manual"}" data-k="${d.k}" title="${estudo[d.k].min >= MIN_ESTUDO ? `${Math.round(estudo[d.k].min)} min de aula` : "Marcado por você · toque para desmarcar"}" ${estudo[d.k].min >= MIN_ESTUDO ? "disabled" : ""}>✓</button>`).join("")}</div>`;
      i = j + 1;
    } else {
      const d = dias[i], fut = d.k > hoje;
      bolas += `<button type="button" class="sm-bola ${d.k === hoje ? "hoje" : ""} ${fut ? "fut" : ""}" data-k="${d.k}" ${fut ? "disabled" : ""} title="${fut ? "" : "Toque para marcar que estudou"}" style="grid-column:${i + 1}">${d.n}</button>`;
      i += 1;
    }
  }
  el.hidden = false;
  el.innerHTML = `<div class="sm-linha">
    <div class="sm-topo">
      <div class="sm-cont" title="Dias seguidos estudando"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.5 5 6 5 11a5 5 0 0 1-10 0c0-2.2 1-3.7 2.2-4.8.2 1.6 1 2.6 2 3.1C11 8.5 11 5 12 2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><b>${seq}</b><span>dia${seq === 1 ? "" : "s"}<br/>seguidos</span></div>
      <div class="sm-cont roxo" title="Dias estudados neste mês"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 12l3 3 5-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><b>${noMes}</b><span>check-ins<br/>no mês</span></div>
    </div>
    <div class="sm-card">
      <div class="sm-nomes">${dias.map((d, x) => `<span class="${ok(d.k) ? "ok" : ""}">${d.k === hoje ? "Hoje" : nomes[x]}</span>`).join("")}</div>
      <div class="sm-bolas">${bolas}</div>
      <p class="sm-rodape">${semana ? `${semana} dia${semana === 1 ? "" : "s"} de estudo nesta semana` : "Assista 5 minutos de aula para fazer o check-in de hoje"}${exemplo ? " · exemplo" : ""} · <button type="button" class="sm-link">Ver calendário do mês ›</button></p>
    </div></div>`;
  el.querySelector(".sm-link").onclick = () => abrirAgenda();
  el.querySelector(".sm-bolas").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-k]:not([disabled])"); if (!b) return;
    alternarDia(b.dataset.k);
  });
}
