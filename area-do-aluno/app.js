// Camada única de dados da Área do Aluno.
// Funciona em dois modos: Firebase (real) ou demonstração (demo-store.js).
import { CONFIG } from "./config.js";
import * as demo from "./demo-store.js";

export const MODO_DEMO = !CONFIG.FIREBASE || !CONFIG.FIREBASE.apiKey;
export const SENHA_MINIMA = 8;
// Versão dos Termos de uso e da Política de privacidade aceita no cadastro.
// Mude este número quando os textos mudarem: o aluno precisa aceitar de novo.
export const TERMOS_VERSAO = "1.0";
const local = demo.navegador;

// As bibliotecas do Firebase ficam hospedadas no PRÓPRIO site (pasta vendor/),
// com verificação de integridade: se alguém alterar um arquivo, o navegador recusa.
const LIBS = [
  ["vendor/firebase-app-compat-12.19.0.js", "sha384-6xmFFuWp9rSVYgtnEkvzUboSJTMFV7W/AR5O03s74wMhYped8g13XeQjvMUBSTyz"],
  ["vendor/firebase-auth-compat-12.19.0.js", "sha384-FSi6EwqS5oMxYc4WTw2h1mL2/wOyPoTN/GbCT+HSN7bblPi2epoGw5TDFkd8U+Qc"],
  ["vendor/firebase-firestore-compat-12.19.0.js", "sha384-Ra0Cr3ei/S9B6fRyIJEwo0qaNv0IWKVNW9EilLl5xtg+arEI86KZpBO2EE7sTUzx"],
];

function carregarScript(src, integrity) {
  return new Promise((ok, falha) => {
    const s = document.createElement("script");
    s.src = src; s.integrity = integrity; s.crossOrigin = "anonymous";
    s.onload = ok; s.onerror = () => falha(new Error("Não foi possível carregar o módulo de login."));
    document.head.appendChild(s);
  });
}

let _fb = null;
async function fb() {
  if (MODO_DEMO) return null;
  if (!_fb) {
    _fb = (async () => {
      for (const [src, sri] of LIBS) await carregarScript(src, sri);
      const f = window.firebase;
      f.initializeApp(CONFIG.FIREBASE);
      const auth = f.auth();
      auth.languageCode = "pt-BR";
      if (CONFIG.EMULADOR_AUTH) auth.useEmulator(CONFIG.EMULADOR_AUTH);
      await auth.setPersistence(f.auth.Auth.Persistence.LOCAL);
      // espera o Firebase dizer se já existe alguém logado neste navegador
      await new Promise((ok) => { const parar = auth.onAuthStateChanged(() => { parar(); ok(); }); });
      return { f, auth, db: f.firestore() };
    })();
  }
  return _fb;
}

// ── mensagens de erro em português ──
function traduzErro(e) {
  const c = (e && e.code) || "";
  const m = (e && e.message) || "Erro desconhecido";
  if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return "E-mail ou senha incorretos.";
  if (/email-already-in-use/.test(c)) return "Este e-mail já tem cadastro. Use “Entrar” ou “Esqueci a senha”.";
  if (/invalid-email/.test(c)) return "Digite um e-mail válido.";
  if (/weak-password|password-does-not-meet-requirements/.test(c)) return `Escolha uma senha mais forte: no mínimo ${SENHA_MINIMA} caracteres, com letras e números.`;
  if (/too-many-requests/.test(c)) return "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.";
  if (/network-request-failed|unavailable/.test(c)) return "Sem conexão com o servidor. Verifique sua internet e tente de novo.";
  if (/permission-denied/.test(c)) return "Você não tem permissão para isso.";
  if (/user-disabled/.test(c)) return "Esta conta foi desativada. Fale com a TSA.";
  if (/account-exists-with-different-credential/.test(c)) return "Este e-mail já tem cadastro com senha. Entre com e-mail e senha.";
  if (/unauthorized-domain|operation-not-allowed/.test(c)) return "O login com Google ainda não está liberado para este endereço.";
  return m;
}

function validarSenha(senha) {
  if (!senha || senha.length < SENHA_MINIMA || !/[A-Za-z]/.test(senha) || !/\d/.test(senha))
    throw new Error(`A senha precisa ter no mínimo ${SENHA_MINIMA} caracteres, com letras e números.`);
}

