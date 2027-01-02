import { MODO_DEMO, avisoDemo, exigirLogin, souAdmin, sair, listarAlunos, definirMatricula, usoMateriais, estatisticasVisitas, esc, iniciais } from "./app.js";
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
        <span class="avatar">${esc(iniciais(a.nome || a.email))}</span>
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
const nomePagina = (p) => ({ "/": "Página inicial", "/area-do-aluno/": "Área do aluno (login)", "/area-do-aluno/painel.html": "Área do aluno (painel)", "/area-do-aluno/painel": "Área do aluno (painel)", "/loja-tecnica/": "Loja técnica", "/calculadora/": "Calculadora de campanha" }[p] || p);
const UF = { AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará", PB: "Paraíba", PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins" };
const nomeEstado = (k) => (k.startsWith("pais:") ? `Exterior (${k.slice(5)})` : UF[k] ? `${UF[k]}` : k);
const fmt = (n) => Number(n || 0).toLocaleString("pt-BR");
let visDados = null, visPeriodo = 7;

async function carregarVisitas() {
  const el = document.getElementById("visitas");
  try { visDados = await estatisticasVisitas(); }
  catch (e) {
    el.innerHTML = `<div class="custo-card medio"><div class="custo-cab"><h2>Visitas ao site</h2><span class="custo-selo medio">Indisponível</span></div><p class="custo-motivo">${esc(e.message)}</p></div>`;
    return;
  }
  desenharVisitas();
}

function listaBarras(itens, total, nome = (k) => k, vazio = "Ainda sem dados.") {
  if (!itens || !itens.length) return `<p class="v2-vazio">${vazio}</p>`;
  const max = Math.max(...itens.map((x) => x.n));
  return `<ul class="v2-barras">${itens.map((x) => {
    const pct = total ? Math.round((x.n / total) * 100) : 0;
    return `<li><div class="v2-rotulo"><span>${esc(nome(x.nome))}</span><b>${fmt(x.n)}<small>${pct}%</small></b></div><i style="--w:${Math.max(3, Math.round((x.n / max) * 100))}%"></i></li>`;
  }).join("")}</ul>`;
}

