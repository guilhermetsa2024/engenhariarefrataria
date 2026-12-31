// Armazenamento do MODO DEMONSTRAÇÃO (só usado enquanto o Supabase não está ligado).
// Na prévia do Claude, guarda os dados no banco do próprio artefato, para que os
// cadastros fiquem salvos entre páginas e aparelhos. Em qualquer outro lugar,
// usa o armazenamento do navegador. Senhas NUNCA são guardadas na demonstração.

const memoria = {};
const local = {
  get(k, def) {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; }
    catch { return k in memoria ? memoria[k] : def; }
  },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { memoria[k] = v; } },
  del(k) { try { localStorage.removeItem(k); } catch { delete memoria[k]; } },
};

let _db;
async function banco() {
  if (_db !== undefined) return _db;
  const use = window.claude && window.claude.use;
  if (!use) return (_db = null);
  _db = await Promise.race([
    window.claude.use("db").catch(() => null),
    new Promise((r) => setTimeout(() => r(null), 8000)),
  ]);
  return _db;
}

export const idDe = (email) => String(email || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 120);

// Coleções: alunos, matriculas, progresso, demo (sessão)
export async function ler(col, id) {
  const db = await banco();
  if (db) {
    try {
      const s = await db.doc(`${col}/${id}`).get();
      return s.exists ? { ...s.data() } : null;
    } catch { /* cai para o navegador */ }
  }
  return local.get(`tsa_demo_${col}`, {})[id] || null;
}

export async function gravar(col, id, obj) {
  const db = await banco();
  if (db) {
    try { await db.doc(`${col}/${id}`).set(obj); return; } catch { /* cai para o navegador */ }
  }
  const m = local.get(`tsa_demo_${col}`, {}); m[id] = obj; local.set(`tsa_demo_${col}`, m);
}

export async function apagar(col, id) {
  const db = await banco();
  if (db) {
    try { await db.doc(`${col}/${id}`).delete(); return; } catch { /* cai para o navegador */ }
  }
  const m = local.get(`tsa_demo_${col}`, {}); delete m[id]; local.set(`tsa_demo_${col}`, m);
}

export async function listar(col) {
  const db = await banco();
  if (db) {
    try {
      const s = await db.collection(col).get();
      return s.docs.map((d) => ({ ...d.data() }));
    } catch { /* cai para o navegador */ }
  }
  return Object.values(local.get(`tsa_demo_${col}`, {}));
}

// Sessão da demonstração: guardada no navegador e, na prévia, também no banco
export async function sessao() {
  const u = local.get("tsa_demo_user", null);
  if (u) return u;
  const s = await ler("demo", "sessao");
  return s && s.alunoId ? await ler("alunos", s.alunoId) : null;
}
export async function abrirSessao(aluno) {
  local.set("tsa_demo_user", aluno);
  await gravar("demo", "sessao", { alunoId: aluno.id, em: new Date().toISOString() });
}
export async function fecharSessao() {
  local.del("tsa_demo_user");
  await apagar("demo", "sessao");
}

export const navegador = local;
