# Gestão Integrada de Apontamentos BIM

Plataforma web para registro e acompanhamento de apontamentos de compatibilização de projetos,
importação de relatórios RSC em PDF, dashboards, apresentações, relatórios A4 e controle de
orçamentos, contratos e medições.

Construída com Next.js 16, React 19 e Tailwind CSS 4. O banco de dados, o login e o armazenamento de
imagens são intercambiáveis: a plataforma roda sobre o Supabase, sobre um PostgreSQL próprio ou em
modo local, sem nenhuma infraestrutura.

## 1. Requisitos

- Node.js 20 ou superior
- Um dos backends abaixo

## 2. Backends

O navegador nunca acessa o banco diretamente. Todas as leituras e gravações passam por Server Actions
do Next.js, que exigem login e usam o provedor configurado. São três camadas independentes:

| Camada        | Variável           | Opções                                                         |
| ------------- | ------------------ | -------------------------------------------------------------- |
| Banco         | `DATA_PROVIDER`    | `supabase`, `postgres`, `file` (arquivo JSON local)            |
| Login         | `AUTH_PROVIDER`    | `supabase`, `local` (usuários no próprio banco), `none`        |
| Imagens       | `STORAGE_PROVIDER` | `supabase`, `s3` (AWS S3, MinIO, Cloudflare R2…), `local`      |

Sem essas variáveis, a escolha é automática: com credenciais do Supabase, tudo usa o Supabase;
com `DATABASE_URL`, usa PostgreSQL com login local; sem nada, entra no modo local.
Todas as variáveis estão documentadas em [`.env.local.example`](.env.local.example). Copie esse arquivo
para `.env.local` e preencha a opção escolhida.

> As variáveis precisam estar definidas também no momento do `npm run build`: a interface usa
> `DATA_PROVIDER` e `AUTH_PROVIDER` para decidir, por exemplo, se mostra o aviso de modo local e o
> usuário logado. Ao trocar de provedor, gere um novo build.

### Opção A: Supabase

1. No painel do Supabase, abra **SQL Editor** e execute [`schema.sql`](schema.sql). Ele cria as tabelas,
   o bucket de imagens `clashes` e políticas que liberam acesso apenas a usuários autenticados.
2. Em **Authentication → Users**, crie os usuários que poderão acessar o sistema.
3. No `.env.local`, preencha `SUPABASE_URL` e `SUPABASE_ANON_KEY` (**Project Settings → API**).

As antigas `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` continuam aceitas.
A chave `service_role` (`SUPABASE_SERVICE_ROLE_KEY`) só é necessária se o login não for pelo Supabase.
Ela fica apenas no servidor; nunca a coloque em variáveis `NEXT_PUBLIC_*`.

### Opção B: PostgreSQL próprio

1. Crie um banco (PostgreSQL 13 ou superior) e execute [`db/postgres.sql`](db/postgres.sql):
   `psql "$DATABASE_URL" -f db/postgres.sql`
2. No `.env.local`, defina `DATABASE_URL` e um `AUTH_SECRET` com pelo menos 32 caracteres
   (`node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`).
3. Para as imagens, configure `STORAGE_PROVIDER=s3` com um bucket ou deixe `local` (pasta `.data/`
   do servidor).
4. Abra `/login` e use **Criar conta** para cadastrar o primeiro usuário. Depois disso, novos cadastros
   ficam bloqueados, a menos que `AUTH_ALLOW_SIGNUP=true`.

### Opção C: modo local (demonstração)

Sem nenhuma variável, ou com `npm run dev:mock`, os dados ficam em `.data/db.json`, as imagens em
`.data/uploads/` e o acesso não pede login. Um aviso no topo das telas indica esse modo.
Para exigir login nesse modo, defina `AUTH_PROVIDER=local` e `AUTH_SECRET`.

> Em hospedagens serverless (como a Vercel) o disco não é persistente: use Supabase ou PostgreSQL + S3.

## 3. Identidade visual

Toda a marca fica em um único arquivo: [`src/config/brand.ts`](src/config/brand.ts).

| Campo          | Onde aparece                                                   |
| -------------- | -------------------------------------------------------------- |
| `name`         | Cabeçalhos, menu lateral, capas de relatório, título da aba    |
| `shortName`    | Texto usado como logotipo (menu, login, capas)                 |
| `website`      | Rodapé do login e das apresentações (deixe `''` para ocultar)  |
| `productName`  | Título da aba do navegador                                     |
| `colors.*`     | Paleta completa da interface, gráficos e relatórios            |

As cores são aplicadas como variáveis CSS e usadas pelos utilitários Tailwind `brand-*`
(`bg-brand`, `text-brand-accent`, `from-brand-accent to-brand-secondary` etc.). Para trocar o favicon,
substitua `src/app/favicon.ico`.

O título do dashboard executivo exportado em Excel fica no modelo `public/templates/template_orcamentos.xlsx`
e pode ser editado diretamente no Excel, mantendo os nomes das abas.

## 4. Executar

```bash
npm install
npm run dev        # desenvolvimento em http://localhost:3000
npm run dev:mock   # modo local, sem banco externo e sem login
npm run build      # build de produção
npm start          # servidor de produção
```

## Estrutura

```
src/
  app/            páginas (apontamentos, RSC, dashboard, apresentação, relatórios, orçamentos, projetos, login)
  components/     componentes de interface por módulo
  config/brand.ts identidade visual
  lib/
    actions/      Server Actions chamadas pelas telas (exigem login)
    api/          funções de navegador (upload de imagens, orçamentos)
    backend/      provedores de dados, login e storage, e os repositórios de domínio
    ...           parsers de PDF, exportação Excel, utilitários
  types/          tipos TypeScript do domínio
src/proxy.ts      proteção das rotas e renovação da sessão
schema.sql        estrutura do banco no Supabase
db/postgres.sql   estrutura do banco em PostgreSQL próprio
```
