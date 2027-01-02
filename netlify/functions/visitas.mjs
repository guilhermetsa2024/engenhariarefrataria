// Função do Netlify: resumo das visitas para o painel do administrador.
// Endereço: /api/visitas  (GET, só administradores)
import { resposta, verificarAdmin } from "../lib/acesso.mjs";
import { diaBrasilia } from "./visita.mjs";

const DIAS = 60; // 30 dias + os 30 anteriores, para comparar períodos

export default async (req) => {
  const ok = await verificarAdmin(req);
  if (ok instanceof Response) return ok;
  const { fb } = ok;

  const agora = Date.now();
  const nomes = Array.from({ length: DIAS }, (_, i) => diaBrasilia(agora - (DIAS - 1 - i) * 86400000));
  const docs = await fb.db.getAll(...nomes.map((d) => fb.db.doc(`visitas/${d}`)));

  const somas = { paginas: {}, estados: {}, cidades: {}, origens: {}, aparelhos: {} };
  const dias = docs.map((s, i) => {
    const v = s.exists ? s.data() : {};
    if (i >= DIAS - 30) { // agrupados só dos últimos 30 dias
      for (const campo of Object.keys(somas)) {
        for (const [k, n] of Object.entries(v[campo] || {})) {
          const nome = decodeURIComponent(k);
          somas[campo][nome] = (somas[campo][nome] || 0) + (Number(n) || 0);
        }
      }
    }
    return { dia: nomes[i], paginas_vistas: Number(v.paginas_vistas) || 0, visitas: Number(v.visitas) || 0 };
  });
  const top = (obj, qtd) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, qtd).map(([nome, n]) => ({ nome, n }));
  const total = (obj) => Object.values(obj).reduce((s, n) => s + n, 0);
  const mais_vistas = top(somas.paginas, 6).map(({ nome, n }) => ({ pagina: nome, vistas: n }));
  const geo = {
    estados: top(somas.estados, 6),
    cidades: top(somas.cidades, 6), cidades_total: total(somas.cidades),
    origens: top(somas.origens, 6),
    dispositivos: top(somas.aparelhos, 3),
  };
  return resposta(200, { dias, mais_vistas, geo });
};

export const config = {
  path: "/api/visitas",
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
