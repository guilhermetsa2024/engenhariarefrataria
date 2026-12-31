// Camada única de dados da Área do Aluno.
// Funciona em dois modos: Supabase (real) ou demonstração (demo-store.js).
import { CONFIG } from "./config.js";

export const MODO_DEMO = !CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_ANON_KEY;

// A biblioteca do Supabase fica hospedada no PRÓPRIO site (pasta vendor/),
// com verificação de integridade: se alguém alterar o arquivo, o navegador recusa.
const SUPABASE_JS = "vendor/supabase-2.121.0.js";
const SUPABASE_SRI = "sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p";

export const SENHA_MINIMA = 8;

function carregarScript(src, integrity) {
  return new Promise((ok, falha) => {
    const s = document.createElement("script");
    s.src = src; s.integrity = integrity; s.crossOrigin = "anonymous";
    s.onload = ok; s.onerror = () => falha(new Error("Não foi possível carregar o módulo de login."));
    document.head.appendChild(s);
  });
}

let _sb = null;
async function sb() {
  if (MODO_DEMO) return null;
  if (!_sb) {
    if (!window.supabase) await carregarScript(SUPABASE_JS, SUPABASE_SRI);
    _sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return _sb;
}
export { sb as supabaseClient };

// Marca ESTA sessão como a única válida da conta (o login mais recente vence).
// O servidor lê o identificador da própria sessão assinada, então não dá para forjar.
async function registrarSessao() {
  const c = await sb();
  const { error } = await c.rpc("registrar_sessao");
  if (error) throw new Error("Não foi possível iniciar a sessão. Tente novamente.");
}

// ── armazenamento do modo demonstração ──
import * as demo from "./demo-store.js";
const local = demo.navegador;

// ── mensagens de erro em português ──
function traduzErro(e) {
  const m = (e && (e.message || e.error_description || String(e))) || "Erro desconhecido";
  if (/Invalid login credentials/i.test(m)) return "E-mail ou senha incorretos.";
  if (/Email not confirmed/i.test(m)) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (/already registered|already exists/i.test(m)) return "Este e-mail já tem cadastro. Use “Entrar” ou “Esqueci a senha”.";
  if (/Password should be at least|weak password|password is known/i.test(m)) return `Escolha uma senha mais forte: no mínimo ${SENHA_MINIMA} caracteres, com letras e números, e que não seja uma senha vazada conhecida.`;
  if (/rate limit/i.test(m)) return "Muitas tentativas seguidas. Aguarde um minuto e tente de novo.";
  return m;
}

// ───────────────── Autenticação ─────────────────
export async function usuarioAtual() {
  if (MODO_DEMO) return demo.sessao();
  const c = await sb();
  const { data } = await c.auth.getSession();
  const u = data.session?.user;
  return u ? { id: u.id, email: u.email, nome: u.user_metadata?.nome || u.email.split("@")[0] } : null;
}

export async function entrar(email, senha) {
  if (MODO_DEMO) {
    if (!email || !senha) throw new Error("Preencha e-mail e senha.");
    const aluno = await demo.ler("alunos", demo.idDe(email));
    if (!aluno) throw new Error("E-mail não cadastrado. Use “Criar conta”.");
    await demo.abrirSessao(aluno);
    return aluno;
  }
  const c = await sb();
  const { error } = await c.auth.signInWithPassword({ email, password: senha });
  if (error) throw new Error(traduzErro(error));
  await registrarSessao();
  return usuarioAtual();
}

function validarSenha(senha) {
  if (!senha || senha.length < SENHA_MINIMA || !/[A-Za-z]/.test(senha) || !/\d/.test(senha))
    throw new Error(`A senha precisa ter no mínimo ${SENHA_MINIMA} caracteres, com letras e números.`);
}

export async function cadastrar(nome, email, senha) {
  validarSenha(senha);
  if (MODO_DEMO) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Digite um e-mail válido.");
    const id = demo.idDe(email);
    if (await demo.ler("alunos", id)) throw new Error("Este e-mail já tem cadastro. Use “Entrar”.");
    // a senha NÃO é guardada na demonstração
    const aluno = { id, nome: nome || email.split("@")[0], email: email.trim().toLowerCase(), criado_em: new Date().toISOString() };
    await demo.gravar("alunos", id, aluno);
    await demo.abrirSessao(aluno);
    return { precisaConfirmar: false };
  }
  const c = await sb();
  const { data, error } = await c.auth.signUp({
    email, password: senha,
    options: { data: { nome }, emailRedirectTo: location.origin + "/area-do-aluno/painel.html" },
  });
  if (error) throw new Error(traduzErro(error));
  if (data.session) await registrarSessao();
  return { precisaConfirmar: !data.session };
}

