// Função do Netlify: resumo das visitas para o painel do administrador.
// Endereço: /api/visitas  (GET, só administradores)
import { resposta, verificarAdmin } from "../lib/acesso.mjs";
import { diaBrasilia } from "./visita.mjs";

const DIAS = 30;

export default async (req) => {
  const ok = await verificarAdmin(req);
  if (ok instanceof Response) return ok;
  const { fb } = ok;

  const agora = Date.now();
  const nomes = Array.from({ length: DIAS }, (_, i) => diaBrasilia(agora - (DIAS - 1 - i) * 86400000));
  const docs = await fb.db.getAll(...nomes.map((d) => fb.db.doc(`visitas/${d}`)));

  const paginas30 = {};
  const dias = docs.map((s, i) => {
    const v = s.exists ? s.data() : {};
    for (const [k, n] of Object.entries(v.paginas || {})) {
      const nome = decodeURIComponent(k);
      paginas30[nome] = (paginas30[nome] || 0) + (Number(n) || 0);
    }
    return { dia: nomes[i], paginas_vistas: Number(v.paginas_vistas) || 0, visitas: Number(v.visitas) || 0 };
  });
  const mais_vistas = Object.entries(paginas30).sort((a, b) => b[1] - a[1]).slice(0, 6)
    .map(([pagina, vistas]) => ({ pagina, vistas }));
  return resposta(200, { dias, mais_vistas });
};

export const config = {
  path: "/api/visitas",
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
