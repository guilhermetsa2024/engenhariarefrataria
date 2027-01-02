import { MODO_DEMO, TERMOS_VERSAO, avisoDemo, exigirLogin, sair, meuPerfil, atualizarNome, aceitarTermos,
  exportarMeusDados, confirmarIdentidade, excluirMinhaConta, trocarSenhaPorEmail, esc, iniciais } from "./app.js";
import { montarMenuConta, chave, ligarAparencia } from "./menu-conta.js";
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

// ── Duas telas na mesma página: Meus dados (padrão) e Preferências (#preferencias) ──
function irTela() {
  const pref = location.hash === "#preferencias";
  document.getElementById("topo-dados").hidden = pref;
  document.getElementById("aba-dados").hidden = pref;
  document.getElementById("topo-preferencias").hidden = !pref;
  document.getElementById("aba-preferencias").hidden = !pref;
  document.title = (pref ? "Preferências" : "Minha conta") + " | Área do Aluno TSA";
}
irTela();
addEventListener("hashchange", () => { irTela(); scrollTo(0, 0); });

const TAMANHOS = [["pequeno", "Pequeno", 90], ["normal", "Padrão", 100], ["grande", "Grande", 112], ["maior", "Muito grande", 125]];
function desenharPreferencias() {
  const p = window.TSA_PREF.ler();
  const fonte = document.getElementById("pref-fonte");
  fonte.innerHTML = TAMANHOS.map(([k, nome, pct]) => `<button type="button" role="radio" aria-checked="${p.texto === k}" data-texto="${k}">
      <span class="pf-aa" style="font-size:${Math.round(15 * pct / 100)}px">Aa</span><b>${nome}</b><small>${pct}%</small></button>`).join("");
  fonte.querySelectorAll("[data-texto]").forEach((b) => (b.onclick = () => window.TSA_PREF.mudar({ texto: b.dataset.texto })));
  const extra = document.getElementById("pref-extra");
  extra.innerHTML = `
    <div class="pref-linha" style="border-top:0;padding-top:4px"><div><b>Alto contraste</b><small>Textos e bordas mais fortes, para ler melhor.</small></div>${chave("contraste", "", "", !!p.contraste).replace('class="mc-item"', 'class="mc-item" style="width:auto;padding:6px"')}</div>`;
  ligarAparencia(extra, desenharPreferencias);
}
desenharPreferencias();
document.addEventListener("tsa-pref", desenharPreferencias);
