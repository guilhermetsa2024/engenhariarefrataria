// ─────────────────────────────────────────────────────────────
// Configuração da Área do Aluno — TSA Materiais & Metalurgia
// ─────────────────────────────────────────────────────────────
// Enquanto FIREBASE.apiKey estiver vazio, a área roda em MODO DEMONSTRAÇÃO:
// os cadastros ficam só no navegador e nenhuma senha é guardada.
//
// Para ativar o login real, cole aqui o "firebaseConfig" do seu projeto
// (Firebase → Configurações do projeto → Seus apps → app da Web).
// Esses valores são públicos por natureza e podem ficar neste arquivo:
// quem protege os dados são as regras de segurança (firestore.rules).
// NUNCA coloque aqui a chave privada da "conta de serviço": ela vai só
// nas variáveis de ambiente do Netlify.

export const CONFIG = {
  FIREBASE: {
    apiKey: "",
    authDomain: "",        // ex.: "tsa-area-do-aluno.firebaseapp.com"
    projectId: "",         // ex.: "tsa-area-do-aluno"
    storageBucket: "",     // ex.: "tsa-area-do-aluno.firebasestorage.app"
    appId: "",
  },

  // Para onde levar quem quer comprar/solicitar acesso a um curso
  CONTATO_URL: "https://www.instagram.com/transformandosuoremaco/",

  // Endereços das funções que liberam vídeos e materiais (não precisa mudar)
  VIDEO_API: "/api/video-url",
  MATERIAL_API: "/api/material-url",

  // Só para testes locais com o simulador do Firebase. Deixe vazio.
  EMULADOR_AUTH: "",
};
