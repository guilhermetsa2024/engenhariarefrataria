import { MODO_DEMO, avisoDemo, exigirLogin, sair, cursosMatriculados, aulasConcluidas, marcarAula, guardarUltimaAula, linkDoVideo, linkDoMaterial, esc, iniciais, registrarMinutos, enviarMinutos } from "./app.js";
import { montarMenuConta } from "./menu-conta.js";
import { acharCurso, aulasDoCurso } from "./catalogo.js";

document.getElementById("demo").innerHTML = avisoDemo();
const u = await exigirLogin();
document.getElementById("avatar").textContent = iniciais(u.nome);
document.getElementById("sair").onclick = async () => { await sair(); location.replace("index.html"); };
montarMenuConta(u);

const qs = new URLSearchParams(location.search);
const curso = acharCurso(qs.get("c"));
if (!curso) { location.replace("painel.html"); throw new Error("curso inexistente"); }

const mat = await cursosMatriculados();
if (mat !== null && !mat.includes(curso.slug)) { location.replace("painel.html"); throw new Error("sem matrícula"); }

const aulas = aulasDoCurso(curso);
const feitas = await aulasConcluidas();
let atual = aulas.find((a) => a.id === qs.get("a")) || aulas.find((a) => !feitas.has(a.id)) || aulas[0];

document.title = `${curso.titulo} | Área do Aluno TSA`;
document.getElementById("curso-titulo").textContent = curso.titulo;

const moduloDe = (aulaId) => curso.modulos.find((m) => m.aulas.some((a) => a.id === aulaId));
const minutos = (dur) => { const [m, s] = String(dur || "0:0").split(":").map(Number); return m + (s || 0) / 60; };
const duracaoModulo = (m) => {
  const t = Math.round(m.aulas.reduce((s, a) => s + minutos(a.duracao), 0));
  return t >= 60 ? `${Math.floor(t / 60)}h${String(t % 60).padStart(2, "0")}` : `${t}min`;
};

// módulos que o aluno abriu/fechou ficam como ele deixou enquanto navega
const abertos = new Set([moduloDe(atual.id).titulo]);

function desenharLista() {
  let n = 0;
  document.getElementById("lista").innerHTML = curso.modulos.map((m) => {
    const feitosMod = m.aulas.filter((a) => feitas.has(a.id)).length;
    return `<details class="modulo" data-mod="${esc(m.titulo)}" ${abertos.has(m.titulo) ? "open" : ""}>
      <summary><span>${esc(m.titulo)}</span><small>${feitosMod}/${m.aulas.length} · ${duracaoModulo(m)}</small></summary>
      ${m.aulas.map((a) => {
        n += 1;
        const ok = feitas.has(a.id), agora = a.id === atual.id;
        return `<a class="aula-card ${agora ? "atual" : ""}" href="?c=${encodeURIComponent(curso.slug)}&a=${encodeURIComponent(a.id)}" data-aula="${esc(a.id)}" ${agora ? 'aria-current="true"' : ""}>
          <span class="num ${ok ? "feito" : ""}" aria-label="${ok ? "Concluída" : "Aula " + n}">${ok ? "✓" : String(n).padStart(2, "0")}</span>
          <span class="mini" style="background:${esc(curso.capa)}"><i>▶</i></span>
          <span class="aula-txt"><b>${esc(a.titulo)}</b><small>${esc(a.duracao)}</small></span>
          ${a.resumo ? `<span class="aula-res">${esc(a.resumo)}</span>` : ""}
        </a>`;
      }).join("")}
    </details>`;
  }).join("");
  const feitosTot = aulas.filter((a) => feitas.has(a.id)).length, pct = Math.round((feitosTot / aulas.length) * 100);
  document.getElementById("anel").setAttribute("stroke-dasharray", `${pct} 100`);
  document.getElementById("prog-pct").textContent = pct + "%";
  document.getElementById("prog-txt").innerHTML = `<b>${feitosTot}</b> de ${aulas.length} aulas concluídas`;
}

function desenharBotao() {
  const b = document.getElementById("btn-concluir");
  const ok = feitas.has(atual.id);
  b.className = "btn " + (ok ? "ok" : "sec");
  b.textContent = ok ? "✓ Aula concluída" : "Marcar como concluída";
}

function desenharDetalhes() {
  document.getElementById("aula-resumo").textContent = atual.resumo || "Resumo desta aula em breve.";
  const mats = atual.materiais || [];
  document.getElementById("bloco-materiais").hidden = mats.length === 0;
  document.getElementById("materiais").innerHTML = mats.map((m, i) => `
    <li><button type="button" class="material" data-i="${i}">
      <span class="mat-ic" aria-hidden="true">${/\.pdf$/i.test(m.arquivo) ? "PDF" : /\.(pptx?|key)$/i.test(m.arquivo) ? "PPT" : /\.(xlsx?|csv)$/i.test(m.arquivo) ? "XLS" : "ARQ"}</span>
      <span>${esc(m.nome)}</span><span class="mat-baixar" aria-hidden="true">↓</span>
    </button></li>`).join("");
  document.getElementById("msg-material").className = "msg";
}

