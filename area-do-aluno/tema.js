// Preferências de aparência da área do aluno (por enquanto: alto contraste).
// Carregado no <head>, antes da página aparecer. Fica só neste navegador (localStorage "tsa_pref").
(function () {
  function ler() {
    try { var p = JSON.parse(localStorage.getItem("tsa_pref") || "{}"); return { contraste: !!p.contraste }; }
    catch (e) { return { contraste: false }; }
  }
  function aplicar(p) {
    var r = document.documentElement;
    if (p.contraste) r.setAttribute("data-contraste", "alto"); else r.removeAttribute("data-contraste");
  }
  var pref = ler();
  aplicar(pref);
  window.TSA_PREF = {
    ler: function () { return { contraste: pref.contraste }; },
    mudar: function (mudanca) {
      pref = { contraste: "contraste" in mudanca ? !!mudanca.contraste : pref.contraste };
      try { localStorage.setItem("tsa_pref", JSON.stringify(pref)); } catch (e) {}
      aplicar(pref);
      document.dispatchEvent(new CustomEvent("tsa-pref", { detail: pref }));
    },
  };
})();
