// Função do Netlify: libera o vídeo de uma aula só para aluno logado, com e-mail
// confirmado, matriculado e usando a sessão mais recente da conta.
// Endereço: /api/video-url?aula=<id-da-aula>
//
// Variáveis de ambiente, além das do Firebase (ver netlify/lib/acesso.mjs):
//   BUNNY_LIBRARY_ID   ID da biblioteca no Bunny Stream
//   BUNNY_TOKEN_KEY    "Token Authentication Key" da biblioteca (Security)
import crypto from "node:crypto";
import { resposta, firebaseAdmin, verificarAluno } from "../lib/acesso.mjs";

const VALIDADE_SEGUNDOS = 2 * 60 * 60; // link do vídeo vale 2 horas
const ID_AULA = /^[a-z0-9-]{1,64}$/i;

export default async (req) => {
  const { BUNNY_LIBRARY_ID, BUNNY_TOKEN_KEY } = process.env;
  if (!BUNNY_LIBRARY_ID || !BUNNY_TOKEN_KEY) return resposta(500, { erro: "Servidor de vídeo ainda não configurado." });

  const aula = new URL(req.url).searchParams.get("aula") || "";
  if (!ID_AULA.test(aula)) return resposta(400, { erro: "Requisição inválida." });

  const fb = firebaseAdmin();
  if (!fb) return resposta(500, { erro: "Servidor ainda não configurado." });

  // Qual vídeo pertence a essa aula, e de qual curso? (coleção que só o servidor lê)
  const doc = await fb.db.doc(`aulas_video/${aula}`).get();
  if (!doc.exists) return resposta(404, { erro: "Vídeo desta aula ainda não foi publicado." });
  const { curso, bunny_video_id: videoId } = doc.data();

  const ok = await verificarAluno(req, curso);
  if (ok instanceof Response) return ok;

  // Link assinado e temporário do Bunny Stream
  const expira = Math.floor(Date.now() / 1000) + VALIDADE_SEGUNDOS;
  const assinatura = crypto.createHash("sha256").update(BUNNY_TOKEN_KEY + videoId + expira).digest("hex");
  const url =
    `https://iframe.mediadelivery.net/embed/${encodeURIComponent(BUNNY_LIBRARY_ID)}/${encodeURIComponent(videoId)}` +
    `?token=${assinatura}&expires=${expira}&autoplay=false&preload=true&responsive=true`;

  return resposta(200, { url, expira });
};

// Limite: no máximo 30 pedidos por minuto por endereço IP (bloqueia robôs e força bruta)
export const config = {
  path: "/api/video-url",
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
