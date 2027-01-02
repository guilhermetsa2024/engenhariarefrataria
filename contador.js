// Contador de visitas da TSA — anônimo e agregado (veja /area-do-aluno/privacidade.html).
// Não usa cookies nem guarda dados pessoais: só avisa o servidor "uma página foi vista"
// e, na primeira página da visita, de qual site a pessoa veio (só o domínio, ex.: google.com).
// A marca "tsa_s" fica no navegador só enquanto a aba está aberta, para contar a visita uma vez.
(function () {
  try {
    if (navigator.webdriver) return;
    try { if (localStorage.getItem("tsa_nao_contar")) return; } catch (e) {}
    var nova = 0;
    try { if (!sessionStorage.getItem("tsa_s")) { sessionStorage.setItem("tsa_s", "1"); nova = 1; } } catch (e) {}
    var de = "";
    if (nova) { try { de = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) {} }
    var dados = JSON.stringify({ p: location.pathname, n: nova, r: de });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/visita", dados);
    else fetch("/api/visita", { method: "POST", body: dados, keepalive: true });
  } catch (e) {}
})();
