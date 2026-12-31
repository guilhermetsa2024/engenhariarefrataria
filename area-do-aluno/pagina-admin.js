import { MODO_DEMO, avisoDemo, exigirLogin, souAdmin, sair, listarAlunos, definirMatricula, usoMateriais, estatisticasVisitas, esc } from "./app.js";
import { CATALOGO, aulasDoCurso } from "./catalogo.js";

document.getElementById("demo").innerHTML = avisoDemo();
if (!MODO_DEMO) await exigirLogin();
document.getElementById("sair").onclick = async () => { await sair(); location.replace("index.html"); };

if (!(await souAdmin())) {
  document.getElementById("conteudo").hidden = true;
  document.getElementById("negado").hidden = false;
  throw new Error("sem permissão");
}
// as visitas do próprio administrador não entram na contagem deste navegador
try { localStorage.setItem("tsa_nao_contar", "1"); } catch {}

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

// ── Aviso de custos dos materiais (PDFs) ──
const fmtGB = (b) => {
  const gb = b / 1024 ** 3;
  return gb >= 1 ? `${gb.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} GB` : `${Math.round(b / 1024 ** 2).toLocaleString("pt-BR")} MB`;
};
const nomeArq = (a) => String(a || "").split("/").pop();

function nivel(pct) {
  if (pct >= 100) return { cls: "estourou", txt: "Já está sendo cobrado" };
  if (pct >= 90) return { cls: "alto", txt: "Muito perto de começar a cobrar" };
  if (pct >= 70) return { cls: "medio", txt: "Chegando perto do limite grátis" };
  return { cls: "ok", txt: "Dentro da faixa gratuita — sem custo" };
}

function barraUso(titulo, usado, limite, legenda) {
  const pct = Math.round((usado / limite) * 100);
  const n = nivel(pct);
  return `<div class="custo-item ${n.cls}">
    <div class="custo-top"><b>${esc(titulo)}</b><span>${esc(fmtGB(usado))} de ${esc(fmtGB(limite))} grátis · ${pct}%</span></div>
    <div class="custo-barra"><i style="width:${Math.min(pct, 100)}%"></i></div>
    <small>${esc(legenda)}</small>
  </div>`;
}

async function carregarCustos() {
  const el = document.getElementById("custos");
  let u;
  try { u = await usoMateriais(); }
  catch (e) {
    const falta = /não configurado/i.test(e.message);
    el.innerHTML = `<div class="custo-card ${falta ? "ok" : "medio"}"><div class="custo-cab"><h2>Custos dos materiais (PDFs)</h2><span class="custo-selo ${falta ? "ok" : "medio"}">${falta ? "Sem custo" : "Indisponível"}</span></div>
      <p class="custo-motivo">${falta ? "Os materiais ainda não estão ligados: falta colocar a chave do servidor no Netlify. Enquanto isso, não há nenhum custo." : esc(e.message)}</p></div>`;
    return;
  }

  if (!u.ativo) {
    el.innerHTML = `<div class="custo-card ok"><div class="custo-cab"><h2>Custos dos materiais (PDFs)</h2><span class="custo-selo ok">Sem custo</span></div>
      <p class="custo-motivo">Os materiais em PDF ainda não foram ativados (plano gratuito do Firebase). Quando você ativar o plano Blaze, este quadro passa a mostrar o uso e avisa antes de qualquer cobrança.
      Faixa grátis: ${esc(fmtGB(u.limites.armazenado))} guardados e ${esc(fmtGB(u.limites.baixado_mes))} baixados por mês.</p></div>`;
    return;
  }

  const pctArm = (u.armazenado / u.limites.armazenado) * 100;
  const pctDown = (u.baixado_mes / u.limites.baixado_mes) * 100;
  const pior = Math.max(pctArm, pctDown);
  const n = nivel(Math.round(pior));

  // Motivo: o que está puxando o uso para cima
  const motivos = [];
  if (pctDown >= 70) {
    const top = (u.mais_baixados || []).map((a) => `“${nomeArq(a.arquivo)}” (${a.downloads} downloads, ${fmtGB(a.bytes)})`).join(", ");
    motivos.push(`os downloads deste mês já somam ${fmtGB(u.baixado_mes)} de ${fmtGB(u.limites.baixado_mes)} grátis (${u.downloads_mes} downloads).` +
      (top ? ` O que mais pesou: ${top}.` : "") +
      " Acima do limite, o Google cobra por GB baixado. Para reduzir: comprima os PDFs (principalmente os com muitas fotos) ou divida apostilas grandes por módulo.");
  }
  if (pctArm >= 70) {
    const maiores = (u.maiores_arquivos || []).map((a) => `“${nomeArq(a.arquivo)}” (${fmtGB(a.bytes)})`).join(", ");
    motivos.push(`os arquivos guardados somam ${fmtGB(u.armazenado)} de ${fmtGB(u.limites.armazenado)} grátis (${u.qtd_arquivos} arquivos).` +
      (maiores ? ` Os maiores: ${maiores}.` : "") +
      " Para reduzir: apague versões antigas e comprima os PDFs. Vídeos nunca devem ficar aqui (eles vão no Bunny).");
  }
  const motivo = motivos.length
    ? `<p class="custo-motivo"><b>Motivo:</b> ${esc(motivos.join(" Além disso, "))}</p>`
    : `<p class="custo-motivo">Tudo dentro da faixa gratuita. O aviso aparece aqui quando qualquer item passar de 70%.</p>`;

  el.innerHTML = `<div class="custo-card ${n.cls}">
    <div class="custo-cab"><h2>Custos dos materiais (PDFs)</h2><span class="custo-selo ${n.cls}">${esc(n.txt)}</span></div>
    ${u.exemplo ? `<p class="custo-exemplo">Números de exemplo, só para mostrar como o aviso aparece.</p>` : ""}
    <div class="custo-grade">
      ${barraUso("Downloads neste mês", u.baixado_mes, u.limites.baixado_mes, `Zera todo mês · ${u.downloads_mes} downloads em ${u.mes}`)}
      ${barraUso("Arquivos guardados", u.armazenado, u.limites.armazenado, `${u.qtd_arquivos} arquivos no Firebase Storage`)}
    </div>
    ${motivo}
    <p class="custo-nota">Estimativa feita pelo site (cada link de download gerado conta como um download completo). O valor oficial fica no faturamento do Google Cloud — mantenha lá um alerta de orçamento.</p>
  </div>`;
}
carregarCustos();

