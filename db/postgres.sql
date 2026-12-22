-- =========================================================
-- SCHEMA PARA POSTGRESQL PRÓPRIO (DATA_PROVIDER=postgres)
-- PostgreSQL 13 ou superior. Idempotente: pode ser executado várias vezes.
--
--   psql "$DATABASE_URL" -f db/postgres.sql
--
-- Diferente do schema.sql (Supabase), não há RLS nem Storage: o acesso
-- ao banco acontece apenas pelo servidor da aplicação, que exige login.
-- =========================================================

-- Usuários da autenticação local (AUTH_PROVIDER=local)
CREATE TABLE IF NOT EXISTS public.usuarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL
);

-- Projetos
CREATE TABLE IF NOT EXISTS public.projetos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    nome VARCHAR(255) NOT NULL,
    descricao TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'Ativo' CHECK (status IN ('Ativo', 'Inativo')),
    pavimentos TEXT[] DEFAULT '{}'
);

-- Apontamentos
CREATE TABLE IF NOT EXISTS public.apontamentos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    titulo VARCHAR(255) NOT NULL,
    descricao TEXT NOT NULL,
    disciplina_origem VARCHAR(100) NOT NULL,
    disciplina_destino VARCHAR(100),
    disciplinas_destino TEXT[] DEFAULT '{}',
    status VARCHAR(20) NOT NULL DEFAULT 'Aberto' CHECK (status IN ('Aberto', 'Resolvido')),
    prioridade VARCHAR(20) NOT NULL DEFAULT 'Média' CHECK (prioridade IN ('Baixa', 'Média', 'Alta')),
    tipo_conflito VARCHAR(50) NOT NULL DEFAULT 'Conflito Físico' CHECK (tipo_conflito IN ('Conflito Físico', 'Concepção Técnica', 'Inconsistência Normativa', 'Definição de Produto', 'Informação')),
    solucao TEXT,
    url_imagem TEXT,
    url_imagem_solucao TEXT,
    imagens_apontamento TEXT[] DEFAULT '{}',
    imagens_solucao TEXT[] DEFAULT '{}',
    pavimento TEXT,
    localizacao TEXT,
    projeto_id UUID REFERENCES public.projetos(id) ON DELETE CASCADE
);

-- Conflitos RSC
CREATE TABLE IF NOT EXISTS public.apontamentos_rsc (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    projeto_id UUID REFERENCES public.projetos(id) ON DELETE CASCADE,
    codigo_conflito INTEGER NOT NULL,
    status_rsc TEXT NOT NULL DEFAULT 'Aguardando Solução',
    prioridade TEXT NOT NULL DEFAULT 'Normal',
    tipo_conflito TEXT NOT NULL DEFAULT 'Conflito Normativo',
    disciplina_principal TEXT NOT NULL,
    disciplinas_envolvidas TEXT[] DEFAULT '{}',
    edificacao TEXT DEFAULT 'TORRE',
    pavimentos TEXT[] DEFAULT '{}',
    local_edificacao TEXT,
    localizacao TEXT,
    descricao TEXT NOT NULL,
    solucao TEXT,
    url_imagem TEXT,
    imagens TEXT[] DEFAULT '{}',
    data_criacao_rsc DATE,
    data_ultima_alteracao DATE,
    numero_relatorio TEXT,
    CONSTRAINT uq_apontamentos_rsc_projeto_codigo UNIQUE (projeto_id, codigo_conflito)
);

CREATE INDEX IF NOT EXISTS idx_apontamentos_projeto ON public.apontamentos(projeto_id);
CREATE INDEX IF NOT EXISTS idx_apontamentos_rsc_projeto ON public.apontamentos_rsc(projeto_id);
CREATE INDEX IF NOT EXISTS idx_apontamentos_rsc_status ON public.apontamentos_rsc(status_rsc);
CREATE INDEX IF NOT EXISTS idx_apontamentos_rsc_codigo ON public.apontamentos_rsc(codigo_conflito);

-- =========================================================
-- Módulo financeiro: Orçamentos, Contratos e Medições
-- =========================================================

CREATE TABLE IF NOT EXISTS public.obras_cad (
    id TEXT PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    cc TEXT,
    codigo TEXT NOT NULL UNIQUE,
    nome TEXT NOT NULL,
    endereco TEXT,
    status TEXT DEFAULT 'Ativa'
);

CREATE TABLE IF NOT EXISTS public.fornecedores_cad (
    id TEXT PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    id_sienge TEXT,
    fornecedor TEXT NOT NULL,
    tipo TEXT
);

