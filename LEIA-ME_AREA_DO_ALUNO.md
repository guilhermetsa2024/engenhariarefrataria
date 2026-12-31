# Área do Aluno TSA — como colocar no ar (Firebase + Bunny + Netlify)

## O que tem no repositório

```
area-do-aluno/
  index.html, pagina-login.js    → entrar, criar conta, esqueci a senha
  painel.html, pagina-painel.js  → "Meus cursos" com progresso
  curso.html, pagina-curso.js    → aula: player protegido, módulos, resumo, materiais
  admin.html, pagina-admin.js    → administração: alunos, liberar cursos, progresso
  conta.html, pagina-conta.js    → Minha conta: ver, corrigir, baixar e excluir os dados (LGPD)
  privacidade.html, termos.html  → política de privacidade e termos de uso
  fontes/, fontes.css            → fontes hospedadas no próprio site
  catalogo.js                    → SEUS CURSOS (módulos, aulas, resumos, materiais) — edite aqui
  config.js                      → configuração pública do Firebase
  app.js, demo-store.js, style.css
  vendor/                        → bibliotecas do Firebase hospedadas no próprio site
netlify/functions/video-url.mjs     → libera vídeo só para aluno matriculado
netlify/functions/material-url.mjs  → libera PDFs/slides só para aluno matriculado
netlify/functions/uso-materiais.mjs → uso dos PDFs x faixa gratuita (aviso de custos do admin)
netlify/functions/excluir-conta.mjs → exclui a conta e todos os dados do aluno
netlify/functions/visita.mjs       → conta visitas (anônimo, por dia e por página)
netlify/functions/visitas.mjs      → resumo das visitas para o painel do administrador
contador.js (raiz)                  → script incluído em todas as páginas do site
netlify/lib/acesso.mjs              → verificação comum (login, e-mail, sessão, matrícula)
firebase/firestore.rules            → regras de segurança do banco
firebase/storage.rules              → regras dos arquivos (bloqueia acesso direto)
package.json, netlify.toml, _headers
index.html (home)                   → link "Área do aluno" no menu
```

Sem configurar nada, a área roda em **modo demonstração** (cadastros só no navegador,
nenhuma senha guardada).

---

## Passo 1 — Criar o projeto no Firebase

1. Acesse console.firebase.google.com com sua conta Google → **Adicionar projeto**
   → nome `tsa-area-do-aluno`. O Google Analytics pode ficar desligado.
2. **Authentication → Vamos começar → E-mail/senha → Ativar** (deixe "link de e-mail" desligado).
   Depois, **Adicionar novo provedor → Google → Ativar**, com nome público
   "TSA Materiais & Metalurgia" e o seu e-mail de suporte → Salvar.
3. **Authentication → Configurações → Domínios autorizados**: adicione
   `www.tsametalurgia.com.br`, `tsametalurgia.com.br` e, para os testes,
   `deploy-preview-1--engenhariarefrataria.netlify.app`.
4. **Authentication → Modelos**: em "Verificação de endereço de e-mail" e
   "Redefinição de senha", mude o idioma para português.
5. **Firestore Database → Criar banco de dados** → modo de produção →
   local `southamerica-east1 (São Paulo)`.
6. **Firestore → Regras**: apague tudo, cole o conteúdo de `firebase/firestore.rules` → **Publicar**.
7. **Configurações do projeto (engrenagem) → Geral → Seus apps → ícone `</>` (Web)**
   → apelido "Site TSA" → **Registrar**. Copie os valores do `firebaseConfig`
   (apiKey, authDomain, projectId, storageBucket, appId) para `area-do-aluno/config.js`.

## Passo 2 — Materiais (PDF, slides) — opcional no início

O Storage do Firebase exige o plano **Blaze** (cartão cadastrado, mas com faixa gratuita:
5 GB guardados e 100 GB baixados por mês sem custo). Pode deixar para depois.

1. **Uso e faturamento → Detalhes e configurações → Mudar plano → Blaze**.
   Recomendado: em Google Cloud → Faturamento → **Orçamentos e alertas**, crie um
   alerta de R$ 10 para ser avisado de qualquer cobrança.
2. **Storage → Vamos começar** (local São Paulo) → **Regras**: cole `firebase/storage.rules` → Publicar.
3. Crie uma pasta por curso com o mesmo nome do `slug` (ex.: `engenharia-refratarios`)
   e suba os arquivos. Liste-os em `catalogo.js`:
   ```js
   materiais: [{ nome: "Apostila — Módulo 1", arquivo: "engenharia-refratarios/apostila-modulo-1.pdf" }]
   ```

