// Botão "Voltar": volta para a página anterior do site; se a pessoa chegou direto, vai para "Meus cursos".
document.querySelectorAll("[data-voltar]").forEach((a) => a.addEventListener("click", (e) => {
  try {
    if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) {
      e.preventDefault(); history.back();
    }
  } catch (_) { /* segue o link */ }
}));