const urlDeVolta = () => ({ url: location.origin + "/area-do-aluno/index.html" });
const paraData = (v) => (v && typeof v.toDate === "function" ? v.toDate() : v ? new Date(v) : null);

// ───────────────── Autenticação ─────────────────
export async function usuarioAtual() {
  if (MODO_DEMO) return demo.sessao();
  const { auth } = await fb();
  const u = auth.currentUser;
  if (!u || !u.emailVerified) return null; // só entra quem confirmou o e-mail
  return { id: u.uid, email: u.email, nome: u.displayName || u.email.split("@")[0] };
}

export async function entrar(email, senha) {
  if (MODO_DEMO) {
    if (!email || !senha) throw new Error("Preencha e-mail e senha.");
    const aluno = await demo.ler("alunos", demo.idDe(email));
    if (!aluno) throw new Error("E-mail não cadastrado. Use “Criar conta”.");
    await demo.abrirSessao(aluno);
    return aluno;
  }
  const { auth } = await fb();
  let cred;
  try { cred = await auth.signInWithEmailAndPassword(email, senha); }
  catch (e) { throw new Error(traduzErro(e)); }
  if (!cred.user.emailVerified) {
    await cred.user.sendEmailVerification(urlDeVolta()).catch(() => {});
    await auth.signOut();
    throw new Error(`Confirme seu e-mail antes de entrar: reenviamos o link para ${email}. Veja também a caixa de spam.`);
  }
  return usuarioAtual();
}

// ── Login com Google ──
// Cria o perfil (nome e e-mail) na primeira vez que o aluno entra.
async function garantirPerfil(user) {
  const { f, db } = await fb();
  const ref = db.doc(`perfis/${user.uid}`);
  const atual = await ref.get().catch(() => null);
  if (atual && atual.exists) return;
  const agora = f.firestore.FieldValue.serverTimestamp();
  await ref.set({
    nome: String(user.displayName || "").trim().slice(0, 120),
    email: user.email,
    criado_em: agora,
    aceite_termos: TERMOS_VERSAO, // o botão do Google mostra o aviso de aceite
    aceite_em: agora,
  }).catch(() => {});
}

export async function entrarComGoogle() {
  if (MODO_DEMO) throw new Error("No modo demonstração, use “Criar conta” com e-mail. O botão do Google funciona no site real.");
  const { f, auth } = await fb();
  const provedor = new f.auth.GoogleAuthProvider();
  provedor.setCustomParameters({ prompt: "select_account" });
  let cred;
  try { cred = await auth.signInWithPopup(provedor); }
  catch (e) {
    if (/popup-closed-by-user|cancelled-popup-request/.test(e.code || "")) return null; // o aluno fechou a janela
    if (/popup-blocked/.test(e.code || "")) { await auth.signInWithRedirect(provedor); return null; }
    throw new Error(traduzErro(e));
  }
  await garantirPerfil(cred.user);
  return usuarioAtual();
}

// Conclui o login com Google quando ele precisou abrir em outra aba (celulares)
export async function concluirLoginGoogle() {
  if (MODO_DEMO) return null;
  const { auth } = await fb();
  try {
    const r = await auth.getRedirectResult();
    if (r && r.user) { await garantirPerfil(r.user); return usuarioAtual(); }
  } catch (e) { throw new Error(traduzErro(e)); }
  return null;
}

export async function cadastrar(nome, email, senha, aceitou) {
  if (!aceitou) throw new Error("Para criar a conta, marque que você leu e aceita os Termos de uso e a Política de privacidade.");
  validarSenha(senha);
  if (MODO_DEMO) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Digite um e-mail válido.");
    const id = demo.idDe(email);
    if (await demo.ler("alunos", id)) throw new Error("Este e-mail já tem cadastro. Use “Entrar”.");
    // a senha NÃO é guardada na demonstração
    const agora = new Date().toISOString();
    const aluno = { id, nome: nome || email.split("@")[0], email: email.trim().toLowerCase(), criado_em: agora, aceite_termos: TERMOS_VERSAO, aceite_em: agora };
    await demo.gravar("alunos", id, aluno);
    await demo.abrirSessao(aluno);
    return { precisaConfirmar: false };
  }
  const { f, auth, db } = await fb();
  let cred;
  try { cred = await auth.createUserWithEmailAndPassword(email, senha); }
  catch (e) { throw new Error(traduzErro(e)); }
  const nomeLimpo = String(nome || "").trim().slice(0, 120);
  try {
    await cred.user.updateProfile({ displayName: nomeLimpo });
    // perfil visível para o administrador (nome e e-mail apenas)
    const agora = f.firestore.FieldValue.serverTimestamp();
    await db.doc(`perfis/${cred.user.uid}`).set({
      nome: nomeLimpo, email: cred.user.email, criado_em: agora, aceite_termos: TERMOS_VERSAO, aceite_em: agora,
    });
    await cred.user.sendEmailVerification(urlDeVolta());
  } finally {
    await auth.signOut();
  }
  return { precisaConfirmar: true };
}