CREATE TABLE IF NOT EXISTS public.orcamentos_base (
    id TEXT PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    obra TEXT NOT NULL,
    nome_obra TEXT,
    disciplina TEXT NOT NULL,
    subdisciplina TEXT NOT NULL,
    orcamento_base NUMERIC(15, 2) NOT NULL DEFAULT 0,
    valor_contratado NUMERIC(15, 2) DEFAULT 0,
    saldo_a_contratar NUMERIC(15, 2) DEFAULT 0,
    valor_medido NUMERIC(15, 2) DEFAULT 0,
    saldo_medicao NUMERIC(15, 2) DEFAULT 0,
    valor_tendencia NUMERIC(15, 2),
    justificativa_tendencia TEXT,
    categoria TEXT NOT NULL DEFAULT 'Projeto' CHECK (categoria IN ('Projeto', 'Legalização', 'Qualidade', 'Orçamento', 'Novos Negócios', 'Negócios', 'Obra')),
    status TEXT NOT NULL DEFAULT 'A contratar',
    origem TEXT DEFAULT 'orcado'
);

CREATE TABLE IF NOT EXISTS public.contratos_obras (
    id TEXT PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    num_sienge TEXT,
    empresa TEXT NOT NULL,
    obra TEXT NOT NULL,
    disciplina TEXT NOT NULL,
    subdisciplina TEXT NOT NULL,
    valor_contrato NUMERIC(15, 2) NOT NULL DEFAULT 0,
    valor_original NUMERIC(15, 2),
    valor_aditivos NUMERIC(15, 2) DEFAULT 0,
    aditivos JSONB DEFAULT '[]',
    distrato JSONB,
    apropriacoes JSONB DEFAULT '[]',
    status TEXT DEFAULT 'Ativo',
    categoria TEXT NOT NULL DEFAULT 'Projeto' CHECK (categoria IN ('Projeto', 'Legalização', 'Qualidade', 'Orçamento', 'Novos Negócios', 'Negócios', 'Obra'))
);

CREATE TABLE IF NOT EXISTS public.medicoes_contratos (
    id TEXT PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    contrato_id TEXT NOT NULL REFERENCES public.contratos_obras(id) ON DELETE CASCADE,
    empresa TEXT NOT NULL,
    obra TEXT NOT NULL,
    etapa TEXT NOT NULL,
    percentual NUMERIC(6, 4) NOT NULL DEFAULT 0,
    data_prevista DATE,
    data_medicao DATE,
    data_referencia DATE,
    mes_competencia TEXT,
    valor_medicao NUMERIC(15, 2) NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'A Medir',
    nf TEXT,
    data_pagamento DATE,
    apropriacao JSONB,
    distribuicao JSONB
);

-- Colunas do rateio (apropriação) em bancos criados antes desta versão
-- apropriacoes: [{ disciplina, subdisciplina, valor }] | origem: 'orcado' ou 'nao_orcado'
-- apropriacao: parcela medida { disciplina, subdisciplina } | distribuicao: rateio congelado da medição
ALTER TABLE public.contratos_obras ADD COLUMN IF NOT EXISTS apropriacoes JSONB DEFAULT '[]';
ALTER TABLE public.orcamentos_base ADD COLUMN IF NOT EXISTS origem TEXT DEFAULT 'orcado';
ALTER TABLE public.medicoes_contratos ADD COLUMN IF NOT EXISTS apropriacao JSONB;
ALTER TABLE public.medicoes_contratos ADD COLUMN IF NOT EXISTS distribuicao JSONB;

CREATE TABLE IF NOT EXISTS public.disciplinas_cad (
    id TEXT PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    codigo TEXT NOT NULL,
    disciplina TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.subdisciplinas_cad (
    id TEXT PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    disciplina TEXT NOT NULL,
    cod_disciplina TEXT NOT NULL,
    subdisciplina TEXT NOT NULL,
    cod_subdisciplina TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orcamentos_obra ON public.orcamentos_base(obra);
CREATE INDEX IF NOT EXISTS idx_orcamentos_categoria ON public.orcamentos_base(categoria);
CREATE INDEX IF NOT EXISTS idx_contratos_obra ON public.contratos_obras(obra);
CREATE INDEX IF NOT EXISTS idx_contratos_categoria ON public.contratos_obras(categoria);
CREATE INDEX IF NOT EXISTS idx_contratos_empresa ON public.contratos_obras(empresa);
CREATE INDEX IF NOT EXISTS idx_medicoes_contrato ON public.medicoes_contratos(contrato_id);
CREATE INDEX IF NOT EXISTS idx_medicoes_obra ON public.medicoes_contratos(obra);
CREATE INDEX IF NOT EXISTS idx_medicoes_status ON public.medicoes_contratos(status);
