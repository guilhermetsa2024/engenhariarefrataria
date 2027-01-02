// Função do Netlify: conta visitas ao site, de forma agregada e anônima.
// Endereço: /api/visita  (POST, enviado por /contador.js em cada página)
//
// Guarda SÓ números por dia: total de páginas vistas, visitas (sessões), páginas
// mais vistas e, por visita, contagens de estado/cidade (aproximados pela conexão,
// fornecidos pelo Netlify), origem (Google, Instagram…) e tipo de aparelho.
// Não guarda IP, nome, e-mail, navegador nem nada que identifique alguém.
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

const limpo = (t, max = 40) => String(t || "").replace(/[\u0000-\u001f\u007f<>"]/g, "").trim().slice(0, max);

export function origemDe(host, siteHost) {
  const h = limpo(host, 80).toLowerCase().replace(/^www\./, "");
  if (!h || (siteHost && h === siteHost.replace(/^www\./, ""))) return "Direto / link salvo";
  const regras = [
    [/(^|\.)google\./, "Google"], [/(^|\.)(bing\.com|duckduckgo\.com|yahoo\.|ecosia\.org)/, "Outros buscadores"],
    [/(^|\.)instagram\.com$/, "Instagram"], [/(^|\.)(linkedin\.com|lnkd\.in)$/, "LinkedIn"],
    [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "Facebook"], [/(^|\.)(whatsapp\.com|wa\.me)$/, "WhatsApp"],
    [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"], [/(^|\.)(t\.co|x\.com|twitter\.com)$/, "X (Twitter)"],
    [/(^|\.)(tsametalurgia|tsamateriaisemetalurgia|engenhariarefrataria)\.com\.br$/, "Direto / link salvo"],
  ];
  for (const [re, nome] of regras) if (re.test(h)) return nome;
  return "Outros sites";
}

export function aparelhoDe(ua) {
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return "Tablet";
  if (/Mobi|iPhone|Android/i.test(ua)) return "Celular";
  return "Computador";
}

export function lugarDe(geo) {
  const pais = limpo(geo?.country?.code, 3).toUpperCase();
  if (!pais) return null;
  const cidade = limpo(geo?.city);
  if (pais === "BR") {
    const uf = limpo(geo?.subdivision?.code, 3).toUpperCase();
    if (!/^[A-Z]{2}$/.test(uf)) return null;
    return { estado: uf, cidade: cidade ? `${cidade} · ${uf}` : "" };
  }
  return { estado: `pais:${pais}`, cidade: cidade ? `${cidade} (${pais})` : "" };
}

export default async (req, context) => {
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
  const doc = {
    paginas_vistas: FieldValue.increment(1),
    visitas: FieldValue.increment(novaVisita),
    paginas: { [pagina]: FieldValue.increment(1) },
  };
  // detalhes contados uma vez por visita (na primeira página dela)
  if (novaVisita) {
    const um = FieldValue.increment(1);
    const siteHost = SITE_ORIGIN ? new URL(SITE_ORIGIN).hostname : "";
    doc.origens = { [encodeURIComponent(origemDe(corpo.r, siteHost))]: um };
    doc.aparelhos = { [encodeURIComponent(aparelhoDe(ua))]: um };
    const lugar = lugarDe(context && context.geo);
    if (lugar) {
      doc.estados = { [encodeURIComponent(lugar.estado)]: um };
      if (lugar.cidade) doc.cidades = { [encodeURIComponent(lugar.cidade)]: um };
    }
  }
  try {
    await fb.db.doc(`visitas/${diaBrasilia()}`).set(doc, { merge: true });
  } catch (e) {
    console.error("visita: falha ao gravar", e && e.code);
  }
  return vazio();
};

export const config = {
  path: "/api/visita",
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
