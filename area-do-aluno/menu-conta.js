// Topo da área do aluno: avatar com o menu da conta.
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
// Linha de chave liga/desliga, reaproveitada no menu e em Minha conta
export const chave = (id, rotulo, icone, ligado) =>
  `<button type="button" class="mc-item" role="switch" aria-checked="${ligado}" data-chave="${id}">${icone}<span>${rotulo}</span><span class="mc-chave mc-dir" aria-hidden="true"></span></button>`;
// Liga os controles de aparência dentro de um elemento
export function ligarAparencia(raiz, redesenhar) {
  raiz.querySelectorAll("[data-chave]").forEach((b) => (b.onclick = () => {
    const p = window.TSA_PREF.ler();
    if (b.dataset.chave === "contraste") window.TSA_PREF.mudar({ contraste: !p.contraste });
    redesenhar();
  }));
}

export async function montarMenuConta(u) {
  const chip = document.querySelector(".user-chip");
  if (!chip) return;
  const nav = chip.closest("nav");
  nav.querySelectorAll('a[href="conta.html"]').forEach((a) => a.remove()); // "Minha conta" entra no menu
  const admin = !MODO_DEMO && (await souAdmin().catch(() => false));
  chip.className = "mc-topo";
  chip.innerHTML = `
    <button type="button" class="mc-av-btn" id="mc-avatar" aria-haspopup="true" aria-expanded="false" aria-label="Menu da conta"><span class="avatar">${esc(iniciais(u.nome))}</span></button>
    <div class="mc-pop" id="mc-pop-conta" hidden></div>`;
  const popC = chip.querySelector("#mc-pop-conta"), btnC = chip.querySelector("#mc-avatar");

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
        <a class="mc-item" href="conta.html#preferencias">${ic.engrenagem}Preferências</a>
      </div>
      <div class="mc-sec"><span class="mc-sec-t">Conta e suporte</span>
        <a class="mc-item" href="conta.html#perfil">${ic.perfil}Minha conta</a>
        <a class="mc-item" href="mailto:suporte@tsamateriaisemetalurgia.com.br">${ic.ajuda}Central de ajuda</a>
        <a class="mc-item" href="conta.html#privacidade">${ic.escudo}Privacidade e dados</a>
      </div>
      <div class="mc-sec">
        <a class="mc-item" href="/">${ic.site}Ir para o site TSA</a>
        <button type="button" class="mc-item mc-sair" id="mc-sair">${ic.sair}Sair</button>
      </div>`;
    popC.querySelector("#mc-sair").onclick = async () => { await sair(); location.replace("index.html"); };
  };
  desenharConta();
  const fechar = () => { popC.hidden = true; btnC.setAttribute("aria-expanded", "false"); };
  btnC.onclick = (e) => { e.stopPropagation(); const abrir = popC.hidden; popC.hidden = !abrir; btnC.setAttribute("aria-expanded", String(abrir)); };
  popC.addEventListener("click", (e) => e.stopPropagation());
  document.addEventListener("click", fechar);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fechar(); });
}
