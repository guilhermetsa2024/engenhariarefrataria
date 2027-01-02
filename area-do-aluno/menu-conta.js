// Topo da área do aluno: engrenagem (Aparência) e avatar com o menu da conta.
import { MODO_DEMO, sair, souAdmin, esc, iniciais } from "./app.js";

const ic = {
  engrenagem: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  cursos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/></svg>',
  grafico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  arquivo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/></svg>',
  lua: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  contraste: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>',
  texto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 8V6h9v2M7.5 6v12M13 11v-1.5h8V11M17 9.5V18"/></svg>',
  perfil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  ajuda: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.2-2.5 3.6M12 17h.01"/></svg>',
  escudo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/></svg>',
  site: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg>',
  sair: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/></svg>',
  admin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 21V9l8-6 8 6v12M9 21v-6h6v6"/></svg>',
};
export const ICONES = ic;
export const NIVEIS_TEXTO = [["menor", "Menor"], ["normal", "Normal"], ["maior", "Maior"], ["grande", "Grande"]];

// Linha de chave liga/desliga, reaproveitada no menu e em Minha conta
export const chave = (id, rotulo, icone, ligado) =>
  `<button type="button" class="mc-item" role="switch" aria-checked="${ligado}" data-chave="${id}">${icone}<span>${rotulo}</span><span class="mc-chave mc-dir" aria-hidden="true"></span></button>`;
export function controleTexto(nivel) {
  const i = NIVEIS_TEXTO.findIndex(([k]) => k === nivel);
  return `<div class="mc-texto" data-texto-ctl><button type="button" data-passo="-1" aria-label="Diminuir texto" ${i <= 0 ? "disabled" : ""}>−</button><span>${NIVEIS_TEXTO[Math.max(0, i)][1]}</span><button type="button" data-passo="1" aria-label="Aumentar texto" ${i >= NIVEIS_TEXTO.length - 1 ? "disabled" : ""}>+</button></div>`;
}
// Liga os controles de aparência dentro de um elemento
export function ligarAparencia(raiz, redesenhar) {
  raiz.querySelectorAll("[data-chave]").forEach((b) => (b.onclick = () => {
    const p = window.TSA_PREF.ler();
    if (b.dataset.chave === "escuro") window.TSA_PREF.mudar({ tema: p.tema === "claro" ? "escuro" : "claro" });
    if (b.dataset.chave === "contraste") window.TSA_PREF.mudar({ contraste: !p.contraste });
    redesenhar();
  }));
  raiz.querySelectorAll("[data-texto-ctl] button").forEach((b) => (b.onclick = () => {
    const p = window.TSA_PREF.ler(), i = NIVEIS_TEXTO.findIndex(([k]) => k === p.texto);
    const novo = NIVEIS_TEXTO[Math.min(NIVEIS_TEXTO.length - 1, Math.max(0, i + Number(b.dataset.passo)))][0];
    window.TSA_PREF.mudar({ texto: novo }); redesenhar();
  }));
}
const temaEscuro = () => document.documentElement.getAttribute("data-tema") !== "claro";

