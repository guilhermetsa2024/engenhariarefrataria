import { MODO_DEMO, avisoDemo, usuarioAtual, entrar, cadastrar, recuperarSenha, definirNovaSenha, supabaseClient } from "./app.js";

document.getElementById("demo").innerHTML = avisoDemo(true);
const msg = document.getElementById("msg");
const mostrar = (txt, tipo = "erro") => { msg.textContent = txt; msg.className = "msg " + tipo; };
const limpar = () => { msg.className = "msg"; msg.textContent = ""; };

function irPara(painel) {
  limpar();
  document.querySelectorAll("[data-painel]").forEach((f) => (f.hidden = f.dataset.painel !== painel));
  document.querySelectorAll(".abas button").forEach((b) => b.setAttribute("aria-selected", b.dataset.aba === painel));
  document.querySelector(".abas").hidden = painel === "nova";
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
  const r = await cadastrar(ev.target["c-nome"].value.trim(), ev.target["c-email"].value.trim(), ev.target["c-senha"].value);
  if (r.precisaConfirmar) { ev.target.reset(); mostrar("Conta criada! Enviamos um link de confirmação para o seu e-mail.", "ok"); }
  else location.href = "painel.html";
}); };

document.getElementById("f-recuperar").onsubmit = (ev) => { ev.preventDefault(); enviar(ev.target, async () => {
  await recuperarSenha(ev.target["r-email"].value.trim());
  mostrar(MODO_DEMO ? "No modo demonstração nenhum e-mail é enviado." : "Se o e-mail estiver cadastrado, o link chega em instantes.", "ok");
}); };

document.getElementById("f-nova").onsubmit = (ev) => { ev.preventDefault(); enviar(ev.target, async () => {
  await definirNovaSenha(ev.target["n-senha"].value);
  location.href = "painel.html";
}); };

// Link de recuperação de senha → mostra o formulário de nova senha
let emRecuperacao = /type=recovery/.test(location.hash);
if (!MODO_DEMO) {
  const c = await supabaseClient();
  c.auth.onAuthStateChange((evento) => { if (evento === "PASSWORD_RECOVERY") { emRecuperacao = true; irPara("nova"); } });
}
if (emRecuperacao) irPara("nova");
else usuarioAtual().then((u) => { if (u) location.replace("painel.html"); }).catch(() => {});

