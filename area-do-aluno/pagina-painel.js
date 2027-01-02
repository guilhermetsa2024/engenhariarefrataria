import { MODO_DEMO, avisoDemo, exigirLogin, souAdmin, sair, minhasMatriculas, historicoAulas, aulasAbertas, ultimaAula, ultimoAcesso, linkDoMaterial, esc, iniciais } from "./app.js";
import { CATALOGO, acharCurso, aulasDoCurso } from "./catalogo.js";
import { CONFIG } from "./config.js";
import { montarDesempenho, montarSemana, carregarEstudo } from "./painel-desempenho.js";

document.getElementById("demo").innerHTML = avisoDemo();
const u = await exigirLogin();
const pn = u.nome.split(" ")[0];
document.getElementById("ola").textContent = `Olá, ${pn.charAt(0).toUpperCase() + pn.slice(1)}!`;
document.getElementById("avatar").textContent = iniciais(u.nome);
document.getElementById("sair").onclick = async () => { await sair(); location.replace("index.html"); };

const [mats, historico] = await Promise.all([minhasMatriculas(), historicoAulas(), carregarEstudo()]);
const feitas = new Set(historico.map((h) => h.aula));
const matDe = (slug) => (mats === null ? { curso: slug, expira_em: null } : mats.find((m) => m.curso === slug) || null);
const liberado = (c) => !!matDe(c.slug);
const fmtData = (iso) => new Date(iso).toLocaleDateString("pt-BR");
const diasAte = (iso) => Math.ceil((new Date(iso) - new Date()) / 86400000);

function progresso(c) {
  const aulas = aulasDoCurso(c);
  const n = aulas.filter((a) => feitas.has(a.id)).length;
  const proxima = aulas.find((a) => !feitas.has(a.id)) || null;
  return { aulas, n, total: aulas.length, pct: Math.round((n / aulas.length) * 100), proxima };
}
// quando cada aula foi concluída (para saber o curso mexido mais recentemente)
const quando = new Map(historico.map((h) => [h.aula, h.concluida_em ? new Date(h.concluida_em).getTime() : 0]));
function situacao(c) {
  const p = progresso(c);
  if (p.pct === 100) return "concluido";
  return p.n > 0 || ultimaAula(c.slug) ? "andamento" : "nao";
}
function ultimaAtividade(c) {
  let t = Math.max(0, ...aulasDoCurso(c).map((a) => quando.get(a.id) || 0));
  const ult = ultimoAcesso();
  if (ult && ult.curso === c.slug && ult.em) t = Math.max(t, new Date(ult.em).getTime());
  return t;
}
function concluidoEm(c) {
  const t = Math.max(0, ...aulasDoCurso(c).map((a) => quando.get(a.id) || 0));
  return t ? fmtData(new Date(t).toISOString()) : null;
}
const linkAula = (c, aulaId) => `curso.html?c=${encodeURIComponent(c.slug)}${aulaId ? "&a=" + encodeURIComponent(aulaId) : ""}`;

const meus = CATALOGO.filter(liberado), outros = CATALOGO.filter((c) => !liberado(c));