export async function recuperarSenha(email) {
  if (MODO_DEMO) return;
  const { auth } = await fb();
  try { await auth.sendPasswordResetEmail(email, urlDeVolta()); }
  catch (e) {
    // não revela se o e-mail existe ou não
    if (!/user-not-found|invalid-email/.test(e.code || "")) throw new Error(traduzErro(e));
  }
}

export async function sair() {
  if (MODO_DEMO) { await demo.fecharSessao(); return; }
  const { auth } = await fb();
  await auth.signOut();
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
  const { auth, db } = await fb();
  try {
    const s = await db.collection("matriculas").where("user_id", "==", auth.currentUser.uid).get();
    const agora = new Date();
    return s.docs.map((d) => d.data())
      .filter((m) => !m.expira_em || paraData(m.expira_em) > agora)
      .map((m) => m.curso);
  } catch (e) { throw new Error(traduzErro(e)); }
}

// Matrículas ativas com prazo: [{ curso, expira_em }] (null = demonstração sem cadastro: tudo liberado)
export async function minhasMatriculas() {
  if (MODO_DEMO) {
    const u = await demo.sessao();
    if (!u) return null;
    const agora = new Date();
    return (await demo.listar("matriculas"))
      .filter((m) => m.aluno === u.id && (!m.expira_em || new Date(m.expira_em) > agora))
      .map((m) => ({ curso: m.curso, expira_em: m.expira_em || null }));
  }
  const { auth, db } = await fb();
  try {
    const s = await db.collection("matriculas").where("user_id", "==", auth.currentUser.uid).get();
    const agora = new Date();
    return s.docs.map((d) => d.data())
      .map((m) => ({ curso: m.curso, expira_em: paraData(m.expira_em) }))
      .filter((m) => !m.expira_em || m.expira_em > agora)
      .map((m) => ({ curso: m.curso, expira_em: m.expira_em ? m.expira_em.toISOString() : null }));
  } catch (e) { throw new Error(traduzErro(e)); }
}

export async function aulasConcluidas() {
  if (MODO_DEMO) {
    const u = await demo.sessao();
    if (!u) return new Set(local.get("tsa_demo_prog", []));
    return new Set((await demo.listar("progresso")).filter((p) => p.aluno === u.id).map((p) => p.aula));
  }
  const { auth, db } = await fb();
  try {
    const s = await db.collection("progresso").where("user_id", "==", auth.currentUser.uid).get();
    return new Set(s.docs.map((d) => d.data().aula));
  } catch (e) { throw new Error(traduzErro(e)); }
}

// Aulas concluídas com a data de conclusão: [{ aula, concluida_em }]
export async function historicoAulas() {
  if (MODO_DEMO) {
    const u = await demo.sessao();
    const reais = u ? (await demo.listar("progresso")).filter((p) => p.aluno === u.id).map((p) => ({ aula: p.aula, concluida_em: p.concluida_em || null }))
      : local.get("tsa_demo_prog", []).map((a) => ({ aula: a, concluida_em: null }));
    if (reais.length) return reais;
    // demonstração sem progresso: histórico de exemplo, só para mostrar os gráficos
    const dia = 86400000, agora = Date.now();
    const ex = [["er-01", 33], ["er-02", 31], ["er-03", 26], ["ri-01", 19], ["er-04", 12], ["ri-02", 9], ["er-05", 4], ["er-06", 1]];
    const lista = ex.map(([aula, d]) => ({ aula, concluida_em: new Date(agora - d * dia).toISOString() }));
    lista.exemplo = true;
    return lista;
  }
  const { auth, db } = await fb();
  try {
    const s = await db.collection("progresso").where("user_id", "==", auth.currentUser.uid).get();
    return s.docs.map((d) => d.data()).map((p) => ({ aula: p.aula, concluida_em: paraData(p.concluida_em)?.toISOString() || null }));
  } catch (e) { throw new Error(traduzErro(e)); }
}

