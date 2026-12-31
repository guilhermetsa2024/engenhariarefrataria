// Verificação de acesso compartilhada pelas funções de vídeo e de materiais.
// Confere: origem do pedido, login válido (token do Firebase), e-mail confirmado,
// sessão mais recente da conta e matrícula ativa no curso.
//
// Variáveis de ambiente (Netlify → Site configuration → Environment variables):
//   FIREBASE_PROJECT_ID      ex.: tsa-area-do-aluno
//   FIREBASE_CLIENT_EMAIL    e-mail da conta de serviço (…@….iam.gserviceaccount.com)
//   FIREBASE_PRIVATE_KEY     chave privada da conta de serviço (secreta!)
//   FIREBASE_STORAGE_BUCKET  ex.: tsa-area-do-aluno.firebasestorage.app  (para os materiais)
//   SITE_ORIGIN (opcional)   https://www.tsametalurgia.com.br
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

export const resposta = (status, corpo) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });

export function firebaseAdmin() {
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, FIREBASE_STORAGE_BUCKET, FIREBASE_AUTH_EMULATOR_HOST } = process.env;
  if (!getApps().length) {
    if (FIREBASE_AUTH_EMULATOR_HOST) {
      initializeApp({ projectId: FIREBASE_PROJECT_ID }); // só em testes locais
    } else {
      if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) return null;
      initializeApp({
        credential: cert({
          projectId: FIREBASE_PROJECT_ID,
          clientEmail: FIREBASE_CLIENT_EMAIL,
          privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
        }),
        storageBucket: FIREBASE_STORAGE_BUCKET || undefined,
      });
    }
  }
  return { auth: getAuth(), db: getFirestore(), storage: () => getStorage().bucket() };
}

const SLUG = /^[a-z0-9-]{1,64}$/;

// Devolve { uid, fb } se o aluno pode acessar o curso, ou uma Response de erro.
export async function verificarAluno(req, curso) {
  const fb = firebaseAdmin();
  if (!fb) return resposta(500, { erro: "Servidor ainda não configurado." });
  if (req.method !== "GET") return resposta(405, { erro: "Método não permitido." });

  const origem = req.headers.get("origin");
  const { SITE_ORIGIN } = process.env;
  if (SITE_ORIGIN && origem && origem !== SITE_ORIGIN) return resposta(403, { erro: "Origem não permitida." });
  if (!SLUG.test(curso || "")) return resposta(400, { erro: "Requisição inválida." });

  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return resposta(401, { erro: "Entre novamente." });

  // 1) Login válido? (assinatura, validade e se a conta não foi desativada/revogada)
  let dados;
  try { dados = await fb.auth.verifyIdToken(token, true); }
  catch { return resposta(401, { erro: "Sessão expirada. Entre novamente." }); }
  if (!dados.email_verified) return resposta(403, { erro: "Confirme seu e-mail para acessar as aulas." });
  const uid = dados.uid;

  // 2) Uma sessão por conta: o login mais recente vence.
  //    auth_time = momento do login; vem dentro do token assinado, não dá para forjar.
  const loginEm = Number(dados.auth_time) || 0;
  const refSessao = fb.db.doc(`sessoes/${uid}`);
  const situacao = await fb.db.runTransaction(async (t) => {
    const atual = await t.get(refSessao);
    const registrado = atual.exists ? Number(atual.data().auth_time) || 0 : 0;
    if (loginEm < registrado) return "antiga";
    if (loginEm > registrado) t.set(refSessao, { auth_time: loginEm, atualizado_em: new Date() });
    return "ok";
  });
  if (situacao === "antiga") {
    return resposta(409, { erro: "Sua conta foi acessada em outro dispositivo, então esta sessão foi encerrada. Entre novamente." });
  }

  // 3) Matrícula ativa no curso?
  const mat = await fb.db.doc(`matriculas/${uid}__${curso}`).get();
  if (!mat.exists) return resposta(403, { erro: "Você não tem acesso a este curso." });
  const expira = mat.data().expira_em;
  if (expira && expira.toDate() <= new Date()) return resposta(403, { erro: "Seu acesso a este curso expirou." });

  return { uid, fb };
}

// Devolve { uid, fb } se quem pede é administrador (documento em admins/{uid}), ou uma Response de erro.
export async function verificarAdmin(req) {
  const fb = firebaseAdmin();
  if (!fb) return resposta(500, { erro: "Servidor ainda não configurado." });
  if (req.method !== "GET") return resposta(405, { erro: "Método não permitido." });
  const origem = req.headers.get("origin");
  const { SITE_ORIGIN } = process.env;
  if (SITE_ORIGIN && origem && origem !== SITE_ORIGIN) return resposta(403, { erro: "Origem não permitida." });
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return resposta(401, { erro: "Entre novamente." });
  let dados;
  try { dados = await fb.auth.verifyIdToken(token, true); }
  catch { return resposta(401, { erro: "Sessão expirada. Entre novamente." }); }
  const adm = await fb.db.doc(`admins/${dados.uid}`).get();
  if (!adm.exists) return resposta(403, { erro: "Apenas administradores." });
  return { uid: dados.uid, fb };
}

// Mês atual no formato AAAA-MM (fuso de Brasília), usado para somar os downloads do mês
export function mesAtual() {
  return new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 7);
}