// ── Continue de onde parou ──
(function continuar() {
  const el = document.getElementById("continuar");
  if (!meus.length) return;
  const ult = ultimoAcesso();
  let curso = ult && meus.find((c) => c.slug === ult.curso);
  let aula = curso && aulasDoCurso(curso).find((a) => a.id === ult.aula);
  // sem histórico: sugere a próxima aula do primeiro curso não concluído
  if (!aula) {
    curso = meus.filter((c) => situacao(c) === "andamento").sort((x, y) => ultimaAtividade(y) - ultimaAtividade(x))[0]
      || meus.find((c) => progresso(c).pct < 100) || meus[0];
    aula = progresso(curso).proxima || aulasDoCurso(curso)[0];
  }
  const p = progresso(curso);
  const modulo = curso.modulos.find((m) => m.aulas.some((a) => a.id === aula.id));
  const comecou = p.n > 0 || (ult && ult.curso === curso.slug);
  const outros = meus.filter((c) => c.slug !== curso.slug && situacao(c) === "andamento")
    .sort((x, y) => ultimaAtividade(y) - ultimaAtividade(x)).slice(0, 3);
  el.hidden = false;
  el.innerHTML = `<div class="continuar">
    <div class="cont-capa" style="background:${esc(curso.capa)}"><span>▶</span></div>
    <div class="cont-txt">
      <div class="eyebrow">${comecou ? "Continue de onde parou" : "Comece por aqui"}</div>
      <h2>${esc(aula.titulo)}</h2>
      <p>${esc(curso.titulo)} · ${esc(modulo ? modulo.titulo : "")}</p>
      <div class="barra"><i style="width:${p.pct}%"></i></div>
      <div class="barra-txt"><span>${p.n} de ${p.total} aulas concluídas</span><span>${p.pct}%</span></div>
    </div>
    <a class="btn" href="${linkAula(curso, aula.id)}">${comecou ? "Continuar aula" : "Começar"} <span>→</span></a>
  </div>
  ${outros.length ? `<div class="cont-outros"><span class="cont-outros-t">Também em andamento</span>${outros.map((c) => {
    const q = progresso(c), prox = q.proxima;
    return `<a class="cont-outro" href="${linkAula(c, ultimaAula(c.slug) || (prox && prox.id))}">
      <i style="background:${esc(c.capa)}"></i>
      <span><b>${esc(c.titulo)}</b><small>${prox ? `Próxima: ${esc(prox.titulo)}` : ""}</small></span>
      <em>${q.pct}%</em><span class="cont-seta">→</span></a>`;
  }).join("")}</div>` : ""}`;
})();

// ── Meu desempenho (gráficos) ──
montarDesempenho(document.getElementById("desempenho"), { cursos: meus, historico, abertas: aulasAbertas() });
if (meus.length) montarSemana(document.getElementById("semana-estudo"));

// ── Resumo (substituído pelo painel de desempenho; fica só o aviso de vencimento) ──
(function resumo() {
  const el = document.getElementById("resumo");
  el.hidden = true;
  if (el.hidden || !meus.length) return;
  let n = 0, total = 0, concluidos = 0;
  meus.forEach((c) => { const p = progresso(c); n += p.n; total += p.total; if (p.pct === 100) concluidos += 1; });
  const pctGeral = total ? Math.round((n / total) * 100) : 0;
  const prazos = meus.map((c) => matDe(c.slug)).filter((m) => m && m.expira_em).sort((a, b) => new Date(a.expira_em) - new Date(b.expira_em));
  const prox = prazos[0];
  const prazoTxt = prox ? fmtData(prox.expira_em) : "Sem prazo";
  const prazoSub = prox ? `${esc(acharCurso(prox.curso)?.titulo || "")} · faltam ${diasAte(prox.expira_em)} dias` : "Seus acessos não expiram";
  el.innerHTML = [
    ["Cursos ativos", meus.length, concluidos ? `${concluidos} concluído${concluidos > 1 ? "s" : ""}` : "Nenhum concluído ainda"],
    ["Aulas concluídas", `${n}<small>/${total}</small>`, "em todos os seus cursos"],
    ["Progresso geral", `${pctGeral}%`, `<span class="barra mini"><i style="width:${pctGeral}%"></i></span>`],
    ["Próximo vencimento", prazoTxt, prazoSub],
  ].map(([t, v, sub], i) => `<div class="res ${i === 3 && prox && diasAte(prox.expira_em) <= 30 ? "alerta" : ""}"><span class="res-t">${t}</span><b>${v}</b><span class="res-s">${sub}</span></div>`).join("");
})();

