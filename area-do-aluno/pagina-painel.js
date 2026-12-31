import { MODO_DEMO, avisoDemo, exigirLogin, registrarSessaoSeLogado, souAdmin, sair, cursosMatriculados, aulasConcluidas, ultimaAula, esc } from "./app.js";
import { CATALOGO, aulasDoCurso } from "./catalogo.js";
import { CONFIG } from "./config.js";

const veioDoEmail = /access_token=/.test(location.hash); // confirmação de cadastro
document.getElementById("demo").innerHTML = avisoDemo();
const u = await exigirLogin();
if (veioDoEmail) await registrarSessaoSeLogado();
const pn = u.nome.split(" ")[0];
document.getElementById("ola").textContent = `Olá, ${pn.charAt(0).toUpperCase() + pn.slice(1)}!`;
document.getElementById("avatar").textContent = u.nome.slice(0, 2);
document.getElementById("sair").onclick = async () => { await sair(); location.replace("index.html"); };

const [mat, feitas] = await Promise.all([cursosMatriculados(), aulasConcluidas()]);
const liberado = (c) => mat === null || mat.includes(c.slug);

function card(c, aberto) {
  const aulas = aulasDoCurso(c);
  const n = aulas.filter((a) => feitas.has(a.id)).length;
  const pct = Math.round((n / aulas.length) * 100);
  const retomar = ultimaAula(c.slug);
  const href = `curso.html?c=${encodeURIComponent(c.slug)}${retomar ? "&a=" + encodeURIComponent(retomar) : ""}`;
  return `<article class="card ${aberto ? "" : "bloqueado"}">
    <div class="card-capa" style="background:${esc(c.capa)}"><span class="tag">${esc(c.nivel)}</span>${aberto ? "" : '<span class="cad" title="Bloqueado">🔒</span>'}</div>
    <div class="card-corpo">
      <h3>${esc(c.titulo)}</h3>
      <p>${esc(c.subtitulo)}</p>
      <div class="meta"><span>${c.modulos.length} módulos</span><span>${aulas.length} aulas</span></div>
      ${aberto ? `<div class="barra" aria-label="Progresso ${pct}%"><i style="width:${pct}%"></i></div>
        <div class="barra-txt"><span>${n}/${aulas.length} aulas</span><span>${pct}%</span></div>
        <a class="btn" href="${href}">${n === 0 ? "Começar curso" : pct === 100 ? "Rever curso" : "Continuar"} <span>→</span></a>`
      : MODO_DEMO
        ? `<a class="btn sec" href="admin.html">Liberar no painel do administrador <span>→</span></a>`
        : `<a class="btn sec" href="${esc(CONFIG.CONTATO_URL)}" target="_blank" rel="noopener">Solicitar acesso <span>↗</span></a>`}
    </div></article>`;
}

const meus = CATALOGO.filter(liberado), outros = CATALOGO.filter((c) => !liberado(c));
document.getElementById("contagem").textContent = `${meus.length} ${meus.length === 1 ? "curso" : "cursos"}`;
document.getElementById("meus").innerHTML = meus.length ? meus.map((c) => card(c, true)).join("")
  : `<div class="vazio">Você ainda não está matriculado em nenhum curso. Assim que a TSA liberar seu acesso, ele aparece aqui.</div>`;
document.getElementById("outros").innerHTML = outros.map((c) => card(c, false)).join("");
document.getElementById("bloco-outros").hidden = outros.length === 0;

// Link para a administração, só para quem é administrador
if (!MODO_DEMO && (await souAdmin())) {
  const a = document.createElement("a");
  a.href = "admin.html"; a.textContent = "Administração";
  document.querySelector(".topo nav").prepend(a);
}
