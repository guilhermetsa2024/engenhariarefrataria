// ─────────────────────────────────────────────────────────────
// Catálogo de cursos (parte PÚBLICA: títulos, módulos, aulas)
// ─────────────────────────────────────────────────────────────
// Os IDs dos vídeos NÃO ficam aqui: ficam na tabela "aulas_video" do
// Supabase, que só a função do Netlify consegue ler. Assim ninguém
// assiste a aula só olhando o código da página.
//
// Os cursos abaixo são EXEMPLOS de estrutura — troque pelos seus.
// Regra: cada "id" de aula precisa ser único e igual ao "aula_id"
// cadastrado na tabela aulas_video.
// "resumo" aparece embaixo do vídeo e na lista de aulas.
// "area" (em cada módulo): área de conhecimento, usada nos gráficos do painel do aluno.
// "materiais": arquivos para baixar. O "arquivo" é o caminho no bucket privado
// "materiais" do Supabase Storage, sempre começando pelo slug do curso.

export const CATALOGO = [
  {
    slug: "engenharia-refratarios",
    titulo: "Engenharia de Refratários",
    subtitulo: "Fundamentos, seleção e desempenho em serviço",
    nivel: "Intermediário",
    capa: "linear-gradient(135deg,#3a1a05 0%,#e8740a 120%)",
    modulos: [
      {
        titulo: "Módulo 1 · Fundamentos", area: "Fundamentos de materiais",
        aulas: [
          { id: "er-01", titulo: "Boas-vindas e como usar o curso", duracao: "06:10",
            resumo: "Como o curso está organizado, como acompanhar seu progresso e como tirar dúvidas ao longo das aulas.",
            materiais: [{ nome: "Plano de estudos do curso", arquivo: "engenharia-refratarios/plano-de-estudos.pdf" }] },
          { id: "er-02", titulo: "O que é um material refratário", duracao: "18:40",
            resumo: "Definição de refratário, requisitos de serviço em altas temperaturas e onde esses materiais aparecem na siderurgia.",
            materiais: [{ nome: "Apostila — Módulo 1", arquivo: "engenharia-refratarios/apostila-modulo-1.pdf" }, { nome: "Slides da aula", arquivo: "engenharia-refratarios/slides-aula-02.pdf" }] },
          { id: "er-03", titulo: "Matérias-primas e classes de refratários", duracao: "24:05",
            resumo: "Principais matérias-primas (alumina, magnésia, carbono, sílica) e como elas definem as classes de refratários." },
        ],
      },
      {
        titulo: "Módulo 2 · Propriedades e ensaios", area: "Propriedades e ensaios",
        aulas: [
          { id: "er-04", titulo: "Propriedades físicas e termomecânicas", duracao: "21:30",
            resumo: "Densidade, porosidade, resistência mecânica a quente e refratariedade sob carga: o que cada ensaio informa.",
            materiais: [{ nome: "Tabela de propriedades", arquivo: "engenharia-refratarios/tabela-propriedades.xlsx" }] },
          { id: "er-05", titulo: "Choque térmico e corrosão por escória", duracao: "26:15",
            resumo: "Mecanismos de dano por choque térmico e por ataque de escória, e como a seleção do material reduz o desgaste." },
        ],
      },
      {
        titulo: "Módulo 3 · Aplicação na siderurgia", area: "Aplicação na aciaria",
        aulas: [
          { id: "er-06", titulo: "Revestimento de panelas", duracao: "29:50",
            resumo: "Zonas de uma panela de aço, escolha do revestimento por região e cuidados de montagem e aquecimento.",
            materiais: [{ nome: "Apostila — Módulo 3", arquivo: "engenharia-refratarios/apostila-modulo-3.pdf" }] },
          { id: "er-07", titulo: "Acompanhamento de campanha e desgaste", duracao: "22:20",
            resumo: "Como medir e acompanhar o desgaste ao longo da campanha e usar os dados para decidir reparos e trocas." },
        ],
      },
    ],
  },
  {
    slug: "refratarios-isostaticos",
    titulo: "Refratários Isostáticos no Lingotamento Contínuo",
    subtitulo: "Válvulas, tubos e controle de fluxo",
    nivel: "Avançado",
    capa: "linear-gradient(135deg,#0d1a24 0%,#4e8bab 120%)",
    modulos: [
      {
        titulo: "Módulo 1 · Peças e funções", area: "Lingotamento contínuo",
        aulas: [
          { id: "ri-01", titulo: "Visão geral do sistema de controle de fluxo", duracao: "15:00",
            resumo: "Visão geral do controle de fluxo do aço no lingotamento contínuo e o papel de cada peça isostática.",
            materiais: [{ nome: "Apostila do curso", arquivo: "refratarios-isostaticos/apostila.pdf" }] },
          { id: "ri-02", titulo: "Tubo longo, tampão e válvula submersa", duracao: "23:45",
            resumo: "Funções, materiais e pontos críticos do tubo longo, do tampão e da válvula submersa." },
        ],
      },
      {
        titulo: "Módulo 2 · Falhas e desempenho", area: "Análise de falhas",
        aulas: [
          { id: "ri-03", titulo: "Clogging e erosão", duracao: "27:10",
            resumo: "Por que ocorre o clogging, como a erosão se desenvolve e quais práticas operacionais ajudam a evitar." },
          { id: "ri-04", titulo: "Análise de peças pós-uso", duracao: "19:35",
            resumo: "Roteiro para analisar peças após o uso e transformar o que se observa em ações de melhoria.",
            materiais: [{ nome: "Roteiro de análise pós-uso", arquivo: "refratarios-isostaticos/roteiro-pos-uso.pdf" }] },
        ],
      },
    ],
  },
];

export function acharCurso(slug) {
  return CATALOGO.find((c) => c.slug === slug) || null;
}

export function aulasDoCurso(curso) {
  return curso.modulos.flatMap((m) => m.aulas);
}
