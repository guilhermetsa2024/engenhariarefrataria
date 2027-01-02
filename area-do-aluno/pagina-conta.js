import { MODO_DEMO, TERMOS_VERSAO, avisoDemo, exigirLogin, sair, meuPerfil, atualizarNome, aceitarTermos,
  exportarMeusDados, confirmarIdentidade, excluirMinhaConta, trocarSenhaPorEmail, esc, iniciais } from "./app.js";
import { montarMenuConta, ICONES, chave, controleTexto, ligarAparencia } from "./menu-conta.js";
import { baixarDadosEmPDF } from "./pdf-dados.js";

document.getElementById("demo").innerHTML = avisoDemo();
const u = await exigirLogin();
document.getElementById("avatar").textContent = iniciais(u.nome);
document.getElementById("sair").onclick = async () => { await sair(); location.replace("index.html"); };
montarMenuConta(u);

const msg = document.getElementById("msg");
const mostrar = (t, tipo = "erro") => { msg.textContent = t; msg.className = "msg " + tipo; msg.scrollIntoView({ block: "nearest" }); };
const fmt = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—");

async function ocupado(btn, fn) {
  btn.disabled = true; msg.className = "msg";
  try { await fn(); } catch (e) { mostrar(e.message); } finally { btn.disabled = false; }
}

let perfil;
async function desenhar() {
  perfil = await meuPerfil();
  const linhas = [
    ["Nome", perfil.nome || "—"],
    ["E-mail", perfil.email],
    ["Forma de login", perfil.metodo === "google" ? "Conta Google" : "E-mail e senha"],
    ["Conta criada em", fmt(perfil.criado_em)],
    ["Último login", fmt(perfil.ultimo_login)],
    ["Termos aceitos", perfil.aceite_termos ? `versão ${perfil.aceite_termos} em ${fmt(perfil.aceite_em)}` : "ainda não registrado"],
  ];
  document.getElementById("dados").innerHTML = linhas.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("");
  document.getElementById("nome").value = perfil.nome || "";
  document.getElementById("nota-email").textContent = perfil.metodo === "google"
    ? "O e-mail vem da sua conta Google. Para usar outro e-mail, fale com a TSA pelo canal de privacidade."
    : "Para trocar o e-mail, fale com a TSA pelo canal de privacidade.";
  document.getElementById("bloco-senha").hidden = perfil.metodo !== "senha";
  document.getElementById("campo-senha").hidden = perfil.metodo !== "senha" || MODO_DEMO;
  document.getElementById("versao-termos").textContent = TERMOS_VERSAO;
  document.getElementById("aviso-termos").hidden = perfil.aceite_termos === TERMOS_VERSAO;
}
await desenhar();

document.getElementById("btn-aceitar").onclick = (ev) => ocupado(ev.currentTarget, async () => {
  await aceitarTermos(); await desenhar(); mostrar("Aceite registrado. Obrigado!", "ok");
});

document.getElementById("f-nome").onsubmit = (ev) => { ev.preventDefault(); ocupado(ev.submitter || ev.target.querySelector("button"), async () => {
  await atualizarNome(ev.target.nome.value); await desenhar(); mostrar("Nome atualizado.", "ok");
}); };

document.getElementById("btn-baixar").onclick = (ev) => ocupado(ev.currentTarget, async () => {
  await baixarDadosEmPDF(await exportarMeusDados());
  mostrar("PDF gerado. Veja a pasta de downloads.", "ok");
});

document.getElementById("btn-json").onclick = (ev) => ocupado(ev.currentTarget, async () => {
  const dados = await exportarMeusDados();
  const blob = new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `meus-dados-tsa-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  mostrar("Arquivo gerado. Veja a pasta de downloads.", "ok");
});

document.getElementById("btn-senha").onclick = (ev) => ocupado(ev.currentTarget, async () => {
  await trocarSenhaPorEmail();
  mostrar(MODO_DEMO ? "No modo demonstração nenhum e-mail é enviado." : `Enviamos o link para ${perfil.email}. Veja também a caixa de spam.`, "ok");
});

document.getElementById("f-excluir").onsubmit = (ev) => { ev.preventDefault(); ocupado(document.getElementById("btn-excluir"), async () => {
  if (ev.target.confirma.value.trim() !== "EXCLUIR") throw new Error("Digite EXCLUIR, em letras maiúsculas, para confirmar.");
  await confirmarIdentidade(ev.target["senha-atual"].value);
  await excluirMinhaConta();
  location.replace("index.html?conta=excluida");
}); };

// ── Abas: Meus dados / Preferências ──
const abas = document.querySelectorAll(".conta-abas button");
function irAba(nome) {
  abas.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.aba === nome)));
  document.getElementById("aba-dados").hidden = nome !== "dados";
  document.getElementById("aba-preferencias").hidden = nome !== "preferencias";
  history.replaceState(null, "", nome === "preferencias" ? "#preferencias" : location.pathname);
}
abas.forEach((b) => (b.onclick = () => irAba(b.dataset.aba)));
if (location.hash === "#preferencias") irAba("preferencias");
addEventListener("hashchange", () => { if (location.hash === "#preferencias") irAba("preferencias"); });

function desenharPreferencias() {
  const p = window.TSA_PREF.ler();
  const temas = [["escuro", "Escuro", "Modo noturno", "pv-escuro"], ["claro", "Claro", "Fundo claro", "pv-claro"], ["auto", "Automático", "Segue o aparelho", "pv-auto"]];
  const box = document.getElementById("pref-temas");
  box.innerHTML = temas.map(([k, t, sub, cls]) => `<button type="button" class="pref-tema" role="radio" aria-checked="${p.tema === k}" data-tema="${k}"><i class="${cls}"></i><b>${t}</b><small>${sub}</small></button>`).join("");
  box.querySelectorAll("[data-tema]").forEach((b) => (b.onclick = () => { window.TSA_PREF.mudar({ tema: b.dataset.tema }); }));
  const extra = document.getElementById("pref-extra");
  extra.innerHTML = `
    <div class="pref-linha"><div><b>Alto contraste</b><small>Textos e bordas mais fortes, para ler melhor.</small></div>${chave("contraste", "", "", !!p.contraste).replace('class="mc-item"', 'class="mc-item" style="width:auto;padding:6px"')}</div>
    <div class="pref-linha"><div><b>Tamanho do texto</b><small>Aumenta ou diminui tudo na área do aluno.</small></div>${controleTexto(p.texto)}</div>`;
  ligarAparencia(extra, desenharPreferencias);
}
desenharPreferencias();
document.addEventListener("tsa-pref", desenharPreferencias);
