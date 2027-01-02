// Função do Netlify: exclui a conta do aluno e todos os dados dele (LGPD, art. 18, VI).
// Endereço: /api/excluir-conta   (POST, com o token de login do próprio aluno)
//
// Apaga: progresso, calendário de estudo, matrículas, sessão, perfil e o próprio login (Firebase Auth).
// Exige login confirmado há menos de 10 minutos (a página pede a senha ou o Google
// de novo), para que um computador esquecido aberto não sirva para apagar a conta.
import { resposta, firebaseAdmin } from "../lib/acesso.mjs";

const JANELA_CONFIRMACAO_S = 10 * 60;

async function apagarConsulta(db, consulta) {
  // apaga em lotes de até 400 documentos
  for (;;) {
    const s = await consulta.limit(400).get();
    if (s.empty) return;
    const lote = db.batch();
    s.docs.forEach((d) => lote.delete(d.ref));
    await lote.commit();
    if (s.size < 400) return;
  }
}

export default async (req) => {
  const fb = firebaseAdmin();
  if (!fb) return resposta(500, { erro: "Servidor ainda não configurado." });
  if (req.method !== "POST") return resposta(405, { erro: "Método não permitido." });

  const origem = req.headers.get("origin");
  const { SITE_ORIGIN } = process.env;
  if (SITE_ORIGIN && origem !== SITE_ORIGIN) return resposta(403, { erro: "Origem não permitida." });

  let corpo = {};
  try { corpo = await req.json(); } catch { /* corpo inválido */ }
  if (!corpo || corpo.confirmacao !== "EXCLUIR") return resposta(400, { erro: "Confirmação ausente." });

  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return resposta(401, { erro: "Entre novamente." });
  let dados;
  try { dados = await fb.auth.verifyIdToken(token, true); }
  catch { return resposta(401, { erro: "Sessão expirada. Entre novamente." }); }

  const agora = Math.floor(Date.now() / 1000);
  if (!dados.auth_time || agora - Number(dados.auth_time) > JANELA_CONFIRMACAO_S) {
    return resposta(401, { erro: "Por segurança, confirme sua senha (ou sua conta Google) e tente de novo." });
  }
  const uid = dados.uid;

  // Conta de administrador não se exclui por aqui (evita trancar a gestão do site).
  if ((await fb.db.doc(`admins/${uid}`).get()).exists) {
    return resposta(403, { erro: "Esta é uma conta de administrador. Remova o acesso de administrador no Firebase antes de excluí-la." });
  }

  try {
    await apagarConsulta(fb.db, fb.db.collection("progresso").where("user_id", "==", uid));
    await apagarConsulta(fb.db, fb.db.collection("estudo").where("user_id", "==", uid));
    await apagarConsulta(fb.db, fb.db.collection("matriculas").where("user_id", "==", uid));
    await fb.db.doc(`sessoes/${uid}`).delete();
    await fb.db.doc(`perfis/${uid}`).delete();
    await fb.auth.deleteUser(uid);
  } catch (e) {
    console.error("excluir-conta falhou", uid, e && e.code);
    return resposta(500, { erro: "Não foi possível concluir a exclusão. Tente de novo ou fale com a TSA pelo canal de privacidade." });
  }
  return resposta(200, { ok: true });
};

export const config = {
  path: "/api/excluir-conta",
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
