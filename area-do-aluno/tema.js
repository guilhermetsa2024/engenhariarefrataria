// Preferências de aparência da área do aluno: alto contraste e tamanho do texto.
// Carregado no <head>, antes da página aparecer. Fica só neste navegador (localStorage "tsa_pref").
(function () {
  function ler() {
    var OK = { pequeno: 1, normal: 1, grande: 1, maior: 1 };
    try { var p = JSON.parse(localStorage.getItem("tsa_pref") || "{}"); return { contraste: !!p.contraste, texto: OK[p.texto] ? p.texto : "normal" }; }
    catch (e) { return { contraste: false, texto: "normal" }; }
  }
  function aplicar(p) {
    var r = document.documentElement;
    if (p.contraste) r.setAttribute("data-contraste", "alto"); else r.removeAttribute("data-contraste");
    if (p.texto && p.texto !== "normal") r.setAttribute("data-texto", p.texto); else r.removeAttribute("data-texto");
  }
  var pref = ler();
  aplicar(pref);
  window.TSA_PREF = {
    ler: function () { return { contraste: pref.contraste, texto: pref.texto }; },
    mudar: function (mudanca) {
      pref = { contraste: "contraste" in mudanca ? !!mudanca.contraste : pref.contraste, texto: mudanca.texto || pref.texto };
      try { localStorage.setItem("tsa_pref", JSON.stringify(pref)); } catch (e) {}
      aplicar(pref);
      document.dispatchEvent(new CustomEvent("tsa-pref", { detail: pref }));
    },
  };
})();