**Aviso de custos:** a página de Administração mostra o quadro "Custos dos materiais (PDFs)",
com o quanto já foi usado da faixa gratuita (downloads do mês e arquivos guardados). Ele fica
amarelo a partir de 70%, vermelho a partir de 90% e explica o motivo (quais arquivos mais pesaram).

## Passo 3 — Conta de serviço (chave do servidor) e Netlify

1. **Configurações do projeto → Contas de serviço → Gerar nova chave privada**.
   Baixa um arquivo `.json`. **Ele é secreto**: nunca suba no GitHub nem mande para ninguém.
2. No Netlify: **Site configuration → Environment variables → Add variable**:

| Nome | Valor (do arquivo .json ou do console) |
|---|---|
| `FIREBASE_PROJECT_ID` | `project_id` |
| `FIREBASE_CLIENT_EMAIL` | `client_email` |
| `FIREBASE_PRIVATE_KEY` | `private_key` (o texto inteiro, de `-----BEGIN` a `END PRIVATE KEY-----\n`) |
| `FIREBASE_STORAGE_BUCKET` | o `storageBucket` do config (se usar materiais) |
| `BUNNY_LIBRARY_ID` | Library ID do Bunny |
| `BUNNY_TOKEN_KEY` | Token Authentication Key do Bunny |
| `SITE_ORIGIN` | `https://www.tsametalurgia.com.br` |

3. Depois de salvar o arquivo `.json` num lugar seguro (ou apagá-lo), faça um novo deploy.

## Passo 4 — Bunny Stream (vídeos)

1. bunny.net → **Stream → Add Video Library** → suba as aulas (MP4, 1080p).
2. Na biblioteca → **Security** (veja o checklist abaixo) e copie a **Token Authentication Key**
   e o **Library ID** para o Netlify.
3. Para cada aula, crie no **Firestore** um documento na coleção `aulas_video`:
   - ID do documento: o `id` da aula em `catalogo.js` (ex.: `er-01`)
   - campos: `curso` (texto, ex.: `engenharia-refratarios`) e `bunny_video_id` (texto, o GUID do vídeo)

## Passo 5 — Tornar-se administrador e liberar cursos

1. Crie sua conta em `/area-do-aluno/` como qualquer aluno e confirme o e-mail.
2. Firebase → **Authentication → Usuários**: copie o **UID do usuário** da sua conta.
3. **Firestore → Iniciar coleção** → ID da coleção `admins` → ID do documento: **o seu UID**
   → um campo qualquer (ex.: `nome` = `Guilherme`) → Salvar.
4. Entre no site: aparece **Administração** no topo do painel
   (endereço direto: `/area-do-aluno/admin.html`). Lá você libera ou retira cursos com
   um clique, escolhe o prazo (sem prazo, 3, 6 ou 12 meses) e acompanha o progresso.

Quem não está em `admins` vê "Acesso restrito" — e, mesmo que mexa na página, o banco recusa.

---

## Segurança — checklist antes de abrir para alunos

### Suas contas
- [ ] **Verificação em duas etapas** na conta Google (Firebase), GitHub, Netlify, Bunny e e-mail.
- [ ] O arquivo `.json` da conta de serviço guardado em local seguro (ou apagado) — nunca no repositório.

### Firebase
- [ ] Regras do Firestore e do Storage publicadas (arquivos da pasta `firebase/`) — **republique sempre que o arquivo mudar**.
- [ ] Só os domínios do site em **Domínios autorizados**. Depois do lançamento, remova `localhost` e o endereço de prévia.
- [ ] (Recomendado) **Authentication → Configurações → Política de senha**: mínimo 8, com letras e números.
- [ ] (Recomendado, com o cadastro aberto ao público) **App Check** com reCAPTCHA, contra robôs.

### Bunny Stream → biblioteca → Security
- [ ] **Embed view token authentication**: ligado.
- [ ] **CDN token authentication**: ligado.
- [ ] **Allowed referrers**: só `tsametalurgia.com.br` (e o endereço de prévia durante os testes).
- [ ] **Block direct URL file access**: ligado.
- [ ] **MP4 fallback / Allow download**: desligado.
- [ ] **MediaCage Basic DRM**: ligado (gratuito).
- [ ] *(Opcional, pago)* **MediaCage Enterprise DRM**: bloqueia gravação de tela em boa parte dos aparelhos.

## O que o código já faz

