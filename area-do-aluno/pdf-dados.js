// Gera o PDF "Meus dados" (LGPD — direito de acesso) no próprio navegador, com a jsPDF
// hospedada no site (vendor/). Nada é enviado para fora.
import { CATALOGO, aulasDoCurso } from "./catalogo.js";

const LIB = ["vendor/jspdf-4.2.1.umd.min.js", "sha384-wcwyl/yW/5vYiGI8QSgcxbnxv49b4qQ95ojVM0oAG0WqgdSTHOAD6PpYfgD1e6fM"];
let carregando = null;
function carregarJsPDF() {
  if (window.jspdf) return Promise.resolve(window.jspdf.jsPDF);
  if (!carregando) carregando = new Promise((ok, falha) => {
    const s = document.createElement("script");
    s.src = LIB[0]; s.integrity = LIB[1]; s.crossOrigin = "anonymous";
    s.onload = () => ok(window.jspdf.jsPDF);
    s.onerror = () => { carregando = null; falha(new Error("Não foi possível gerar o PDF. Tente de novo.")); };
    document.head.appendChild(s);
  });
  return carregando;
}

const fmt = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—");
const tituloCurso = (slug) => (CATALOGO.find((c) => c.slug === slug) || {}).titulo || slug;
function tituloAula(id) {
  for (const c of CATALOGO) { const a = aulasDoCurso(c).find((x) => x.id === id); if (a) return `${a.titulo} (${c.titulo})`; }
  return id;
}

export async function baixarDadosEmPDF(dados) {
  const jsPDF = await carregarJsPDF();
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const M = 18, L = 210 - 2 * M, ALT = 297 - 18;
  let y = 0;
  const laranja = [232, 116, 10], cinza = [110, 116, 128], tinta = [25, 28, 36];

  const novaPagina = () => { doc.addPage(); y = 22; };
  const espaco = (h) => { if (y + h > ALT) novaPagina(); };
  function texto(t, { tam = 10.5, cor = tinta, negrito = false, rec = 0 } = {}) {
    doc.setFont("helvetica", negrito ? "bold" : "normal"); doc.setFontSize(tam); doc.setTextColor(...cor);
    for (const linha of doc.splitTextToSize(String(t), L - rec)) { espaco(tam * 0.5); doc.text(linha, M + rec, y); y += tam * 0.45; }
  }
  function secao(t) {
    y += 5; espaco(14);
    doc.setDrawColor(...laranja); doc.setLineWidth(0.6); doc.line(M, y, M + 12, y); y += 5.5;
    texto(t, { tam: 13, negrito: true }); y += 1.5;
  }
  function campo(rotulo, valor) {
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...cinza);
    const linhas = doc.splitTextToSize(String(valor ?? "—"), L - 48);
    espaco(linhas.length * 4.8 + 1);
    doc.text(rotulo, M, y);
    doc.setFont("helvetica", "normal"); doc.setTextColor(...tinta);
    linhas.forEach((l, i) => doc.text(l, M + 48, y + i * 4.8));
    y += linhas.length * 4.8 + 1.2;
  }

  // Cabeçalho
  doc.setFillColor(16, 19, 26); doc.rect(0, 0, 210, 30, "F");
  doc.setFillColor(...laranja); doc.roundedRect(M, 10, 14, 9, 1.5, 1.5, "F");
  doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(16, 19, 26); doc.text("TSA", M + 7, 15.9, { align: "center" });
  doc.setFontSize(13); doc.setTextColor(255, 255, 255); doc.text("TSA Materiais & Metalurgia", M + 18, 14.5);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(190, 196, 206); doc.text("Área do Aluno · Relatório de dados pessoais (LGPD)", M + 18, 20);
  y = 42;
  texto("Seus dados", { tam: 20, negrito: true }); y += 1;
  texto(`Gerado em ${fmt(dados.gerado_em)} a pedido do próprio titular, pela página Minha conta.`, { cor: cinza, tam: 9.5 });

  const p = dados.perfil || {};
  secao("Perfil");
  campo("Nome", p.nome || "—");
  campo("E-mail", p.email);
  campo("Forma de login", p.metodo === "google" ? "Conta Google" : "E-mail e senha");
  campo("Conta criada em", fmt(p.criado_em));
  campo("Último login", fmt(p.ultimo_login));
  campo("Termos aceitos", p.aceite_termos ? `Versão ${p.aceite_termos} em ${fmt(p.aceite_em)}` : "Ainda não registrado");

  secao("Cursos e prazos de acesso");
  if (!dados.matriculas.length) texto("Nenhum curso liberado até o momento.", { cor: cinza });
  for (const m of dados.matriculas) campo(tituloCurso(m.curso), `Liberado em ${fmt(m.criado_em)} · acesso ${m.expira_em ? "até " + new Date(m.expira_em).toLocaleDateString("pt-BR") : "sem prazo"}`);

  secao(`Aulas concluídas (${dados.aulas_concluidas.length})`);
  if (!dados.aulas_concluidas.length) texto("Nenhuma aula marcada como concluída.", { cor: cinza });
  for (const a of dados.aulas_concluidas) texto(`•  ${tituloAula(a.aula)} — ${fmt(a.concluida_em)}`, { rec: 2 });

  secao("Guardado só neste navegador");
  const loc = dados.guardado_so_neste_navegador || {};
  if (!Object.keys(loc).length) texto("Nada além da sessão de login.", { cor: cinza });
  for (const [k, v] of Object.entries(loc)) {
    const desc = k === "tsa_ultimo_acesso" ? `Última aula aberta: ${tituloAula(v && v.aula)} em ${fmt(v && v.em)}`
      : `Última aula aberta no curso ${tituloCurso(k.replace("tsa_ultima_", ""))}: ${tituloAula(v)}`;
    texto(`•  ${desc}`, { rec: 2 });
  }

  secao("Observações");
  for (const o of dados.observacoes || []) texto(`•  ${o}`, { rec: 2 });
  texto("•  Você também pode corrigir o nome ou excluir a conta na página Minha conta. Para outros pedidos, use o canal de privacidade indicado na Política de privacidade.", { rec: 2 });

  // Rodapé de todas as páginas
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...cinza);
    doc.text(`${dados.controlador || "TSA Materiais & Metalurgia"} · CNPJ 69.868.826/0001-73`, M, 290);
    doc.text(`Página ${i} de ${total}`, 210 - M, 290, { align: "right" });
  }
  doc.save(`meus-dados-tsa-${new Date().toISOString().slice(0, 10)}.pdf`);
}