// ── Calendário de estudo ──
// { "AAAA-MM-DD": { min: minutos com a aula aberta, manual: true se o aluno marcou o dia } }
// Dia conta como estudado com 5+ minutos de aula (automático) ou marcado à mão.
export const MIN_ESTUDO = 5;
export const diaLocal = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// Lê os dias do servidor (Firebase) e junta com os minutos ainda não enviados deste aparelho.
export async function diasDeEstudo() {
  const cache = local.get("tsa_estudo", {});
  if (MODO_DEMO) {
    if (Object.keys(cache).length) return cache;
    // demonstração: dias de exemplo nos últimos ~45 dias
    const ex = {}, agora = Date.now();
    [[1, 24], [2, 12], [3, 0, true], [5, 31], [6, 8], [8, 19], [9, 3], [12, 42], [13, 0, true], [15, 17], [16, 26], [19, 11], [22, 35], [23, 9], [27, 14], [30, 22], [33, 18], [36, 6], [40, 29]]
      .forEach(([d, min, manual]) => { ex[diaLocal(agora - d * 86400000)] = { min, manual: !!manual }; });
    Object.defineProperty(ex, "exemplo", { value: true });
    return ex;
  }
  try {
    const { auth, db } = await fb();
    const snap = await db.collection("estudo").where("user_id", "==", auth.currentUser.uid).get();
    const dados = {};
    snap.docs.forEach((d) => { const v = d.data(); dados[v.dia] = { min: Number(v.min) || 0, manual: !!v.manual }; });
    for (const [dia, min] of Object.entries(local.get("tsa_estudo_pend", {}))) {
      dados[dia] = dados[dia] || { min: 0, manual: false }; dados[dia].min += min;
    }
    local.set("tsa_estudo", dados);
    return dados;
  } catch { return cache; } // sem internet: mostra o que este aparelho já sabe
}

// Chamado a cada 30 s com a aula aberta. Envia ao servidor a cada 2 minutos acumulados.
export function registrarMinutos(min) {
  const k = diaLocal();
  const dados = local.get("tsa_estudo", {});
  dados[k] = dados[k] || { min: 0, manual: false };
  dados[k].min = Math.round((dados[k].min + min) * 10) / 10;
  local.set("tsa_estudo", dados);
  if (MODO_DEMO) return;
  const pend = local.get("tsa_estudo_pend", {});
  pend[k] = Math.round(((pend[k] || 0) + min) * 10) / 10;
  local.set("tsa_estudo_pend", pend);
  if (Object.values(pend).reduce((s, n) => s + n, 0) >= 2) enviarMinutos();
}

let enviando = false;
export async function enviarMinutos() {
  if (MODO_DEMO || enviando) return;
  const pend = local.get("tsa_estudo_pend", {});
  const dias = Object.keys(pend).filter((d) => pend[d] > 0);
  if (!dias.length) return;
  enviando = true;
  try {
    const { f, auth, db } = await fb();
    const uid = auth.currentUser && auth.currentUser.uid;
    if (!uid) return;
    const lote = db.batch();
    dias.forEach((dia) => lote.set(db.doc(`estudo/${uid}__${dia}`), { user_id: uid, dia, min: f.firestore.FieldValue.increment(pend[dia]) }, { merge: true }));
    await lote.commit();
    const resto = local.get("tsa_estudo_pend", {}); // o que chegou enquanto enviava fica para a próxima
    dias.forEach((dia) => { resto[dia] = Math.round(((resto[dia] || 0) - pend[dia]) * 10) / 10; if (resto[dia] <= 0) delete resto[dia]; });
    local.set("tsa_estudo_pend", resto);
  } catch { /* tenta de novo no próximo envio */ }
  finally { enviando = false; }
}

// O aluno marca (ou desmarca) à mão que estudou num dia que já passou.
export async function marcarDiaManual(dia, marcado) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || dia > diaLocal()) throw new Error("Só dá para marcar hoje ou dias que já passaram.");
  const dados = local.get("tsa_estudo", {});
  dados[dia] = dados[dia] || { min: 0, manual: false };
  dados[dia].manual = marcado;
  local.set("tsa_estudo", dados);
  if (MODO_DEMO) return;
  const { auth, db } = await fb();
  const uid = auth.currentUser.uid;
  try { await db.doc(`estudo/${uid}__${dia}`).set({ user_id: uid, dia, manual: marcado }, { merge: true }); }
  catch (e) { throw new Error(traduzErro(e)); }
}

