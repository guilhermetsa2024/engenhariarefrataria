import { MODO_DEMO, avisoDemo, exigirLogin, souAdmin, sair, listarAlunos, definirMatricula, esc } from "./app.js";
import { CATALOGO, aulasDoCurso } from "./catalogo.js";

document.getElementById("demo").innerHTML = avisoDemo();
if (!MODO_DEMO) await exigirLogin();
document.getElementById("sair").onclick = async () => { await sair(); location.replace("index.html"); };

if (!(await souAdmin())) {
  document.getElementById("conteudo").hidden = true;
  document.getElementById("negado").hidden = false;
  throw new Error("sem permissão");
}

const msg = document.getElementById("msg");
const aviso = (t, tipo = "ok") => { msg.textContent = t; msg.className = "msg " + tipo; clearTimeout(aviso.t); aviso.t = setTimeout(() => (msg.className = "msg"), 4000); };

let alunos = [];
const fmtData = (iso) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "—");

function progresso(aluno, curso) {
  const aulas = aulasDoCurso(curso);
  const n = aulas.filter((a) => aluno.concluidas.has(a.id)).length;
  return { n, total: aulas.length, pct: Math.round((n / aulas.length) * 100) };
}

function desenharNumeros() {
  const ativas = alunos.reduce((s, a) => s + a.matriculas.length, 0);
  const aulas = alunos.reduce((s, a) => s + a.concluidas.size, 0);
  const semCurso = alunos.filter((a) => a.matriculas.length === 0).length;
  document.getElementById("numeros").innerHTML = [
    ["Alunos cadastrados", alunos.length],
    ["Matrículas ativas", ativas],
    ["Aguardando liberação", semCurso],
    ["Aulas concluídas", aulas],
  ].map(([t, v]) => `<div class="adm-num"><b>${v}</b><span>${t}</span></div>`).join("");
}

function desenharLista() {
  const q = document.getElementById("busca").value.trim().toLowerCase();
  const vis = alunos.filter((a) => !q || (a.nome + " " + a.email).toLowerCase().includes(q));
  const el = document.getElementById("lista-alunos");
  if (!alunos.length) {
    el.innerHTML = `<div class="vazio">Nenhum aluno cadastrado ainda. ${MODO_DEMO ? 'Crie uma conta em <a href="index.html">Criar conta</a> para ver os dados aparecerem aqui.' : ""}</div>`;
    return;
  }
  if (!vis.length) { el.innerHTML = `<div class="vazio">Nenhum aluno encontrado para essa busca.</div>`; return; }
  el.innerHTML = vis.map((a) => `
    <article class="adm-aluno">
      <div class="adm-id">
        <span class="avatar">${esc((a.nome || a.email).slice(0, 2))}</span>
        <div><b>${esc(a.nome || "(sem nome)")}${a.exemplo ? ' <small class="tag-ex">exemplo</small>' : ""}</b>
          <span>${esc(a.email)}</span>
          <small>Cadastro em ${esc(fmtData(a.criado_em))}</small></div>
      </div>
      <div class="adm-cursos">
        ${CATALOGO.map((c) => {
          const m = a.matriculas.find((x) => x.curso === c.slug);
          const p = progresso(a, c);
          return `<div class="adm-curso ${m ? "on" : ""}">
            <div class="adm-curso-top">
              <span>${esc(c.titulo)}</span>
              <button class="interruptor" role="switch" aria-checked="${!!m}" data-aluno="${esc(a.id)}" data-curso="${esc(c.slug)}"
                aria-label="${m ? "Retirar" : "Liberar"} ${esc(c.titulo)} para ${esc(a.nome || a.email)}"><i></i></button>
            </div>
            ${m ? `<div class="barra"><i style="width:${p.pct}%"></i></div>
              <div class="barra-txt"><span>${p.n}/${p.total} aulas · ${p.pct}%</span><span>${m.expira_em ? "até " + esc(fmtData(m.expira_em)) : "sem prazo"}</span></div>`
            : `<small class="adm-bloq">Sem acesso</small>`}
          </div>`;
        }).join("")}
      </div>
    </article>`).join("");
}

async function carregar() {
  try {
    alunos = await listarAlunos();
    alunos.sort((x, y) => String(y.criado_em).localeCompare(String(x.criado_em)));
    desenharNumeros(); desenharLista();
  } catch (e) {
    document.getElementById("lista-alunos").innerHTML = `<div class="vazio">${esc(e.message)}</div>`;
  }
}

document.getElementById("busca").addEventListener("input", desenharLista);

document.getElementById("lista-alunos").addEventListener("click", async (e) => {
  const b = e.target.closest(".interruptor"); if (!b || b.disabled) return;
  const ativar = b.getAttribute("aria-checked") !== "true";
  const meses = Number(document.getElementById("prazo").value || 0);
  let expira = null;
  if (ativar && meses) { const d = new Date(); d.setMonth(d.getMonth() + meses); expira = d.toISOString(); }
  const aluno = alunos.find((a) => a.id === b.dataset.aluno);
  const curso = CATALOGO.find((c) => c.slug === b.dataset.curso);
  b.disabled = true;
  try {
    await definirMatricula(aluno.id, curso.slug, ativar, expira);
    aluno.matriculas = aluno.matriculas.filter((m) => m.curso !== curso.slug);
    if (ativar) aluno.matriculas.push({ curso: curso.slug, expira_em: expira });
    desenharNumeros(); desenharLista();
    aviso(`${ativar ? "Liberado" : "Retirado"}: ${curso.titulo} — ${aluno.nome || aluno.email}`);
  } catch (err) {
    b.disabled = false;
    aviso(err.message, "erro");
  }
});

carregar();
