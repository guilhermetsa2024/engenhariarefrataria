# Área do Aluno TSA — como colocar no ar

## O que foi adicionado ao repositório

```
area-do-aluno/
  index.html      → login, criar conta, esqueci a senha, nova senha
  pagina-*.js     → código de cada página (separado do HTML, por segurança)
  vendor/         → biblioteca de login hospedada no próprio site
  painel.html     → "Meus cursos" com progresso
  curso.html      → player + lista de módulos/aulas + marcar concluída
  catalogo.js     → SEUS CURSOS (títulos, módulos, aulas) — edite aqui
  config.js       → chaves públicas do Supabase
  app.js, style.css
netlify/functions/video-url.mjs  → libera vídeo só para aluno matriculado
netlify/functions/material-url.mjs → libera os materiais (PDF etc.) só para matriculados
_headers                         → cabeçalhos de segurança do Netlify
supabase/schema.sql              → tabelas e regras de segurança
index.html (home)                → novo link "Área do aluno" no menu
```

**Sem configurar nada, a área já funciona em modo demonstração:** pode fazer
o deploy e navegar por `seusite/area-do-aluno/`. Qualquer e-mail/senha entra.

---

## Passo 1 — Supabase (login e banco) · plano gratuito

1. Crie uma conta em supabase.com → **New project** (região: São Paulo).
2. **SQL Editor → New query** → cole todo o `supabase/schema.sql` → **Run**.
3. **Authentication → URL Configuration**
   - Site URL: `https://www.tsametalurgia.com.br`
   - Redirect URLs: `https://www.tsametalurgia.com.br/area-do-aluno/*`
4. (Opcional) **Authentication → Email Templates**: traduza os e-mails para português.
5. **Project Settings → API**: copie **Project URL** e **anon public key** para
   `area-do-aluno/config.js`. Guarde a **service_role key** para o passo 3 — ela é secreta.

## Passo 2 — Bunny Stream (hospedagem dos vídeos)

1. Conta em bunny.net → **Stream → Add Video Library**.
2. Suba os vídeos. Cada vídeo tem um **Video ID (GUID)**.
3. Na biblioteca → **Security**:
   - ligue **Embed view token authentication**;
   - em **Allowed referrers**, coloque `tsametalurgia.com.br`;
   - copie a **Token Authentication Key**.
4. Anote o **Library ID** (aparece em API / URL da biblioteca).
5. No Supabase, cadastre cada aula → vídeo (Table Editor → `aulas_video`, ou SQL):
   ```sql
   insert into aulas_video (aula_id, curso_slug, bunny_video_id) values
     ('er-01', 'engenharia-refratarios', 'GUID-do-video');
   ```
   O `aula_id` tem que ser igual ao `id` da aula em `catalogo.js`.

## Passo 2b — Materiais complementares (PDF, slides, planilhas)

1. Supabase → **Storage → New bucket** → nome `materiais`, **Public: desligado**.
2. Dentro dele, crie uma pasta por curso com o mesmo nome do `slug`
   (ex.: `engenharia-refratarios`) e suba os arquivos.
3. Em `catalogo.js`, em cada aula, liste os arquivos:
   ```js
   materiais: [{ nome: "Apostila — Módulo 1", arquivo: "engenharia-refratarios/apostila-modulo-1.pdf" }]
   ```
O botão de download pede à função `/api/material-url` um link que vale 5 minutos,
gerado só para aluno logado e matriculado naquele curso.

## Passo 3 — Netlify (variáveis secretas)

**Site configuration → Environment variables → Add variable:**

| Nome | Valor |
|---|---|
| `SUPABASE_URL` | Project URL do Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key (secreta) |
| `BUNNY_LIBRARY_ID` | Library ID do Bunny |
| `BUNNY_TOKEN_KEY` | Token Authentication Key do Bunny |
| `SITE_ORIGIN` | `https://www.tsametalurgia.com.br` |

Depois, faça um novo deploy (ou um commit qualquer no GitHub).

## Passo 4 — Tornar-se administrador e liberar cursos

1. Crie sua própria conta em `/area-do-aluno/` (como se fosse um aluno).
2. No Supabase → **SQL Editor**, rode uma única vez, com o seu e-mail:
   ```sql
   insert into admins (user_id)
   select id from auth.users where lower(email) = lower('seu@email.com.br');
   ```
3. Entre no site: aparece o link **Administração** no topo do painel
   (endereço direto: `/area-do-aluno/admin.html`).
4. Lá você vê todos os alunos (nome, e-mail, data de cadastro), libera ou retira
   cada curso com um clique (escolhendo o prazo: sem prazo, 3, 6 ou 12 meses) e
   acompanha o progresso de cada um.