// Aulas que o aluno já abriu neste navegador (para "em andamento")
export function aulasAbertas() { return new Set(local.get("tsa_aulas_abertas", [])); }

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
  const { f, auth, db } = await fb();
  const uid = auth.currentUser.uid;
  const ref = db.doc(`progresso/${uid}__${aulaId}`);
  try {
    if (concluida) await ref.set({ user_id: uid, aula: aulaId, concluida_em: f.firestore.FieldValue.serverTimestamp() });
    else await ref.delete();
  } catch (e) { throw new Error(traduzErro(e)); }
}

export function ultimaAula(slug) { return local.get("tsa_ultima_" + slug, null); }
export function guardarUltimaAula(slug, aulaId) {
  local.set("tsa_ultima_" + slug, aulaId);
  local.set("tsa_ultimo_acesso", { curso: slug, aula: aulaId, em: new Date().toISOString() });
  const abertas = new Set(local.get("tsa_aulas_abertas", [])); abertas.add(aulaId);
  local.set("tsa_aulas_abertas", [...abertas].slice(-500));
}
export function ultimoAcesso() { return local.get("tsa_ultimo_acesso", null); }

// ───────────────── Minha conta (direitos do titular — LGPD art. 18) ─────────────────
const CHAVES_LOCAIS = (k) => k.startsWith("tsa_ultima_") || k === "tsa_ultimo_acesso" || k === "tsa_aulas_abertas" || k === "tsa_estudo" || k === "tsa_estudo_pend";
function dadosDoNavegador() {
  const r = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (CHAVES_LOCAIS(k)) r[k] = local.get(k, null); } } catch {}
  return r;
}
function limparNavegador() {
  try { Object.keys(dadosDoNavegador()).forEach((k) => local.del(k)); } catch {}
  local.del("tsa_demo_prog");
}

// Dados da conta: { nome, email, criado_em, aceite_termos, aceite_em, metodo, ultimo_login }
export async function meuPerfil() {
  if (MODO_DEMO) {
    const u = await demo.sessao();
    const a = u ? await demo.ler("alunos", u.id) : null;
    const base = a || { ...ALUNO_DEMO, criado_em: null, aceite_termos: null, aceite_em: null };
    return { ...base, metodo: "senha", ultimo_login: new Date().toISOString() };
  }
  const { auth, db } = await fb();
  const u = auth.currentUser;
  const s = await db.doc(`perfis/${u.uid}`).get().catch(() => null);
  const p = s && s.exists ? s.data() : {};
  return {
    nome: p.nome || u.displayName || "", email: u.email,
    criado_em: paraData(p.criado_em)?.toISOString() || u.metadata.creationTime || null,
    aceite_termos: p.aceite_termos || null, aceite_em: paraData(p.aceite_em)?.toISOString() || null,
    metodo: u.providerData.some((x) => x.providerId === "google.com") ? "google" : "senha",
    ultimo_login: u.metadata.lastSignInTime || null,
  };
}

// Corrige o nome (direito de correção)
export async function atualizarNome(nome) {
  const limpo = String(nome || "").trim().slice(0, 120);
  if (limpo.length < 2) throw new Error("Digite seu nome.");
  if (MODO_DEMO) {
    const u = await demo.sessao(); if (!u) return;
    const a = await demo.ler("alunos", u.id); if (a) await demo.gravar("alunos", u.id, { ...a, nome: limpo });
    await demo.abrirSessao({ ...u, nome: limpo });
    return;
  }
  const { auth, db } = await fb();
  try {
    await auth.currentUser.updateProfile({ displayName: limpo });
    await db.doc(`perfis/${auth.currentUser.uid}`).set({ nome: limpo }, { merge: true });
  } catch (e) { throw new Error(traduzErro(e)); }
}

// Registra o aceite da versão atual dos termos (contas antigas ou termos atualizados)
export async function aceitarTermos() {
  if (MODO_DEMO) {
    const u = await demo.sessao(); if (!u) return;
    const a = await demo.ler("alunos", u.id);
    if (a) await demo.gravar("alunos", u.id, { ...a, aceite_termos: TERMOS_VERSAO, aceite_em: new Date().toISOString() });
    return;
  }
  const { f, auth, db } = await fb();
  try {
    await db.doc(`perfis/${auth.currentUser.uid}`).set(
      { aceite_termos: TERMOS_VERSAO, aceite_em: f.firestore.FieldValue.serverTimestamp() }, { merge: true });
  } catch (e) { throw new Error(traduzErro(e)); }
}