export async function recuperarSenha(email) {
  if (MODO_DEMO) return;
  const c = await sb();
  const { error } = await c.auth.resetPasswordForEmail(email, {
    redirectTo: location.origin + "/area-do-aluno/index.html",
  });
  if (error) throw new Error(traduzErro(error));
}

export async function definirNovaSenha(senha) {
  validarSenha(senha);
  const c = await sb();
  const { error } = await c.auth.updateUser({ password: senha });
  if (error) throw new Error(traduzErro(error));
  await registrarSessao();
}

// Depois de confirmar o e-mail, o aluno chega logado pelo link: registra a sessão.
export async function registrarSessaoSeLogado() {
  if (MODO_DEMO) return;
  if (await usuarioAtual()) await registrarSessao().catch(() => {});
}

export async function sair() {
  if (MODO_DEMO) { await demo.fecharSessao(); return; }
  const c = await sb();
  await c.auth.signOut();
}

// Redireciona para o login se não houver sessão
const ALUNO_DEMO = { id: "demo", email: "aluno@exemplo.com.br", nome: "Aluno Demonstração" };

export async function exigirLogin() {
  const u = await usuarioAtual();
  // Na demonstração não há login de verdade: se o navegador não guardou o
  // usuário (alguns visualizadores bloqueiam o armazenamento), entra como aluno-exemplo.
  if (!u && MODO_DEMO) return ALUNO_DEMO;
  if (!u) { location.replace("index.html"); throw new Error("sem sessão"); }
  return u;
}

// ───────────────── Matrículas e progresso ─────────────────
export async function cursosMatriculados() {
  if (MODO_DEMO) {
    const u = await demo.sessao();
    if (!u) return null; // sem cadastro: aluno-exemplo vê tudo
    const agora = new Date();
    return (await demo.listar("matriculas"))
      .filter((m) => m.aluno === u.id && (!m.expira_em || new Date(m.expira_em) > agora))
      .map((m) => m.curso);
  }
  const c = await sb();
  const { data, error } = await c.from("matriculas").select("curso_slug");
  if (error) throw new Error(traduzErro(error));
  return data.map((r) => r.curso_slug);
}

export async function aulasConcluidas() {
  if (MODO_DEMO) {
    const u = await demo.sessao();
    if (!u) return new Set(local.get("tsa_demo_prog", []));
    return new Set((await demo.listar("progresso")).filter((p) => p.aluno === u.id).map((p) => p.aula));
  }
  const c = await sb();
  const { data, error } = await c.from("progresso").select("aula_id");
  if (error) throw new Error(traduzErro(error));
  return new Set(data.map((r) => r.aula_id));
}

export async function marcarAula(aulaId, concluida) {
  if (MODO_DEMO) {
    const u = await demo.sessao();
    if (!u) {
      const s = new Set(local.get("tsa_demo_prog", []));
      concluida ? s.add(aulaId) : s.delete(aulaId);
      local.set("tsa_demo_prog", [...s]);
      return;
    }
    const id = `${u.id}__${aulaId}`;
    if (concluida) await demo.gravar("progresso", id, { aluno: u.id, aula: aulaId, concluida_em: new Date().toISOString() });
    else await demo.apagar("progresso", id);
    return;
  }
  const c = await sb();
  const { data } = await c.auth.getUser();
  if (concluida) {
    const { error } = await c.from("progresso").upsert({ user_id: data.user.id, aula_id: aulaId });
    if (error) throw new Error(traduzErro(error));
  } else {
    const { error } = await c.from("progresso").delete().eq("aula_id", aulaId);
    if (error) throw new Error(traduzErro(error));
  }
}

export function ultimaAula(slug) { return local.get("tsa_ultima_" + slug, null); }
export function guardarUltimaAula(slug, aulaId) { local.set("tsa_ultima_" + slug, aulaId); }

// ───────────────── Administração ─────────────────
// No site real, só quem está na tabela "admins" do Supabase passa daqui — e,
// mesmo que alguém abra a página de admin, o banco recusa os dados (regras RLS).
export async function souAdmin() {
  if (MODO_DEMO) return true;
  const c = await sb();
  const { data, error } = await c.rpc("sou_admin");
  return !error && data === true;
}