// ── Visitas ao site (contagem anônima) ──
const nomePagina = (p) => ({ "/": "Página inicial", "/area-do-aluno/": "Área do aluno (login)" }[p] || p);
async function carregarVisitas() {
  const el = document.getElementById("visitas");
  let v;
  try { v = await estatisticasVisitas(); }
  catch (e) {
    el.innerHTML = `<div class="custo-card medio"><div class="custo-cab"><h2>Visitas ao site</h2><span class="custo-selo medio">Indisponível</span></div><p class="custo-motivo">${esc(e.message)}</p></div>`;
    return;
  }
  const d = v.dias, soma = (arr, k) => arr.reduce((s, x) => s + x[k], 0);
  const hoje = d[d.length - 1], ult7 = d.slice(-7), ult14 = d.slice(-14);
  const max = Math.max(1, ...ult14.map((x) => x.visitas));
  const dm = (iso) => iso.slice(8, 10) + "/" + iso.slice(5, 7);
  el.innerHTML = `<div class="custo-card ok visitas-card">
    <div class="custo-cab"><h2>Visitas ao site</h2><span class="custo-selo ok">Anônimo · sem cookies</span></div>
    ${v.exemplo ? `<p class="custo-exemplo">Números de exemplo, só para mostrar como o quadro aparece.</p>` : ""}
    <div class="vis-numeros">
      <div><b>${hoje.visitas}</b><span>visitas hoje</span><small>${hoje.paginas_vistas} páginas vistas</small></div>
      <div><b>${soma(ult7, "visitas")}</b><span>últimos 7 dias</span><small>${soma(ult7, "paginas_vistas")} páginas vistas</small></div>
      <div><b>${soma(d, "visitas")}</b><span>últimos 30 dias</span><small>${soma(d, "paginas_vistas")} páginas vistas</small></div>
    </div>
    <div class="vis-grafico" role="img" aria-label="Visitas por dia nas últimas duas semanas">
      ${ult14.map((x) => `<div class="vis-col" title="${dm(x.dia)}: ${x.visitas} visitas, ${x.paginas_vistas} páginas"><span class="vis-n">${x.visitas || ""}</span><i style="height:${Math.round((x.visitas / max) * 100)}%"></i><small>${dm(x.dia)}</small></div>`).join("")}
    </div>
    ${v.mais_vistas.length ? `<h3 class="vis-sub">Páginas mais vistas (30 dias)</h3><ol class="vis-top">${v.mais_vistas.map((p) => `<li><span>${esc(nomePagina(p.pagina))}</span><b>${p.vistas}</b></li>`).join("")}</ol>` : `<p class="custo-motivo">Ainda não há visitas registradas. A contagem começa quando esta versão for publicada.</p>`}
    <p class="custo-nota">"Visita" = uma pessoa navegando no site (várias páginas na mesma aba contam como uma visita). Robôs e as suas próprias visitas neste navegador não entram na conta. O dia vira à meia-noite de Brasília.</p>
  </div>`;
}
carregarVisitas();