// Cópia de todos os dados do aluno (direitos de acesso e portabilidade), em JSON
export async function exportarMeusDados() {
  const perfil = await meuPerfil();
  let matriculas = [], progresso = [], estudo = [];
  if (MODO_DEMO) {
    const u = await demo.sessao();
    if (u) {
      matriculas = (await demo.listar("matriculas")).filter((m) => m.aluno === u.id).map((m) => ({ curso: m.curso, expira_em: m.expira_em || null, criado_em: m.criado_em || null }));
      progresso = (await demo.listar("progresso")).filter((p) => p.aluno === u.id).map((p) => ({ aula: p.aula, concluida_em: p.concluida_em || null }));
    }
    estudo = Object.entries(local.get("tsa_estudo", {})).map(([dia, v]) => ({ dia, minutos: v.min, marcado_a_mao: v.manual }));
  } else {
    const { auth, db } = await fb();
    const uid = auth.currentUser.uid;
    try {
      const [mt, pg, es] = await Promise.all([
        db.collection("matriculas").where("user_id", "==", uid).get(),
        db.collection("progresso").where("user_id", "==", uid).get(),
        db.collection("estudo").where("user_id", "==", uid).get(),
      ]);
      estudo = es.docs.map((d) => d.data()).map((e) => ({ dia: e.dia, minutos: Number(e.min) || 0, marcado_a_mao: !!e.manual }));
      matriculas = mt.docs.map((d) => d.data()).map((m) => ({ curso: m.curso, expira_em: paraData(m.expira_em)?.toISOString() || null, criado_em: paraData(m.criado_em)?.toISOString() || null }));
      progresso = pg.docs.map((d) => d.data()).map((p) => ({ aula: p.aula, concluida_em: paraData(p.concluida_em)?.toISOString() || null }));
    } catch (e) { throw new Error(traduzErro(e)); }
  }
  return {
    gerado_em: new Date().toISOString(),
    controlador: "TSA Materiais & Metalurgia — tsametalurgia.com.br",
    perfil, matriculas, aulas_concluidas: progresso, dias_de_estudo: estudo,
    guardado_so_neste_navegador: dadosDoNavegador(),
    observacoes: [
      "A senha não aparece aqui: ela é guardada pelo Google Firebase de forma criptografada e nem a TSA tem acesso a ela.",
      "O servidor também guarda o horário do seu login mais recente, usado para permitir uma sessão por vez.",
    ],
  };
}

// Confirma a identidade antes de excluir a conta (pede a senha ou o Google de novo)
export async function confirmarIdentidade(senha) {
  if (MODO_DEMO) return;
  const { f, auth } = await fb();
  const u = auth.currentUser;
  try {
    if (u.providerData.some((x) => x.providerId === "google.com")) {
      const prov = new f.auth.GoogleAuthProvider();
      prov.setCustomParameters({ prompt: "select_account", login_hint: u.email });
      await u.reauthenticateWithPopup(prov);
    } else {
      if (!senha) throw Object.assign(new Error("Digite sua senha."), { code: "" });
      await u.reauthenticateWithCredential(f.auth.EmailAuthProvider.credential(u.email, senha));
    }
  } catch (e) {
    if (/user-mismatch/.test(e.code || "")) throw new Error("Escolha a mesma conta Google desta área do aluno.");
    if (/popup-closed-by-user|cancelled-popup-request/.test(e.code || "")) throw new Error("A confirmação foi cancelada.");
    throw new Error(e.code ? traduzErro(e) : e.message);
  }
}

