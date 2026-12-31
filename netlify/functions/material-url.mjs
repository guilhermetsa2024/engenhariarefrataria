// Função do Netlify: libera um material complementar (PDF, PPT…) só para aluno
// logado, matriculado e usando a sessão mais recente da conta.
// Endereço: /api/material-url?curso=<slug>&arquivo=<caminho no bucket>
//
// Os arquivos ficam no Supabase Storage, num bucket PRIVADO chamado "materiais",
// organizados por curso:  materiais/<slug-do-curso>/<arquivo>
// Ex.: engenharia-refratarios/apostila-modulo-1.pdf
//
// Usa as mesmas variáveis da função de vídeo (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
// SITE_ORIGIN opcional).

const VALIDADE_SEGUNDOS = 5 * 60; // o link de download vale 5 minutos
const SLUG = /^[a-z0-9-]{1,64}$/;
const ARQUIVO = /^[a-z0-9-]{1,64}\/[A-Za-z0-9._-]{1,120}$/; // curso/arquivo.ext, sem ".." nem subpastas

const resposta = (status, corpo) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });

function payloadDoToken(token) {
  try {
    const parte = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(Buffer.from(parte, "base64").toString("utf8"));
  } catch { return {}; }
}

export default async (req) => {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SITE_ORIGIN } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return resposta(500, { erro: "Servidor ainda não configurado." });
  if (req.method !== "GET") return resposta(405, { erro: "Método não permitido." });
  const origem = req.headers.get("origin");
  if (SITE_ORIGIN && origem && origem !== SITE_ORIGIN) return resposta(403, { erro: "Origem não permitida." });

  const p = new URL(req.url).searchParams;
  const curso = p.get("curso") || "", arquivo = p.get("arquivo") || "";
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!SLUG.test(curso) || !ARQUIVO.test(arquivo) || !arquivo.startsWith(curso + "/") || arquivo.includes("..") || !token) {
    return resposta(400, { erro: "Requisição inválida." });
  }

  const admin = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` };

  // 1) sessão válida
  const ru = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` } });
  if (!ru.ok) return resposta(401, { erro: "Sessão expirada. Entre novamente." });
  const usuario = await ru.json();
  const sessao = payloadDoToken(token).session_id;
  if (!usuario?.id || !sessao) return resposta(401, { erro: "Sessão inválida. Entre novamente." });

  // 2) sessão mais recente da conta
  const rs = await fetch(`${SUPABASE_URL}/rest/v1/sessao_ativa?user_id=eq.${usuario.id}&select=session_id`, { headers: admin });
  const [ativa] = rs.ok ? await rs.json() : [];
  if (ativa && ativa.session_id !== sessao) {
    return resposta(409, { erro: "Sua conta foi acessada em outro dispositivo. Entre novamente." });
  }

  // 3) matrícula ativa no curso do arquivo
  const rm = await fetch(`${SUPABASE_URL}/rest/v1/matriculas?user_id=eq.${usuario.id}&curso_slug=eq.${encodeURIComponent(curso)}&select=expira_em`, { headers: admin });
  const matriculas = rm.ok ? await rm.json() : [];
  if (!matriculas.some((m) => !m.expira_em || new Date(m.expira_em) > new Date())) {
    return resposta(403, { erro: "Você não tem acesso a este curso." });
  }

  // 4) link assinado e temporário do Supabase Storage
  const caminho = arquivo.split("/").map(encodeURIComponent).join("/");
  const rl = await fetch(`${SUPABASE_URL}/storage/v1/object/sign/materiais/${caminho}`, {
    method: "POST",
    headers: { ...admin, "content-type": "application/json" },
    body: JSON.stringify({ expiresIn: VALIDADE_SEGUNDOS }),
  });
  const assinado = rl.ok ? await rl.json() : null;
  const rel = assinado?.signedURL || assinado?.signedUrl;
  if (!rel) return resposta(404, { erro: "Material ainda não disponível." });

  const nome = arquivo.split("/").pop();
  return resposta(200, { url: `${SUPABASE_URL}/storage/v1${rel}${rel.includes("?") ? "&" : "?"}download=${encodeURIComponent(nome)}` });
};

export const config = {
  path: "/api/material-url",
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
