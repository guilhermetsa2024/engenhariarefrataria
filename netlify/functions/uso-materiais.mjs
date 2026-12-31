// Função do Netlify: resumo de uso dos materiais (PDFs) para o aviso de custos
// na página de Administração. Só administradores.
// Endereço: /api/uso-materiais
//
// Compara com a faixa gratuita do Firebase Storage no plano Blaze
// (valores da tabela de preços do Firebase em dez/2026 — confira se mudaram):
//   armazenamento: 5 GB   |   downloads: 100 GB por mês
import { resposta, verificarAdmin, mesAtual } from "../lib/acesso.mjs";

const GB = 1024 ** 3;
const LIMITE_ARMAZENADO = 5 * GB;
const LIMITE_DOWNLOAD_MES = 100 * GB;

export default async (req) => {
  const ok = await verificarAdmin(req);
  if (ok instanceof Response) return ok;
  const { fb } = ok;

  // Materiais ainda não ativados (sem bucket configurado / plano gratuito)
  if (!process.env.FIREBASE_STORAGE_BUCKET) {
    return resposta(200, { ativo: false, limites: { armazenado: LIMITE_ARMAZENADO, baixado_mes: LIMITE_DOWNLOAD_MES } });
  }

  try {
    const [arquivos] = await fb.storage().getFiles();
    const armazenado = arquivos.reduce((s, f) => s + (Number(f.metadata && f.metadata.size) || 0), 0);
    const maiores = arquivos
      .map((f) => ({ arquivo: f.name, bytes: Number(f.metadata && f.metadata.size) || 0 }))
      .sort((a, b) => b.bytes - a.bytes).slice(0, 3);

    const mes = mesAtual();
    const docMes = await fb.db.doc(`uso_materiais/${mes}`).get();
    const uso = docMes.exists ? docMes.data() : {};
    const top = await fb.db.collection(`uso_materiais/${mes}/arquivos`).orderBy("bytes", "desc").limit(3).get();

    return resposta(200, {
      ativo: true,
      mes,
      armazenado,
      qtd_arquivos: arquivos.length,
      maiores_arquivos: maiores,
      baixado_mes: Number(uso.bytes) || 0,
      downloads_mes: Number(uso.downloads) || 0,
      mais_baixados: top.docs.map((d) => d.data()),
      limites: { armazenado: LIMITE_ARMAZENADO, baixado_mes: LIMITE_DOWNLOAD_MES },
    });
  } catch {
    return resposta(500, { erro: "Não foi possível ler o uso dos materiais." });
  }
};

export const config = {
  path: "/api/uso-materiais",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