function grafico(dias, W) {
  const H = 220, L = 34, R = 10, T = 14, B = 26;
  const n = dias.length, max = Math.max(4, ...dias.map((d) => d.paginas_vistas));
  const topo = Math.ceil(max / 4) * 4;
  const x = (i) => L + (n === 1 ? 0 : (i * (W - L - R)) / (n - 1));
  const y = (v) => T + (H - T - B) * (1 - v / topo);
  const curva = (k) => dias.map((d, i) => {
    const px = x(i), py = y(d[k]);
    if (!i) return `M${px},${py}`;
    const ax = x(i - 1), ay = y(dias[i - 1][k]), cx = (ax + px) / 2;
    return `C${cx},${ay} ${cx},${py} ${px},${py}`;
  }).join("");
  const linhaV = curva("visitas"), linhaP = curva("paginas_vistas");
  const grade = [0, 0.25, 0.5, 0.75, 1].map((f) => { const v = Math.round(topo * f); return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`; }).join("");
  const cabem = Math.max(2, Math.floor((W - L - R) / 56)), passo = Math.max(1, Math.ceil((n - 1) / (cabem - 1)));
  const rotulos = dias.map((d, i) => (i % passo === 0 || i === n - 1) && !(i !== n - 1 && n - 1 - i < Math.max(2, passo * 0.8)) ? `<text x="${x(i)}" y="${H - 6}" text-anchor="${i === 0 ? "start" : i === n - 1 ? "end" : "middle"}">${d.dia.slice(8, 10)}/${d.dia.slice(5, 7)}</text>` : "").join("");
  return `<div class="v2-graf" data-n="${n}">
    <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Visitas e páginas vistas por dia">
      <defs><linearGradient id="v2g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8740a" stop-opacity=".45"/><stop offset="1" stop-color="#e8740a" stop-opacity="0"/></linearGradient></defs>
      <g class="v2-grade">${grade}</g><g class="v2-eixo">${rotulos}</g>
      <path class="v2-pag" d="${linhaP}"/>
      <path class="v2-area" d="${linhaV}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z"/>
      <path class="v2-lin" d="${linhaV}"/>
      <line class="v2-mira" x1="0" x2="0" y1="${T}" y2="${H - B}" style="display:none"/>
      <circle class="v2-ponto" r="5" style="display:none"/>
    </svg>
    <div class="v2-dica" hidden></div>
  </div>`;
}

function ativarGrafico(box, dias, W) {
  const svg = box.querySelector("svg"), dica = box.querySelector(".v2-dica"), mira = box.querySelector(".v2-mira"), ponto = box.querySelector(".v2-ponto");
  const H = 220, L = 34, R = 10, T = 14, B = 26, n = dias.length;
  const topo = Math.ceil(Math.max(4, ...dias.map((d) => d.paginas_vistas)) / 4) * 4;
  const sem = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const mover = (ev) => {
    const r = svg.getBoundingClientRect();
    const fx = ((ev.clientX - r.left) / r.width) * W;
    const i = Math.max(0, Math.min(n - 1, Math.round(((fx - L) / (W - L - R)) * (n - 1))));
    const d = dias[i], px = L + (n === 1 ? 0 : (i * (W - L - R)) / (n - 1)), py = T + (H - T - B) * (1 - d.visitas / topo);
    mira.setAttribute("x1", px); mira.setAttribute("x2", px); mira.style.display = "";
    ponto.setAttribute("cx", px); ponto.setAttribute("cy", py); ponto.style.display = "";
    const dt = new Date(d.dia + "T12:00:00");
    dica.innerHTML = `<small>${sem[dt.getDay()]}, ${d.dia.slice(8, 10)}/${d.dia.slice(5, 7)}</small><span><i class="q1"></i>${fmt(d.visitas)} visitas</span><span><i class="q2"></i>${fmt(d.paginas_vistas)} páginas</span>`;
    dica.hidden = false;
    const esq = (px / W) * r.width;
    dica.style.left = Math.min(r.width - 150, Math.max(0, esq - 70)) + "px";
  };
  svg.addEventListener("pointermove", mover);
  svg.addEventListener("pointerleave", () => { dica.hidden = true; mira.style.display = "none"; ponto.style.display = "none"; });
}

function desenharVisitas() {
  const el = document.getElementById("visitas"), v = visDados;
  const todos = v.dias, p = visPeriodo;
  const larguraGraf = Math.max(280, Math.round((el.clientWidth || 800) - (el.clientWidth < 520 ? 60 : 74)));
  const atual = todos.slice(-p), anterior = todos.slice(-2 * p, -p);
  const soma = (arr, k) => arr.reduce((s, x) => s + x[k], 0);
  const vis = soma(atual, "visitas"), pag = soma(atual, "paginas_vistas");
  const visA = soma(anterior, "visitas"), pagA = soma(anterior, "paginas_vistas");
  const ppv = vis ? pag / vis : 0, ppvA = visA ? pagA / visA : 0;
  const hoje = todos[todos.length - 1];
  const delta = (a, b) => {
    if (anterior.length < p || !b) return `<em class="v2-d neutro">sem base de comparação</em>`;
    const d = Math.round(((a - b) / b) * 100);
    return `<em class="v2-d ${d > 0 ? "sobe" : d < 0 ? "desce" : "neutro"}">${d > 0 ? "▲" : d < 0 ? "▼" : "•"} ${Math.abs(d)}% <span>vs ${p} dias antes</span></em>`;
  };
  const spark = (k) => {
    const vals = atual.map((x) => x[k]), mx = Math.max(1, ...vals), w = 100, h = 28;
    const pts = vals.map((val, i) => `${(i * w) / Math.max(1, vals.length - 1)},${h - 2 - (val / mx) * (h - 4)}`).join(" ");
    return `<svg class="v2-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${pts}"/></svg>`;
  };
  const g = v.geo || {};
  const totDisp = (g.dispositivos || []).reduce((s, x) => s + x.n, 0);
  const totEst = (g.estados || []).reduce((s, x) => s + x.n, 0);
  const totOri = (g.origens || []).reduce((s, x) => s + x.n, 0);
  const totCid = (g.cidades_total || 0) || (g.cidades || []).reduce((s, x) => s + x.n, 0);
  const totPag = (v.mais_vistas || []).reduce((s, x) => s + x.vistas, 0);
  const coresDisp = { Celular: "#e8740a", Computador: "#4e8bab", Tablet: "#8b7fd0" };
  const semGeo = "Começa a contar quando esta versão for publicada.";

  el.innerHTML = `<div class="v2">
    <div class="v2-cab">
      <div><h2>Visitas ao site</h2><p>${v.exemplo ? "Números de exemplo, só para mostrar como o quadro aparece." : "Contagem anônima, sem cookies"}</p></div>
      <div class="v2-per" role="tablist" aria-label="Período">${[7, 14, 30].map((d) => `<button role="tab" aria-selected="${d === p}" data-p="${d}">${d} dias</button>`).join("")}</div>
    </div>

    <div class="v2-kpis">
      <div class="v2-kpi"><span>Visitas</span><b>${fmt(vis)}</b>${delta(vis, visA)}${spark("visitas")}</div>
      <div class="v2-kpi"><span>Páginas vistas</span><b>${fmt(pag)}</b>${delta(pag, pagA)}${spark("paginas_vistas")}</div>
      <div class="v2-kpi"><span>Páginas por visita</span><b>${ppv.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</b>${delta(ppv, ppvA)}</div>
      <div class="v2-kpi hoje"><span>Hoje</span><b>${fmt(hoje.visitas)}</b><em class="v2-d neutro">${fmt(hoje.paginas_vistas)} páginas vistas</em></div>
    </div>

    <div class="v2-bloco">
      <div class="v2-leg"><span><i class="q1"></i>Visitas</span><span><i class="q2"></i>Páginas vistas</span></div>
      ${grafico(atual, larguraGraf)}
    </div>

    <div class="v2-grade2">
      <div class="v2-bloco"><h3>Estados <small>30 dias</small></h3>${listaBarras(g.estados, totEst, nomeEstado, semGeo)}</div>
      <div class="v2-bloco"><h3>Cidades <small>30 dias</small></h3>${listaBarras(g.cidades, totCid, (k) => k, semGeo)}</div>
      <div class="v2-bloco"><h3>Como chegaram <small>30 dias</small></h3>${listaBarras(g.origens, totOri, (k) => k, semGeo)}</div>
      <div class="v2-bloco"><h3>Dispositivo <small>30 dias</small></h3>${totDisp ? `
        <div class="v2-pilha">${g.dispositivos.map((x) => `<i style="flex:${x.n};background:${coresDisp[x.nome] || "#666"}" title="${esc(x.nome)}: ${x.n}"></i>`).join("")}</div>
        <ul class="v2-disp">${g.dispositivos.map((x) => `<li><i style="background:${coresDisp[x.nome] || "#666"}"></i>${esc(x.nome)}<b>${Math.round((x.n / totDisp) * 100)}%</b><small>${fmt(x.n)} visitas</small></li>`).join("")}</ul>` : `<p class="v2-vazio">${semGeo}</p>`}
      </div>
    </div>

    <div class="v2-bloco"><h3>Páginas mais vistas <small>30 dias</small></h3>
      ${(v.mais_vistas || []).length ? listaBarras(v.mais_vistas.map((x) => ({ nome: x.pagina, n: x.vistas })), totPag, nomePagina) : `<p class="v2-vazio">Ainda não há visitas registradas.</p>`}
    </div>

    <p class="custo-nota">"Visita" = uma pessoa navegando no site (várias páginas na mesma aba contam como uma visita). Cidade e estado são aproximados pela conexão de internet, no momento da visita; o IP não é guardado. Robôs e as suas próprias visitas neste navegador não entram na conta. O dia vira à meia-noite de Brasília.</p>
  </div>`;

  el.querySelectorAll(".v2-per button").forEach((b) => (b.onclick = () => { visPeriodo = Number(b.dataset.p); desenharVisitas(); }));
  ativarGrafico(el.querySelector(".v2-graf"), atual, larguraGraf);
}
carregarVisitas();
let visLarg = 0;
addEventListener("resize", () => {
  const w = document.getElementById("visitas").clientWidth;
  if (visDados && Math.abs(w - visLarg) > 20) { visLarg = w; desenharVisitas(); }
});