export async function montarMenuConta(u) {
  const chip = document.querySelector(".user-chip");
  if (!chip) return;
  const nav = chip.closest("nav");
  nav.querySelectorAll('a[href="conta.html"]').forEach((a) => a.remove()); // "Minha conta" entra no menu
  const admin = !MODO_DEMO && (await souAdmin().catch(() => false));
  chip.className = "mc-topo";
  chip.innerHTML = `
    <button type="button" class="mc-ic-btn" id="mc-engrenagem" aria-haspopup="true" aria-expanded="false" aria-label="Aparência" title="Aparência">${ic.engrenagem}</button>
    <button type="button" class="mc-av-btn" id="mc-avatar" aria-haspopup="true" aria-expanded="false" aria-label="Menu da conta"><span class="avatar">${esc(iniciais(u.nome))}</span></button>
    <div class="mc-pop mc-aparencia" id="mc-pop-aparencia" hidden></div>
    <div class="mc-pop" id="mc-pop-conta" hidden></div>`;
  const popA = chip.querySelector("#mc-pop-aparencia"), popC = chip.querySelector("#mc-pop-conta");
  const btnA = chip.querySelector("#mc-engrenagem"), btnC = chip.querySelector("#mc-avatar");

  const desenharAparencia = () => {
    const p = window.TSA_PREF.ler();
    popA.innerHTML = `<h4>Aparência</h4><div class="mc-sec">
      ${chave("escuro", "Tema escuro", ic.lua, temaEscuro())}
      ${chave("contraste", "Alto contraste", ic.contraste, !!p.contraste)}
      <div class="mc-item" style="cursor:default">${ic.texto}<span>Tamanho do texto</span></div>
      ${controleTexto(p.texto)}
    </div>`;
    ligarAparencia(popA, () => { desenharAparencia(); desenharConta(); });
  };
  const desenharConta = () => {
    popC.innerHTML = `
      <div class="mc-cab"><span class="avatar">${esc(iniciais(u.nome))}</span><div>${admin ? `<span class="mc-selo">Administrador</span>` : ""}<b>${esc(u.nome)}</b><small>${esc(u.email || "")}</small></div></div>
      <div class="mc-sec"><span class="mc-sec-t">Seus conteúdos</span>
        <a class="mc-item" href="painel.html#meus">${ic.cursos}Meus cursos</a>
        <a class="mc-item" href="painel.html#desempenho">${ic.grafico}Meu desempenho</a>
        <a class="mc-item" href="painel.html#bloco-materiais">${ic.arquivo}Meus materiais</a>
        ${admin ? `<a class="mc-item" href="admin.html">${ic.admin}Administração</a>` : ""}
      </div>
      <div class="mc-sec"><span class="mc-sec-t">Suas preferências</span>
        ${chave("escuro", "Modo noturno", ic.lua, temaEscuro())}
        <a class="mc-item" href="conta.html#preferencias">${ic.engrenagem}Aparência e preferências</a>
      </div>
      <div class="mc-sec"><span class="mc-sec-t">Conta e suporte</span>
        <a class="mc-item" href="conta.html">${ic.perfil}Minha conta</a>
        <a class="mc-item" href="mailto:suporte@tsamateriaisemetalurgia.com.br">${ic.ajuda}Central de ajuda</a>
        <a class="mc-item" href="privacidade.html">${ic.escudo}Privacidade</a>
      </div>
      <div class="mc-sec">
        <a class="mc-item" href="/">${ic.site}Ir para o site TSA</a>
        <button type="button" class="mc-item mc-sair" id="mc-sair">${ic.sair}Sair</button>
      </div>`;
    ligarAparencia(popC, () => { desenharConta(); desenharAparencia(); });
    popC.querySelector("#mc-sair").onclick = async () => { await sair(); location.replace("index.html"); };
  };
  desenharAparencia(); desenharConta();

  const abrir = (pop, btn, outro, outroBtn) => {
    const aberto = !pop.hidden;
    outro.hidden = true; outroBtn.setAttribute("aria-expanded", "false");
    pop.hidden = aberto; btn.setAttribute("aria-expanded", String(!aberto));
  };
  btnA.onclick = (e) => { e.stopPropagation(); abrir(popA, btnA, popC, btnC); };
  btnC.onclick = (e) => { e.stopPropagation(); abrir(popC, btnC, popA, btnA); };
  [popA, popC].forEach((p) => p.addEventListener("click", (e) => e.stopPropagation()));
  const fechar = () => { popA.hidden = popC.hidden = true; btnA.setAttribute("aria-expanded", "false"); btnC.setAttribute("aria-expanded", "false"); };
  document.addEventListener("click", fechar);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fechar(); });
  document.addEventListener("tsa-pref", () => { desenharAparencia(); desenharConta(); });
}