// Exclui a conta e todos os dados (direito de eliminação). Irreversível.
export async function excluirMinhaConta() {
  if (MODO_DEMO) {
    const u = await demo.sessao();
    if (u) {
      for (const m of (await demo.listar("matriculas")).filter((m) => m.aluno === u.id)) await demo.apagar("matriculas", `${u.id}__${m.curso}`);
      for (const p of (await demo.listar("progresso")).filter((p) => p.aluno === u.id)) await demo.apagar("progresso", `${u.id}__${p.aula}`);
      await demo.apagar("alunos", u.id);
    }
    await demo.fecharSessao(); limparNavegador();
    return;
  }
  const { auth } = await fb();
  const token = await auth.currentUser.getIdToken(true);
  let r;
  try {
    r = await fetch(CONFIG.EXCLUIR_API, {
      method: "POST", credentials: "omit",
      headers: { authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify({ confirmacao: "EXCLUIR" }),
    });
  } catch { throw new Error("Sem conexão com o servidor. Tente de novo."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || "Não foi possível excluir a conta agora. Fale com a TSA pelo canal de privacidade.");
  limparNavegador();
  await auth.signOut().catch(() => {});
}

// Envia o e-mail para trocar a senha (contas com senha)
export async function trocarSenhaPorEmail() {
  if (MODO_DEMO) return;
  const { auth } = await fb();
  await recuperarSenha(auth.currentUser.email);
}

// ───────────────── Administração ─────────────────
// No site real, só quem tem um documento em "admins" no Firestore passa daqui — e,
// mesmo que alguém abra a página de admin, o banco recusa os dados (firestore.rules).
export async function souAdmin() {
  if (MODO_DEMO) return true;
  const { auth, db } = await fb();
  if (!auth.currentUser) return false;
  try { return (await db.doc(`admins/${auth.currentUser.uid}`).get()).exists; }
  catch { return false; }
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
  const { db } = await fb();
  try {
    const [pf, mt, pg] = await Promise.all([
      db.collection("perfis").get(), db.collection("matriculas").get(), db.collection("progresso").get(),
    ]);
    const mats = mt.docs.map((d) => d.data()), prog = pg.docs.map((d) => d.data());
    return pf.docs.map((d) => {
      const p = d.data();
      return {
        id: d.id, nome: p.nome, email: p.email, criado_em: paraData(p.criado_em)?.toISOString() || "", exemplo: false,
        matriculas: mats.filter((m) => m.user_id === d.id).map((m) => ({ curso: m.curso, expira_em: paraData(m.expira_em)?.toISOString() || null })),
        concluidas: new Set(prog.filter((x) => x.user_id === d.id).map((x) => x.aula)),
      };
    });
  } catch (e) { throw new Error(traduzErro(e)); }
}

// Libera (ativo=true) ou remove (ativo=false) o acesso de um aluno a um curso
export async function definirMatricula(alunoId, curso, ativo, expiraEm = null) {
  if (MODO_DEMO) {
    const id = `${alunoId}__${curso}`;
    if (ativo) await demo.gravar("matriculas", id, { aluno: alunoId, curso, expira_em: expiraEm, criado_em: new Date().toISOString() });
    else await demo.apagar("matriculas", id);
    return;
  }
  const { f, db } = await fb();
  const ref = db.doc(`matriculas/${alunoId}__${curso}`);
  try {
    if (ativo) await ref.set({
      user_id: alunoId, curso,
      expira_em: expiraEm ? f.firestore.Timestamp.fromDate(new Date(expiraEm)) : null,
      criado_em: f.firestore.FieldValue.serverTimestamp(),
    });
    else await ref.delete();
  } catch (e) { throw new Error(traduzErro(e)); }
}

// ───────────────── Vídeo e materiais protegidos ─────────────────
async function chamarServidor(url, msgPadrao) {
  const { auth } = await fb();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : "";
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const j = await r.json().catch(() => ({}));
  if (r.status === 429) throw new Error("Muitas solicitações seguidas. Aguarde um minuto.");
  if (r.status === 409 || r.status === 401) {
    const e = new Error(j.erro || "Sua sessão terminou. Entre novamente.");
    e.sessaoEncerrada = true;
    throw e;
  }
  if (!r.ok) throw new Error(j.erro || msgPadrao);
  return j.url;
}

// Pede à função do Netlify um link assinado e temporário do Bunny Stream.
export async function linkDoVideo(aulaId) {
  if (MODO_DEMO) return null;
  return chamarServidor(`${CONFIG.VIDEO_API}?aula=${encodeURIComponent(aulaId)}`, "Não foi possível carregar o vídeo.");
}

// Material complementar (PDF etc.): link temporário, só para matriculados
export async function linkDoMaterial(cursoSlug, arquivo) {
  if (MODO_DEMO) return null;
  return chamarServidor(`${CONFIG.MATERIAL_API}?curso=${encodeURIComponent(cursoSlug)}&arquivo=${encodeURIComponent(arquivo)}`, "Não foi possível baixar o material.");
}

// Uso dos materiais (PDFs) em relação à faixa gratuita do Firebase — só administradores
export async function usoMateriais() {
  const GB = 1024 ** 3;
  if (MODO_DEMO) {
    // números de EXEMPLO, só para mostrar como o aviso aparece
    return {
      exemplo: true, ativo: true, mes: new Date().toISOString().slice(0, 7),
      armazenado: 0.42 * GB, qtd_arquivos: 18,
      maiores_arquivos: [{ arquivo: "engenharia-refratarios/apostila-modulo-3.pdf", bytes: 0.09 * GB }],
      baixado_mes: 76 * GB, downloads_mes: 4100,
      mais_baixados: [
        { arquivo: "engenharia-refratarios/apostila-modulo-1.pdf", bytes: 31 * GB, downloads: 1250 },
        { arquivo: "engenharia-refratarios/apostila-modulo-3.pdf", bytes: 22 * GB, downloads: 260 },
      ],
      limites: { armazenado: 5 * GB, baixado_mes: 100 * GB },
    };
  }
  const { auth } = await fb();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : "";
  const r = await fetch(CONFIG.USO_API, { headers: { Authorization: `Bearer ${token}` } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || "Não foi possível ler o uso dos materiais.");
  return j;
}

// Visitas ao site nos últimos 30 dias (contagem anônima, só para o administrador)
export async function estatisticasVisitas() {
  if (MODO_DEMO) {
    const hoje = Date.now();
    const dias = Array.from({ length: 60 }, (_, i) => {
      const d = new Date(hoje - (59 - i) * 86400000).toISOString().slice(0, 10);
      const v = 8 + Math.round(6 * Math.sin(i / 3) + (i % 7 === 1 ? 9 : 0) + i / 4);
      return { dia: d, visitas: v, paginas_vistas: Math.round(v * (2.2 + (i % 5) / 6)) };
    });
    return { exemplo: true, dias, mais_vistas: [
      { pagina: "/", vistas: 310 }, { pagina: "/cursos/engenharia-refratarios/", vistas: 184 },
      { pagina: "/calculadora/", vistas: 97 }, { pagina: "/loja-tecnica/", vistas: 74 }, { pagina: "/area-do-aluno/", vistas: 61 },
    ], geo: {
      estados: [{ nome: "MG", n: 212 }, { nome: "SP", n: 88 }, { nome: "RJ", n: 41 }, { nome: "ES", n: 19 }, { nome: "pais:US", n: 7 }],
      cidades: [{ nome: "Ipatinga · MG", n: 96 }, { nome: "Belo Horizonte · MG", n: 61 }, { nome: "São Paulo · SP", n: 52 }, { nome: "Coronel Fabriciano · MG", n: 24 }, { nome: "Rio de Janeiro · RJ", n: 22 }],
      cidades_total: 367,
      origens: [{ nome: "Google", n: 141 }, { nome: "Instagram", n: 97 }, { nome: "Direto / link salvo", n: 74 }, { nome: "LinkedIn", n: 38 }, { nome: "WhatsApp", n: 17 }],
      dispositivos: [{ nome: "Celular", n: 241 }, { nome: "Computador", n: 118 }, { nome: "Tablet", n: 8 }],
    } };
  }
  const { auth } = await fb();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : "";
  const r = await fetch(CONFIG.VISITAS_API, { headers: { Authorization: `Bearer ${token}` } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || "Não foi possível ler as visitas.");
  return j;
}

// ───────────────── utilidades de interface ─────────────────
// Iniciais para o avatar: primeira letra do nome + primeira letra do primeiro sobrenome,
// pulando "da", "de", "do", "das", "dos" e "e". Ex.: "Guilherme Dias da Fonseca" → "GD".
export function iniciais(nome) {
  const partes = String(nome || "").trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "?";
  if (partes.length === 1) return partes[0].includes("@") ? partes[0].slice(0, 2).toUpperCase() : partes[0].charAt(0).toUpperCase();
  const sobrenome = partes.slice(1).find((p) => !/^(da|de|do|das|dos|e|d')$/i.test(p)) || partes[1];
  return (partes[0].charAt(0) + sobrenome.charAt(0)).toUpperCase();
}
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
