// Função do Netlify: libera o vídeo de uma aula só para aluno logado, matriculado
// e usando a sessão mais recente da conta.
// Endereço: /api/video-url?aula=<id-da-aula>
//
// Variáveis de ambiente (Netlify → Site configuration → Environment variables):
//   SUPABASE_URL                 https://xxxx.supabase.co
//   SUPABASE_SERVICE_ROLE_KEY    chave service_role (secreta!)
//   BUNNY_LIBRARY_ID             ID da biblioteca no Bunny Stream
//   BUNNY_TOKEN_KEY              "Token Authentication Key" da biblioteca (Security)
//   SITE_ORIGIN (opcional)       https://www.tsametalurgia.com.br
import crypto from "node:crypto";

const VALIDADE_SEGUNDOS = 2 * 60 * 60; // link do vídeo vale 2 horas
const ID_AULA = /^[a-z0-9-]{1,64}$/i;

const resposta = (status, corpo) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });

// Lê o conteúdo do token (já validado pelo Supabase no passo 1)
function payloadDoToken(token) {
  try {
    const parte = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(Buffer.from(parte, "base64").toString("utf8"));
  } catch {
    return {};
  }
}

export default async (req) => {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, BUNNY_LIBRARY_ID, BUNNY_TOKEN_KEY, SITE_ORIGIN } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !BUNNY_LIBRARY_ID || !BUNNY_TOKEN_KEY) {
    return resposta(500, { erro: "Servidor de vídeo ainda não configurado." });
  }
  if (req.method !== "GET") return resposta(405, { erro: "Método não permitido." });

  // Só aceita chamadas vindas do próprio site
  const origem = req.headers.get("origin");
  if (SITE_ORIGIN && origem && origem !== SITE_ORIGIN) return resposta(403, { erro: "Origem não permitida." });

  const aula = new URL(req.url).searchParams.get("aula") || "";
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!ID_AULA.test(aula) || !token) return resposta(400, { erro: "Requisição inválida." });

  const admin = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` };

  // 1) A sessão é válida? (o Supabase confere a assinatura e se não expirou)
  const ru = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` },
  });
  if (!ru.ok) return resposta(401, { erro: "Sessão expirada. Entre novamente." });
  const usuario = await ru.json();
  const sessao = payloadDoToken(token).session_id;
  if (!usuario?.id || !sessao) return resposta(401, { erro: "Sessão inválida. Entre novamente." });

  // 2) É a sessão mais recente da conta? (impede a mesma senha em 2 lugares ao mesmo tempo)
  const rs = await fetch(
    `${SUPABASE_URL}/rest/v1/sessao_ativa?user_id=eq.${usuario.id}&select=session_id`,
    { headers: admin }
  );
  const [ativa] = rs.ok ? await rs.json() : [];
  if (ativa && ativa.session_id !== sessao) {
    return resposta(409, { erro: "Sua conta foi acessada em outro dispositivo, então esta sessão foi encerrada. Entre novamente." });
  }
  if (!ativa) {
    await fetch(`${SUPABASE_URL}/rest/v1/sessao_ativa`, {
      method: "POST",
      headers: { ...admin, "content-type": "application/json", Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({ user_id: usuario.id, session_id: sessao }),
    });
  }

  // 3) Qual vídeo pertence a essa aula, e de qual curso?
  const rv = await fetch(
    `${SUPABASE_URL}/rest/v1/aulas_video?aula_id=eq.${encodeURIComponent(aula)}&select=curso_slug,bunny_video_id`,
    { headers: admin }
  );
  const [video] = rv.ok ? await rv.json() : [];
  if (!video) return resposta(404, { erro: "Vídeo desta aula ainda não foi publicado." });

  // 4) O aluno está matriculado nesse curso, com acesso dentro do prazo?
  const rm = await fetch(
    `${SUPABASE_URL}/rest/v1/matriculas?user_id=eq.${usuario.id}&curso_slug=eq.${encodeURIComponent(video.curso_slug)}` +
      `&select=expira_em`,
    { headers: admin }
  );
  const matriculas = rm.ok ? await rm.json() : [];
  const valida = matriculas.some((m) => !m.expira_em || new Date(m.expira_em) > new Date());
  if (!valida) return resposta(403, { erro: "Você não tem acesso a este curso." });

  // 5) Link assinado e temporário do Bunny Stream
  const expira = Math.floor(Date.now() / 1000) + VALIDADE_SEGUNDOS;
  const assinatura = crypto
    .createHash("sha256")
    .update(BUNNY_TOKEN_KEY + video.bunny_video_id + expira)
    .digest("hex");

  const url =
    `https://iframe.mediadelivery.net/embed/${encodeURIComponent(BUNNY_LIBRARY_ID)}/${encodeURIComponent(video.bunny_video_id)}` +
    `?token=${assinatura}&expires=${expira}&autoplay=false&preload=true&responsive=true`;

  return resposta(200, { url, expira });
};

// Limite: no máximo 30 pedidos por minuto por endereço IP (bloqueia robôs e força bruta)
export const config = {
  path: "/api/video-url",
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