Quem não está na tabela `admins` vê "Acesso restrito" — e, mesmo que mexa no
código da página, o banco recusa os dados.

## Segurança — checklist obrigatório antes de abrir para alunos

O código já vem blindado (ver "O que o código já faz"). Estas configurações
são feitas nos painéis e são o que fecha as portas restantes.

### Suas contas (o ponto mais atacado)
- [ ] **Verificação em duas etapas (2FA)** no GitHub, Netlify, Supabase, Bunny e no
      e-mail usado neles. Quem invade uma dessas contas leva tudo; sem 2FA, só a senha protege.
- [ ] Senhas diferentes em cada serviço (use um gerenciador de senhas).
- [ ] A `service_role key` e a `BUNNY_TOKEN_KEY` **só** nas variáveis do Netlify —
      nunca em arquivo do repositório (ele é público).

### Bunny Stream → biblioteca → Security
- [ ] **Embed view token authentication**: ligado.
- [ ] **CDN token authentication** (proteção dos pedaços do vídeo): ligado.
- [ ] **Allowed referrers**: só `tsametalurgia.com.br`.
- [ ] **Block direct URL file access**: ligado.
- [ ] **MP4 fallback / Allow download**: **desligado** (não gerar arquivos MP4 baixáveis).
- [ ] **MediaCage Basic DRM**: ligado (gratuito; bloqueia a maioria dos baixadores).
- [ ] *(Opcional, pago)* **MediaCage Enterprise DRM**: bloqueia gravação de tela e
      print em boa parte dos navegadores e celulares. Ativado pelo suporte do Bunny.

### Supabase → Authentication
- [ ] **Confirm email**: ligado.
- [ ] **Minimum password length**: 8, exigindo letras e números.
- [ ] **Leaked password protection** (recusa senhas que já vazaram na internet): ligado,
      se disponível no seu plano.
- [ ] **Bot and abuse protection → CAPTCHA** (Cloudflare Turnstile): recomendado quando
      abrir o cadastro ao público.
- [ ] **Rate limits**: manter os padrões (limitam tentativas de senha e envio de e-mails).
- [ ] Nunca desligue o RLS das tabelas.

### Netlify → Environment variables
- [ ] Adicione também `SITE_ORIGIN` = `https://www.tsametalurgia.com.br`
      (a função de vídeo recusa chamadas de outros sites).

## O que o código já faz

| Ameaça | Proteção |
|---|---|
| Ver o vídeo sem pagar | O ID do vídeo nunca está na página; o servidor só gera o link após conferir sessão + matrícula + prazo. |
| Compartilhar a senha | **Uma sessão por conta**: o login mais recente derruba o anterior; o vídeo para no outro aparelho. |
| Repassar o link do vídeo | Link assinado, vale 2 horas e só toca no seu domínio. |
| Baixar o vídeo | Links temporários + MediaCage DRM + bloqueio de MP4 (configuração do Bunny acima). |
| Gravar a tela | Marca d'água com o **e-mail do aluno e a data**, mudando de lugar, inclusive em tela cheia; vídeo vazado identifica quem vazou. Bloqueio real só com DRM Enterprise. |
| Roubar dados de outros alunos | Regras RLS no banco: cada aluno só lê os próprios dados; matrículas e vídeos só pelo servidor. |
| Injetar código na página (XSS) / sites falsos embutindo a área | Política de segurança (CSP) só permite scripts do próprio site; a área não pode ser aberta dentro de outro site. |
| Biblioteca de terceiros adulterada | Biblioteca de login hospedada no próprio site, com verificação de integridade. |
| Força bruta / robôs | Limite de 30 pedidos/min por IP na função de vídeo + limites do Supabase. |
| Senhas fracas | Mínimo de 8 caracteres com letras e números (e bloqueio de senhas vazadas no Supabase). |

**Limite honesto:** nenhuma tecnologia impede alguém de filmar a tela com outro
celular. O que se faz — e foi feito — é tornar isso trabalhoso e rastreável.

## LGPD
- Coletamos só nome e e-mail. Publique uma política de privacidade curta e um aviso
  no cadastro. Para apagar um aluno: Supabase → Authentication → Users → Delete
  (as tabelas dele são apagadas junto).

## Custos aproximados

- Supabase: gratuito até 50 mil usuários ativos/mês.
- Netlify Functions: o plano gratuito cobre com folga esse volume.
- Bunny Stream: cobrado por GB armazenado e entregue (centavos de dólar por GB) —
  confira a tabela atual no site deles.

## Próximos passos possíveis

- Venda automática (Mercado Pago / Stripe / Hotmart com webhook → matrícula automática).
- Certificado em PDF ao concluir 100% do curso.
- Materiais de apoio (PDF) por aula.
- Painel administrativo para matricular sem usar SQL.