// ── Cards dos cursos ──
function card(c, aberto) {
  const p = progresso(c);
  const m = matDe(c.slug);
  const retomar = ultimaAula(c.slug);
  const nMat = p.aulas.reduce((s, a) => s + (a.materiais || []).length, 0);
  let acesso = "";
  if (aberto && m) {
    if (!m.expira_em) acesso = `<span class="acesso">Acesso sem prazo</span>`;
    else {
      const d = diasAte(m.expira_em);
      acesso = `<span class="acesso ${d <= 30 ? "alerta" : ""}">Acesso até ${fmtData(m.expira_em)}${d <= 30 ? ` · faltam ${d} dias` : ""}</span>`;
    }
  }
  return `<article class="card ${aberto ? "" : "bloqueado"}">
    <div class="card-capa" style="background:${esc(c.capa)}"><span class="tag">${esc(c.nivel)}</span>${aberto ? (p.pct === 100 ? '<span class="selo-ok">✓ Concluído</span>' : "") : '<span class="cad" title="Bloqueado">🔒</span>'}</div>
    <div class="card-corpo">
      <h3>${esc(c.titulo)}</h3>
      <p>${esc(c.subtitulo)}</p>
      <div class="meta"><span>${c.modulos.length} módulo${c.modulos.length === 1 ? "" : "s"}</span><span>${p.total} aula${p.total === 1 ? "" : "s"}</span>${nMat ? `<span>${nMat} materiais</span>` : ""}</div>
      ${aberto ? `${p.n === 0 && !retomar ? `<p class="prox novo">Você ainda não começou este curso.</p>` : `<div class="barra" aria-label="Progresso ${p.pct}%"><i style="width:${p.pct}%"></i></div>
        <div class="barra-txt"><span>${p.n}/${p.total} aulas</span><span>${p.pct}%</span></div>`}
        ${p.proxima && p.pct < 100 ? `<p class="prox">${p.n === 0 ? "Primeira aula" : "Próxima aula"}: <b>${esc(p.proxima.titulo)}</b></p>` : ""}
        ${acesso}
        <a class="btn" href="${linkAula(c, retomar || (p.proxima && p.proxima.id))}">${p.n === 0 ? "Começar curso" : p.pct === 100 ? "Rever curso" : "Continuar"} <span>→</span></a>`
      : MODO_DEMO
        ? `<a class="btn sec" href="admin.html">Liberar no painel do administrador <span>→</span></a>`
        : `<a class="btn sec" href="${esc(CONFIG.CONTATO_URL)}" target="_blank" rel="noopener">Solicitar acesso <span>↗</span></a>`}
    </div></article>`;
}

document.getElementById("contagem").textContent = `${meus.length} ${meus.length === 1 ? "curso" : "cursos"}`;

// ── Meus cursos, separados em abas: em andamento, não iniciados, concluídos, todos ──
const grupos = {
  andamento: meus.filter((c) => situacao(c) === "andamento").sort((x, y) => ultimaAtividade(y) - ultimaAtividade(x)),
  nao: meus.filter((c) => situacao(c) === "nao"),
  concluido: meus.filter((c) => situacao(c) === "concluido").sort((x, y) => ultimaAtividade(y) - ultimaAtividade(x)),
};
const ABAS = [["andamento", "Em andamento"], ["nao", "Não iniciados"], ["concluido", "Concluídos"], ["todos", "Todos"]];
const LIMITE = 6;
let aba = grupos.andamento.length ? "andamento" : grupos.nao.length ? "nao" : grupos.concluido.length ? "concluido" : "todos";
let verTudo = false;

