// ─────────────────────────────────────────────────────────────
// Configuração da Área do Aluno — TSA Materiais & Metalurgia
// ─────────────────────────────────────────────────────────────
// Enquanto SUPABASE_URL estiver vazio, a área roda em MODO DEMONSTRAÇÃO:
// qualquer e-mail/senha entra, e o progresso fica salvo só neste navegador.
//
// Para ativar o login real, preencha com os dados do seu projeto Supabase
// (Project Settings → API). A "anon key" é pública por natureza — pode ficar aqui.
// NUNCA coloque a "service_role key" neste arquivo: ela vai só nas variáveis
// de ambiente do Netlify.

export const CONFIG = {
  SUPABASE_URL: "",          // ex.: "https://abcdxyz.supabase.co"
  SUPABASE_ANON_KEY: "",     // ex.: "eyJhbGciOi..."

  // Para onde levar quem quer comprar/solicitar acesso a um curso
  CONTATO_URL: "https://www.instagram.com/transformandosuoremaco/",

  // Endereço da função que libera o vídeo (não precisa mudar)
  VIDEO_API: "/api/video-url",
  MATERIAL_API: "/api/material-url",
};