| Ameaça | Proteção |
|---|---|
| Ver o vídeo sem pagar | O ID do vídeo nunca está na página; o servidor só gera o link após conferir login, e-mail confirmado, matrícula e prazo. |
| Conta falsa / e-mail de outra pessoa | Só entra quem confirma o e-mail pelo link (ou entra com a conta Google, já verificada). |
| Compartilhar a senha | **Uma sessão por conta**: o login mais recente derruba o anterior (o vídeo para no outro aparelho). |
| Repassar o link do vídeo | Link assinado, vale 2 horas e só toca no seu domínio. |
| Baixar o vídeo | Links temporários + MediaCage DRM + bloqueio de MP4. |
| Gravar a tela | Marca d'água com **e-mail do aluno e data**, mudando de lugar, inclusive em tela cheia. Bloqueio real só com DRM Enterprise. |
| Roubar dados de outros alunos | Regras do Firestore: cada aluno lê só os próprios dados; matrículas só o admin grava; vídeos e sessões só o servidor lê. |
| Baixar PDFs sem matrícula | Storage fechado; download só por link de 5 minutos gerado para matriculados. |
| Injetar código / embutir a área em outro site | Política de segurança (CSP) e bloqueio de iframe. |
| Biblioteca adulterada | Firebase hospedado no próprio site, com verificação de integridade. |
| Força bruta / robôs | Limite de 30 pedidos/min por IP nas funções + proteções do Firebase Auth. |
| Senhas | Guardadas pelo Google de forma criptografada; nem o administrador vê. |

**Limite honesto:** ninguém impede alguém de filmar a tela com outro celular. O que se faz —
e foi feito — é tornar isso trabalhoso e rastreável.

## Contador de visitas
Todas as páginas carregam `/contador.js`, que avisa o servidor que uma página foi vista.
O painel do administrador mostra visitas de hoje, 7 e 30 dias e as páginas mais vistas.
- Anônimo: não guarda IP, nome nem navegador; só números por dia (`visitas/{AAAA-MM-DD}`).
- Robôs e o próprio administrador (no navegador em que abriu o painel) não entram na conta.
- **Página nova no site?** Coloque antes de `</body>`: `<script src="/contador.js" defer></script>`.
- Custo: cada página vista é 1 gravação no Firestore (grátis até 20 mil por dia).

## Custos (Firebase)
- Login: grátis até 50 mil usuários ativos/mês.
- Banco: grátis até 1 GiB e 50 mil leituras/dia.
- Materiais (plano Blaze): grátis até 5 GB guardados e 100 GB baixados/mês.
- O Firebase **não pausa** projetos parados.
- Vídeos: Bunny, cobrado por uso (veja a tabela atual no site deles).

## LGPD (Lei Geral de Proteção de Dados)

O que já está pronto no código:

| Exigência | Onde |
|---|---|
| Informar quem trata os dados, para quê, com quem compartilha e por quanto tempo | `area-do-aluno/privacidade.html` |
| Regras de uso, licença pessoal, arrependimento de 7 dias (CDC art. 49) | `area-do-aluno/termos.html` |
| Aceite registrado (versão e data) | Caixa obrigatória no cadastro e aviso no botão do Google; gravado em `perfis` |
| Acesso e portabilidade | **Minha conta → Baixar meus dados** (arquivo JSON) |
| Correção | **Minha conta → Corrigir nome** |
| Eliminação | **Minha conta → Excluir minha conta** (pede a senha ou o Google de novo; apaga perfil, matrículas, progresso, sessão e login) |
| Sem rastreadores de terceiros | Fontes e bibliotecas servidas pelo próprio site; sem Analytics, sem cookies de publicidade |

**Antes de publicar, preencha os campos laranja** (`a preencher: …`) das duas páginas:
nome/CNPJ ou CPF, endereço, e-mail do canal de privacidade, e-mail de atendimento e data.
Para isso, procure `class="preencher"` nos arquivos `privacidade.html` e `termos.html`.

**Quando mudar os textos:** aumente `TERMOS_VERSAO` em `area-do-aluno/app.js` (ex.: `"1.1"`).
Quem aceitou a versão antiga verá o pedido de novo aceite em **Minha conta**.

**Conta de administrador** não se exclui pela página (para não trancar a gestão). Para isso,
apague antes o documento dela em `admins` no Firestore.

**Pedidos por e-mail** (bloqueio, informação sobre compartilhamento etc.): responda pelo canal
de privacidade. Para apagar um aluno manualmente: Authentication → Usuários → excluir, e apague
os documentos dele em `perfis`, `matriculas`, `progresso` e `sessoes`.

> Os textos legais são um modelo bem fundamentado, mas não substituem a revisão de um advogado,
> principalmente antes de começar a vender.

## Testar no computador (modo demonstração)
Dê dois cliques em `ABRIR_PREVIA_AREA_DO_ALUNO.bat` (precisa do Python).
