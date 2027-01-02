// Preferências de aparência da área do aluno (tema, alto contraste e tamanho do texto).
// Carregado no <head>, antes da página aparecer, para não piscar a cor errada.
// Fica só neste navegador (localStorage "tsa_pref").
(function () {
  var PADRAO = { tema: "escuro", contraste: false, texto: "normal" };
  function ler() {
    try { return Object.assign({}, PADRAO, JSON.parse(localStorage.getItem("tsa_pref") || "{}")); }
    catch (e) { return Object.assign({}, PADRAO); }
  }
  var escuroAparelho = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function aplicar(p) {
    var r = document.documentElement;
    var tema = p.tema === "auto" ? (escuroAparelho && !escuroAparelho.matches ? "claro" : "escuro") : p.tema;
    r.setAttribute("data-tema", tema === "claro" ? "claro" : "escuro");
    if (p.contraste) r.setAttribute("data-contraste", "alto"); else r.removeAttribute("data-contraste");
    if (p.texto && p.texto !== "normal") r.setAttribute("data-texto", p.texto); else r.removeAttribute("data-texto");
  }
  var pref = ler();
  aplicar(pref);
  if (escuroAparelho && escuroAparelho.addEventListener) escuroAparelho.addEventListener("change", function () { if (pref.tema === "auto") aplicar(pref); });
  window.TSA_PREF = {
    ler: function () { return Object.assign({}, pref); },
    mudar: function (mudanca) {
      pref = Object.assign({}, pref, mudanca);
      try { localStorage.setItem("tsa_pref", JSON.stringify(pref)); } catch (e) {}
      aplicar(pref);
      document.dispatchEvent(new CustomEvent("tsa-pref", { detail: pref }));
    },
  };
})();
