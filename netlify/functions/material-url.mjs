// Função do Netlify: libera um material complementar (PDF, PPT…) só para aluno
// logado, com e-mail confirmado, matriculado e usando a sessão mais recente.
// Endereço: /api/material-url?curso=<slug>&arquivo=<caminho no Storage>
//
// Os arquivos ficam no Firebase Storage (acesso direto bloqueado pelas regras),
// organizados por curso:  <slug-do-curso>/<arquivo>
// Ex.: engenharia-refratarios/apostila-modulo-1.pdf
import { resposta, verificarAluno, mesAtual } from "../lib/acesso.mjs";
import { FieldValue } from "firebase-admin/firestore";
import crypto from "node:crypto";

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

    // Soma o tamanho entregue neste mês, para o aviso de custos na Administração.
    // É uma estimativa: cada link gerado conta como um download completo.
    try {
      const [meta] = await file.getMetadata();
      const bytes = Number(meta.size) || 0;
      const mes = mesAtual();
      const refMes = ok.fb.db.doc(`uso_materiais/${mes}`);
      const refArq = ok.fb.db.doc(`uso_materiais/${mes}/arquivos/${crypto.createHash("sha1").update(arquivo).digest("hex")}`);
      await Promise.all([
        refMes.set({ bytes: FieldValue.increment(bytes), downloads: FieldValue.increment(1), atualizado_em: new Date() }, { merge: true }),
        refArq.set({ arquivo, bytes: FieldValue.increment(bytes), downloads: FieldValue.increment(1) }, { merge: true }),
      ]);
    } catch { /* o registro de uso nunca impede o download */ }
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
