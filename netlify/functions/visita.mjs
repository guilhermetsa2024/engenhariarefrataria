// Função do Netlify: conta visitas ao site, de forma agregada e anônima.
// Endereço: /api/visita  (POST, enviado por /contador.js em cada página)
//
// Guarda SÓ números por dia: total de páginas vistas, visitas (sessões) e páginas
// mais vistas. Não guarda IP, nome, e-mail, navegador nem nada que identifique alguém.
// Documento: visitas/{AAAA-MM-DD}  (fuso de Brasília) — só o servidor lê e grava.
import { FieldValue } from "firebase-admin/firestore";
import { firebaseAdmin } from "../lib/acesso.mjs";

const ROBO = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|curl|wget|python|httpclient|headless|lighthouse|pingdom|uptime/i;
const vazio = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
export const diaBrasilia = (t = Date.now()) => new Date(t - 3 * 3600 * 1000).toISOString().slice(0, 10);

// "/cursos/engenharia-refratarios/index.html" -> "/cursos/engenharia-refratarios/"
export function limparPagina(p) {
  let s = String(p || "/").split(/[?#]/)[0].toLowerCase();
  if (!/^\/[a-z0-9\-_/.]*$/.test(s) || s.length > 80) return "/outra";
  s = s.replace(/index\.html$/, "");
  return s || "/";
}

export default async (req) => {
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const ua = req.headers.get("user-agent") || "";
  if (!ua || ROBO.test(ua)) return vazio();
  const origem = req.headers.get("origin");
  const { SITE_ORIGIN } = process.env;
  if (SITE_ORIGIN && origem && origem !== SITE_ORIGIN) return vazio();

  let corpo = {};
  try { corpo = JSON.parse((await req.text()).slice(0, 500)); } catch { return vazio(); }
  const fb = firebaseAdmin();
  if (!fb) return vazio();

  const pagina = encodeURIComponent(limparPagina(corpo.p));
  const novaVisita = corpo.n === 1 ? 1 : 0;
  try {
    await fb.db.doc(`visitas/${diaBrasilia()}`).set({
      paginas_vistas: FieldValue.increment(1),
      visitas: FieldValue.increment(novaVisita),
      paginas: { [pagina]: FieldValue.increment(1) },
    }, { merge: true });
  } catch (e) {
    console.error("visita: falha ao gravar", e && e.code);
  }
  return vazio();
};

export const config = {
  path: "/api/visita",
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
