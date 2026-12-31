// Função do Netlify: libera um material complementar (PDF, PPT…) só para aluno
// logado, com e-mail confirmado, matriculado e usando a sessão mais recente.
// Endereço: /api/material-url?curso=<slug>&arquivo=<caminho no Storage>
//
// Os arquivos ficam no Firebase Storage (acesso direto bloqueado pelas regras),
// organizados por curso:  <slug-do-curso>/<arquivo>
// Ex.: engenharia-refratarios/apostila-modulo-1.pdf
import { resposta, verificarAluno } from "../lib/acesso.mjs";

const VALIDADE_MS = 5 * 60 * 1000; // o link de download vale 5 minutos
const ARQUIVO = /^[a-z0-9-]{1,64}\/[A-Za-z0-9._-]{1,120}$/; // curso/arquivo.ext, sem subpastas

export default async (req) => {
  const p = new URL(req.url).searchParams;
  const curso = p.get("curso") || "", arquivo = p.get("arquivo") || "";
  if (!ARQUIVO.test(arquivo) || !arquivo.startsWith(curso + "/") || arquivo.includes("..")) {
    return resposta(400, { erro: "Requisição inválida." });
  }

  const ok = await verificarAluno(req, curso);
  if (ok instanceof Response) return ok;

  try {
    const file = ok.fb.storage().file(arquivo);
    const [existe] = await file.exists();
    if (!existe) return resposta(404, { erro: "Material ainda não disponível." });
    const nome = arquivo.split("/").pop();
    const [url] = await file.getSignedUrl({
      version: "v4",
      action: "read",
      expires: Date.now() + VALIDADE_MS,
      responseDisposition: `attachment; filename="${nome}"`,
    });
    return resposta(200, { url });
  } catch {
    return resposta(500, { erro: "Não foi possível gerar o link do material." });
  }
};

export const config = {
  path: "/api/material-url",
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