function linhaConcluido(c) {
  const p = progresso(c), em = concluidoEm(c);
  return `<div class="mc-feito">
    <span class="mc-ok" title="Curso concluído">✓</span>
    <span class="mc-feito-t"><b>${esc(c.titulo)}</b><small>${p.total} aula${p.total === 1 ? "" : "s"} · ${c.modulos.length} módulo${c.modulos.length === 1 ? "" : "s"}${em ? ` · concluído em ${em}` : ""}</small></span>
    <a class="btn sec" href="${linkAula(c, aulasDoCurso(c)[0].id)}">Rever curso</a>
  </div>`;
}
function listaDe(chave, lista) {
  if (!lista.length) return "";
  const mostra = verTudo ? lista : lista.slice(0, LIMITE);
  const corpo = chave === "concluido" ? `<div class="mc-feitos">${mostra.map(linhaConcluido).join("")}</div>` : `<div class="grade">${mostra.map((c) => card(c, true)).join("")}</div>`;
  const mais = lista.length > mostra.length ? `<button type="button" class="btn sec mc-mais">Ver todos os ${lista.length}</button>` : "";
  return corpo + mais;
}
function desenharMeus() {
  const el = document.getElementById("meus");
  if (!meus.length) { el.innerHTML = `<div class="vazio">Você ainda não está matriculado em nenhum curso. Assim que a TSA liberar seu acesso, ele aparece aqui.</div>`; return; }
  const n = (k) => (k === "todos" ? meus.length : grupos[k].length);
  const abas = `<div class="mc-abas" role="tablist" aria-label="Filtrar cursos">${ABAS.map(([k, t]) => `<button role="tab" data-aba="${k}" aria-selected="${k === aba}" ${n(k) ? "" : "disabled"}>${t}<span>${n(k)}</span></button>`).join("")}</div>`;
  let corpo;
  if (aba === "todos") {
    corpo = ABAS.slice(0, 3).filter(([k]) => grupos[k].length).map(([k, t]) => `<h3 class="mc-sub">${t} <span>${grupos[k].length}</span></h3>${listaDe(k, grupos[k])}`).join("");
  } else corpo = listaDe(aba, grupos[aba]);
  el.innerHTML = abas + corpo;
  el.querySelectorAll(".mc-abas button").forEach((b) => (b.onclick = () => { aba = b.dataset.aba; verTudo = false; desenharMeus(); }));
  el.querySelectorAll(".mc-mais").forEach((b) => (b.onclick = () => { verTudo = true; desenharMeus(); }));
}
desenharMeus();
document.getElementById("outros").innerHTML = outros.map((c) => card(c, false)).join("");
document.getElementById("bloco-outros").hidden = outros.length === 0;
if (!meus.length) document.getElementById("ola-sub").textContent = "Seu cadastro está pronto. Quando a TSA liberar um curso, ele aparece aqui.";

// ── Meus materiais (todos os PDFs dos cursos liberados) ──
(function materiais() {
  const itens = [];
  meus.forEach((c) => c.modulos.forEach((mod) => mod.aulas.forEach((a) => (a.materiais || []).forEach((mt) =>
    itens.push({ curso: c, aula: a, mt })))));
  if (!itens.length) return;
  document.getElementById("bloco-materiais").hidden = false;
  document.getElementById("contagem-mat").textContent = `${itens.length} ${itens.length === 1 ? "arquivo" : "arquivos"}`;
  const tipo = (f) => (/\.pdf$/i.test(f) ? "PDF" : /\.(pptx?|key)$/i.test(f) ? "PPT" : /\.(xlsx?|csv)$/i.test(f) ? "XLS" : "ARQ");
  document.getElementById("mat-lista").innerHTML = itens.map((it, i) => `
    <button type="button" class="mat-item" data-i="${i}">
      <span class="mat-ic">${tipo(it.mt.arquivo)}</span>
      <span class="mat-nome"><b>${esc(it.mt.nome)}</b><small>${esc(it.curso.titulo)} · ${esc(it.aula.titulo)}</small></span>
      <span class="mat-baixar" aria-hidden="true">↓</span>
    </button>`).join("");
  document.getElementById("mat-lista").addEventListener("click", async (e) => {
    const b = e.target.closest(".mat-item"); if (!b) return;
    const it = itens[Number(b.dataset.i)];
    const msg = document.getElementById("msg-material");
    if (MODO_DEMO) { msg.textContent = `Na versão real, “${it.mt.nome}” é baixado aqui por um link protegido.`; msg.className = "msg ok"; return; }
    b.disabled = true;
    try { location.href = await linkDoMaterial(it.curso.slug, it.mt.arquivo); }
    catch (err) { msg.textContent = err.message; msg.className = "msg erro"; }
    finally { b.disabled = false; }
  });
})();

// Link para a administração, só para quem é administrador
if (!MODO_DEMO && (await souAdmin())) {
  const a = document.createElement("a");
  a.href = "admin.html"; a.textContent = "Administração";
  document.querySelector(".topo nav").prepend(a);
}
