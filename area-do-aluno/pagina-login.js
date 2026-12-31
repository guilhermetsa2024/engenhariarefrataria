import { MODO_DEMO, avisoDemo, usuarioAtual, entrar, entrarComGoogle, concluirLoginGoogle, cadastrar, recuperarSenha } from "./app.js";

document.getElementById("demo").innerHTML = avisoDemo(true);
const msg = document.getElementById("msg");
const mostrar = (txt, tipo = "erro") => { msg.textContent = txt; msg.className = "msg " + tipo; };
const limpar = () => { msg.className = "msg"; msg.textContent = ""; };

function irPara(painel) {
  limpar();
  document.querySelectorAll("[data-painel]").forEach((f) => (f.hidden = f.dataset.painel !== painel));
  document.querySelectorAll(".abas button").forEach((b) => b.setAttribute("aria-selected", b.dataset.aba === painel));
  document.getElementById("bloco-google").hidden = painel === "recuperar";
  }
document.querySelectorAll("[data-aba]").forEach((b) => b.onclick = () => irPara(b.dataset.aba));
document.querySelectorAll("[data-ir]").forEach((b) => b.onclick = () => irPara(b.dataset.ir));

async function enviar(form, fn) {
  const btn = form.querySelector("button[type=submit]");
  btn.disabled = true; limpar();
  try { await fn(); } catch (e) { mostrar(e.message); } finally { btn.disabled = false; }
}

document.getElementById("f-entrar").onsubmit = (ev) => { ev.preventDefault(); enviar(ev.target, async () => {
  await entrar(ev.target["e-email"].value.trim(), ev.target["e-senha"].value);
  location.href = "painel.html";
}); };

document.getElementById("f-cadastro").onsubmit = (ev) => { ev.preventDefault(); enviar(ev.target, async () => {
  const r = await cadastrar(ev.target["c-nome"].value.trim(), ev.target["c-email"].value.trim(), ev.target["c-senha"].value, ev.target["c-aceite"].checked);
  if (r.precisaConfirmar) { ev.target.reset(); irPara("entrar"); mostrar("Conta criada! Enviamos um link de confirmação para o seu e-mail. Clique nele e depois entre aqui. Veja também a caixa de spam.", "ok"); }
  else location.href = "painel.html";
}); };

document.getElementById("f-recuperar").onsubmit = (ev) => { ev.preventDefault(); enviar(ev.target, async () => {
  await recuperarSenha(ev.target["r-email"].value.trim());
  mostrar(MODO_DEMO ? "No modo demonstração nenhum e-mail é enviado." : "Se o e-mail estiver cadastrado, o link chega em instantes.", "ok");
}); };



document.getElementById("btn-google").onclick = async (ev) => {
  const btn = ev.currentTarget; btn.disabled = true; limpar();
  try { if (await entrarComGoogle()) location.href = "painel.html"; }
  catch (e) { mostrar(e.message); }
  finally { btn.disabled = false; }
};

if (new URLSearchParams(location.search).get("conta") === "excluida") {
  mostrar("Sua conta e seus dados foram excluídos.", "ok");
  history.replaceState(null, "", "index.html");
}

// Volta de um login com Google feito em outra aba; ou quem já está logado vai direto ao painel
concluirLoginGoogle()
  .then((u) => u || usuarioAtual())
  .then((u) => { if (u) location.replace("painel.html"); })
  .catch((e) => mostrar(e.message));