// Lista de alunos com matrículas e aulas concluídas
export async function listarAlunos() {
  if (MODO_DEMO) {
    const [alunos, mats, prog] = await Promise.all([demo.listar("alunos"), demo.listar("matriculas"), demo.listar("progresso")]);
    return alunos.map((a) => ({
      id: a.id, nome: a.nome, email: a.email, criado_em: a.criado_em, exemplo: !!a.exemplo,
      matriculas: mats.filter((m) => m.aluno === a.id).map((m) => ({ curso: m.curso, expira_em: m.expira_em || null })),
      concluidas: new Set(prog.filter((p) => p.aluno === a.id).map((p) => p.aula)),
    }));
  }
  const c = await sb();
  const [pf, mt, pg] = await Promise.all([
    c.from("perfis").select("user_id,nome,email,criado_em").order("criado_em", { ascending: false }),
    c.from("matriculas").select("user_id,curso_slug,expira_em"),
    c.from("progresso").select("user_id,aula_id"),
  ]);
  const erro = pf.error || mt.error || pg.error;
  if (erro) throw new Error(traduzErro(erro));
  return pf.data.map((p) => ({
    id: p.user_id, nome: p.nome, email: p.email, criado_em: p.criado_em, exemplo: false,
    matriculas: mt.data.filter((m) => m.user_id === p.user_id).map((m) => ({ curso: m.curso_slug, expira_em: m.expira_em })),
    concluidas: new Set(pg.data.filter((x) => x.user_id === p.user_id).map((x) => x.aula_id)),
  }));
}

// Libera (ativo=true) ou remove (ativo=false) o acesso de um aluno a um curso
export async function definirMatricula(alunoId, curso, ativo, expiraEm = null) {
  if (MODO_DEMO) {
    const id = `${alunoId}__${curso}`;
    if (ativo) await demo.gravar("matriculas", id, { aluno: alunoId, curso, expira_em: expiraEm, criado_em: new Date().toISOString() });
    else await demo.apagar("matriculas", id);
    return;
  }
  const c = await sb();
  const r = ativo
    ? await c.from("matriculas").upsert({ user_id: alunoId, curso_slug: curso, expira_em: expiraEm })
    : await c.from("matriculas").delete().eq("user_id", alunoId).eq("curso_slug", curso);
  if (r.error) throw new Error(traduzErro(r.error));
}

// ───────────────── Vídeo protegido ─────────────────
// Pede à função do Netlify um link assinado e temporário do Bunny Stream.
export async function linkDoVideo(aulaId) {
  if (MODO_DEMO) return null;
  const c = await sb();
  const { data } = await c.auth.getSession();
  const token = data.session?.access_token;
  const r = await fetch(`${CONFIG.VIDEO_API}?aula=${encodeURIComponent(aulaId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const j = await r.json().catch(() => ({}));
  if (r.status === 429) throw new Error("Muitas solicitações seguidas. Aguarde um minuto.");
  if (r.status === 409 || r.status === 401) {
    const e = new Error(j.erro || "Sua sessão terminou. Entre novamente.");
    e.sessaoEncerrada = true;
    throw e;
  }
  if (!r.ok) throw new Error(j.erro || "Não foi possível carregar o vídeo.");
  return j.url;
}

// Material complementar (PDF etc.): link temporário, só para matriculados
export async function linkDoMaterial(cursoSlug, arquivo) {
  if (MODO_DEMO) return null;
  const c = await sb();
  const { data } = await c.auth.getSession();
  const r = await fetch(`${CONFIG.MATERIAL_API}?curso=${encodeURIComponent(cursoSlug)}&arquivo=${encodeURIComponent(arquivo)}`, {
    headers: { Authorization: `Bearer ${data.session?.access_token}` },
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || "Não foi possível baixar o material.");
  return j.url;
}

// ───────────────── utilidades de interface ─────────────────
export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

export function avisoDemo(naTelaDeLogin = false) {
  if (!MODO_DEMO) return "";
  const atalhos = naTelaDeLogin
    ? ` <a class="demo-atalho" href="painel.html">Ver como aluno →</a> <a class="demo-atalho sec" href="admin.html">Ver como administrador →</a>`
    : ` <a class="demo-link" href="painel.html">Aluno</a> · <a class="demo-link" href="admin.html">Administrador</a>`;
  return `<div class="demo-banner">Modo demonstração — as senhas não são guardadas.${atalhos}</div>`;
}