async function carregarVideo() {
  const tela = document.getElementById("tela");
  if (MODO_DEMO) {
    tela.innerHTML = `<div class="player-ph"><div><div class="play">▶</div><p><b>${esc(atual.titulo)}</b><br/>Aqui entra o vídeo da aula. Na versão ligada ao Supabase + Bunny Stream, o player carrega um link protegido e temporário.</p></div></div>`;
    return;
  }
  tela.innerHTML = `<div class="player-ph"><p>Carregando vídeo…</p></div>`;
  try {
    const url = await linkDoVideo(atual.id);
    // Sem picture-in-picture e sem tela cheia do próprio player: assim a marca d'água
    // com o e-mail do aluno nunca sai da imagem. A tela cheia é feita pelo botão do site.
    tela.innerHTML = `<iframe src="${esc(url)}" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin" title="${esc(atual.titulo)}"></iframe>`;
  } catch (e) {
    if (e.sessaoEncerrada) {
      await sair().catch(() => {});
      tela.innerHTML = `<div class="player-ph"><div><p>${esc(e.message)}</p><p style="margin-top:14px"><a class="btn" href="index.html">Entrar novamente</a></p></div></div>`;
    } else {
      tela.innerHTML = `<div class="player-ph"><p>${esc(e.message)}</p></div>`;
    }
  }
}

// ── Marca d'água: e-mail do aluno + data, mudando de lugar a cada 12 s ──
const marca = document.getElementById("marca");
const hoje = new Date();
marca.textContent = `${u.email} · ${String(hoje.getDate()).padStart(2, "0")}/${String(hoje.getMonth() + 1).padStart(2, "0")}/${hoje.getFullYear()}`;
function moverMarca() {
  marca.style.top = (8 + Math.random() * 74) + "%";
  marca.style.left = (4 + Math.random() * 56) + "%";
}
moverMarca();
setInterval(moverMarca, 12000);

const player = document.getElementById("player");
document.getElementById("tela-cheia").onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else player.requestFullscreen?.().catch(() => {});
};

const lista = document.getElementById("lista");
function irPara(i) { if (i >= 0 && i < aulas.length) abrirAula(aulas[i]); }

function abrirAula(aula, empilhar = true) {
  atual = aula;
  abertos.add(moduloDe(aula.id).titulo);
  guardarUltimaAula(curso.slug, aula.id);
  if (empilhar) history.pushState(null, "", `?c=${encodeURIComponent(curso.slug)}&a=${encodeURIComponent(aula.id)}`);
  document.getElementById("aula-titulo").textContent = aula.titulo;
  document.getElementById("aula-modulo").textContent = moduloDe(aula.id).titulo;
  const i = aulas.indexOf(aula);
  const ant = document.getElementById("ant"), prox = document.getElementById("prox");
  ant.style.visibility = i > 0 ? "visible" : "hidden";
  document.getElementById("seta-ant").disabled = i === 0;
  document.getElementById("seta-prox").disabled = i === aulas.length - 1;
  prox.textContent = i < aulas.length - 1 ? "Próxima aula →" : "Voltar ao painel →";
  ant.onclick = (e) => { e.preventDefault(); irPara(i - 1); };
  prox.onclick = async (e) => {
    e.preventDefault();
    if (!feitas.has(aula.id)) { feitas.add(aula.id); marcarAula(aula.id, true).catch(() => {}); }
    if (i < aulas.length - 1) irPara(i + 1); else location.href = "painel.html";
  };
  desenharLista(); desenharBotao(); desenharDetalhes(); carregarVideo();
  window.scrollTo({ top: 0, behavior: "smooth" });
  // rola só a lista lateral (no computador), sem mexer na página
  const card = document.querySelector(".aula-card.atual");
  if (card && lista.scrollHeight > lista.clientHeight + 4) lista.scrollTop = Math.max(0, card.offsetTop - 60);
}

document.getElementById("seta-ant").onclick = () => irPara(aulas.indexOf(atual) - 1);
document.getElementById("seta-prox").onclick = () => irPara(aulas.indexOf(atual) + 1);

lista.addEventListener("click", (e) => {
  const a = e.target.closest("[data-aula]"); if (!a) return;
  e.preventDefault(); abrirAula(aulas.find((x) => x.id === a.dataset.aula));
});
lista.addEventListener("toggle", (e) => {
  const d = e.target.closest("details[data-mod]"); if (!d) return;
  d.open ? abertos.add(d.dataset.mod) : abertos.delete(d.dataset.mod);
}, true);

document.getElementById("materiais").addEventListener("click", async (e) => {
  const b = e.target.closest(".material"); if (!b) return;
  const m = (atual.materiais || [])[Number(b.dataset.i)];
  const msg = document.getElementById("msg-material");
  if (MODO_DEMO) {
    msg.textContent = `Na versão real, “${m.nome}” é baixado aqui por um link protegido, só para alunos matriculados.`;
    msg.className = "msg ok";
    return;
  }
  b.disabled = true;
  try { location.href = await linkDoMaterial(curso.slug, m.arquivo); }
  catch (err) { msg.textContent = err.message; msg.className = "msg erro"; }
  finally { b.disabled = false; }
});

document.getElementById("btn-concluir").onclick = async () => {
  const marcar = !feitas.has(atual.id);
  marcar ? feitas.add(atual.id) : feitas.delete(atual.id);
  desenharLista(); desenharBotao();
  try { await marcarAula(atual.id, marcar); }
  catch (e) { marcar ? feitas.delete(atual.id) : feitas.add(atual.id); desenharLista(); desenharBotao(); alert(e.message); }
};

window.addEventListener("popstate", () => {
  const a = aulas.find((x) => x.id === new URLSearchParams(location.search).get("a"));
  if (a) abrirAula(a, false);
});

abrirAula(atual, false);

// Calendário de estudo: conta o tempo com a aula aberta e a aba visível (a cada 30 s).
// Com 5 minutos no dia, o dia ganha o check-in automático no painel.
setInterval(() => { if (document.visibilityState === "visible" && document.hasFocus()) registrarMinutos(0.5); }, 30000);
// ao sair da página ou trocar de aba, envia o que faltou
addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") enviarMinutos(); });
addEventListener("pagehide", () => enviarMinutos());
enviarMinutos();
