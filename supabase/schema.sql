-- ─────────────────────────────────────────────────────────────
-- Área do Aluno TSA — estrutura do banco (Supabase)
-- Cole tudo em: Supabase → SQL Editor → New query → Run
-- ─────────────────────────────────────────────────────────────

-- Quem tem acesso a qual curso (você cadastra após a venda/contrato)
create table if not exists public.matriculas (
  user_id     uuid not null references auth.users(id) on delete cascade,
  curso_slug  text not null,              -- igual ao "slug" em catalogo.js
  criado_em   timestamptz not null default now(),
  expira_em   timestamptz,                -- vazio = acesso sem prazo
  primary key (user_id, curso_slug)
);

-- Aulas concluídas por aluno
create table if not exists public.progresso (
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  aula_id     text not null,              -- igual ao "id" da aula em catalogo.js
  concluida_em timestamptz not null default now(),
  primary key (user_id, aula_id)
);

-- Vínculo aula → vídeo no Bunny Stream (PRIVADO: só a função do Netlify lê)
create table if not exists public.aulas_video (
  aula_id         text primary key,       -- ex.: 'er-01'
  curso_slug      text not null,          -- ex.: 'engenharia-refratarios'
  bunny_video_id  text not null           -- GUID do vídeo no Bunny
);

-- Segurança por linha (RLS)
alter table public.matriculas  enable row level security;
alter table public.progresso   enable row level security;
alter table public.aulas_video enable row level security;

-- Aluno só enxerga as próprias matrículas (não pode criar nem alterar)
drop policy if exists "aluno le suas matriculas" on public.matriculas;
create policy "aluno le suas matriculas" on public.matriculas
  for select to authenticated
  using (user_id = auth.uid() and (expira_em is null or expira_em > now()));

-- Aluno lê, marca e desmarca apenas o próprio progresso
drop policy if exists "aluno le progresso" on public.progresso;
create policy "aluno le progresso" on public.progresso
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "aluno grava progresso" on public.progresso;
create policy "aluno grava progresso" on public.progresso
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "aluno atualiza progresso" on public.progresso;
create policy "aluno atualiza progresso" on public.progresso
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "aluno apaga progresso" on public.progresso;
create policy "aluno apaga progresso" on public.progresso
  for delete to authenticated using (user_id = auth.uid());

-- aulas_video: SEM políticas de propósito → nenhum aluno consegue ler.
-- A função do Netlify usa a service_role, que ignora o RLS.

-- ─────────────────────────────────────────────────────────────
-- Uma sessão por conta: o login mais recente derruba o anterior
-- (impede que vários alunos usem a mesma senha ao mesmo tempo)
-- ─────────────────────────────────────────────────────────────
create table if not exists public.sessao_ativa (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  session_id     text not null,
  atualizado_em  timestamptz not null default now()
);
alter table public.sessao_ativa enable row level security;
-- sem políticas: aluno não lê nem altera; só a função abaixo e o servidor

create or replace function public.registrar_sessao()
returns void language plpgsql security definer set search_path = public as $$
declare v_sid text := auth.jwt() ->> 'session_id';
begin
  if auth.uid() is null or v_sid is null then
    raise exception 'sem sessão';
  end if;
  insert into public.sessao_ativa (user_id, session_id) values (auth.uid(), v_sid)
  on conflict (user_id) do update set session_id = excluded.session_id, atualizado_em = now();
end $$;
revoke all on function public.registrar_sessao() from public, anon;
grant execute on function public.registrar_sessao() to authenticated;

-- ─────────────────────────────────────────────────────────────
-- Perfis dos alunos (nome e e-mail, para a página de administração)
-- e lista de administradores
-- ─────────────────────────────────────────────────────────────
create table if not exists public.perfis (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  nome       text,
  email      text not null,
  criado_em  timestamptz not null default now()
);
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.perfis enable row level security;
alter table public.admins enable row level security;
-- admins: sem políticas (ninguém lê nem altera pelo site; só você, no painel do Supabase)

create or replace function public.sou_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function public.sou_admin() from public, anon;
grant execute on function public.sou_admin() to authenticated;

-- Cria o perfil automaticamente quando alguém se cadastra
create or replace function public.criar_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (user_id, nome, email)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'nome', ''), 120), new.email)
  on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil();

-- Perfis de quem já tinha conta antes desta atualização
insert into public.perfis (user_id, nome, email)
select id, left(coalesce(raw_user_meta_data ->> 'nome', ''), 120), email from auth.users
on conflict (user_id) do nothing;

-- Aluno vê só o próprio perfil; administrador vê todos
drop policy if exists "perfil proprio ou admin" on public.perfis;
create policy "perfil proprio ou admin" on public.perfis
  for select to authenticated using (user_id = auth.uid() or public.sou_admin());

-- Administrador gerencia todas as matrículas e vê todo o progresso
drop policy if exists "admin gerencia matriculas" on public.matriculas;
create policy "admin gerencia matriculas" on public.matriculas
  for all to authenticated using (public.sou_admin()) with check (public.sou_admin());
drop policy if exists "admin le progresso" on public.progresso;
create policy "admin le progresso" on public.progresso
  for select to authenticated using (public.sou_admin());

-- ─────────────────────────────────────────────────────────────
-- TORNAR-SE ADMINISTRADOR (rode uma vez, depois de criar sua conta no site):
--   insert into public.admins (user_id)
--   select id from auth.users where lower(email) = lower('seu@email.com.br');
-- ─────────────────────────────────────────────────────────────

-- ─────────────────────────────────────────────────────────────
-- Atalho para matricular um aluno pelo e-mail (rode no SQL Editor):
--   select public.matricular('aluno@empresa.com.br', 'engenharia-refratarios', null);
--   select public.matricular('aluno@empresa.com.br', 'engenharia-refratarios', now() + interval '12 months');
-- ─────────────────────────────────────────────────────────────
create or replace function public.matricular(p_email text, p_curso text, p_expira timestamptz default null)
returns text language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(p_email);
  if v_id is null then return 'Usuário não encontrado: ' || p_email || ' (ele precisa criar a conta primeiro)'; end if;
  insert into public.matriculas (user_id, curso_slug, expira_em) values (v_id, p_curso, p_expira)
  on conflict (user_id, curso_slug) do update set expira_em = excluded.expira_em;
  return 'Matriculado: ' || p_email || ' em ' || p_curso;
end $$;
revoke all on function public.matricular(text, text, timestamptz) from public, anon, authenticated;

-- Exemplo de cadastro dos vídeos (troque pelos GUIDs reais do Bunny):
-- insert into public.aulas_video (aula_id, curso_slug, bunny_video_id) values
--   ('er-01', 'engenharia-refratarios', 'a1b2c3d4-....'),
--   ('er-02', 'engenharia-refratarios', 'e5f6g7h8-....');
