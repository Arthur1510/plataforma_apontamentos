"use client";

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  LayoutDashboard,
  Loader2,
  TrendingUp,
  BarChart3,
  PieChart as PieIcon,
  Flame,
  ArrowUpRight,
  RefreshCw,
  FolderKanban,
  ShieldAlert,
} from 'lucide-react';
import { Apontamento, Projeto, TIPOS_CONFLITO_OPCOES } from '@/types/apontamento';
import { unwrap } from '@/lib/backend/action-result';
import { loadApontamentosAction } from '@/lib/actions/apontamentos';
import { BackendStatusBanner } from '@/components/apontamentos/BackendStatusBanner';
import { MultiSelectFilter } from '@/components/ui/multi-select-filter';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { brand } from '@/config/brand';

// Cores dos gráficos (derivadas da paleta em src/config/brand.ts)
const STATUS_COLORS = {
  Aberto: '#f59e0b',    // Amber / Amarelo
  Resolvido: '#10B981', // Emerald / Verde
};

const PRIORIDADE_COLORS = {
  Alta: '#f43f5e',   // Rose / Vermelho
  Média: '#f97316',  // Orange / Laranja
  Baixa: 'var(--color-brand-accent)', 
};

const TIPO_CONFLITO_COLORS = [
  'var(--color-brand-accent)',
  'var(--color-brand-secondary)',
  'var(--color-brand)',
  '#f59e0b', // Amber
  '#f43f5e', // Rose
  '#A8A8A8', // Sky Blue
];

export default function DashboardPage() {
  const [apontamentos, setApontamentos] = useState<Apontamento[]>([]);
  const [projetosList, setProjetosList] = useState<Projeto[]>([]);
  const [selectedProjetos, setSelectedProjetos] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchDashboardData = useCallback(async () => {
    setIsLoading(true);
    try {
      const { projetos, apontamentos: lista } = unwrap(await loadApontamentosAction());
      setProjetosList(projetos);
      setApontamentos(lista);
    } catch (err) {
      console.error('Erro ao carregar apontamentos:', err);
      setApontamentos([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Lista Filtrada por Projetos (Multi-Seleção)
  const filteredApontamentos = useMemo(() => {
    if (selectedProjetos.length === 0) return apontamentos;
    return apontamentos.filter((item) => Boolean(item.projeto_id) && selectedProjetos.includes(item.projeto_id!));
  }, [apontamentos, selectedProjetos]);

  // 1. Apontamentos por Disciplina de Origem (Abertos vs Resolvidos)
  const dataPorDisciplinaOrigem = useMemo(() => {
    const mapa: Record<string, { abertos: number; resolvidos: number }> = {};

    filteredApontamentos.forEach((item) => {
      const disc = item.disciplina_origem || 'Geral';
      if (!mapa[disc]) {
        mapa[disc] = { abertos: 0, resolvidos: 0 };
      }
      if (item.status === 'Resolvido') {
        mapa[disc].resolvidos += 1;
      } else {
        mapa[disc].abertos += 1;
      }
    });

    return Object.entries(mapa)
      .map(([disciplina, valores]) => ({
        disciplina,
        Abertos: valores.abertos,
        Resolvidos: valores.resolvidos,
        Total: valores.abertos + valores.resolvidos,
      }))
      .sort((a, b) => b.Total - a.Total);
  }, [filteredApontamentos]);

  // 2. Proporção Geral de Status (Aberto vs Resolvido)
  const dataProporcaoStatus = useMemo(() => {
    const resolvidos = filteredApontamentos.filter((a) => a.status === 'Resolvido').length;
    const abertos = filteredApontamentos.length - resolvidos;

    return [
      { name: 'Resolvidos', value: resolvidos, color: STATUS_COLORS.Resolvido },
      { name: 'Abertos', value: abertos, color: STATUS_COLORS.Aberto },
    ];
  }, [filteredApontamentos]);

  // 3. Distribuição por Tipo de Conflito
  const dataPorTipoConflito = useMemo(() => {
    const counts: Record<string, number> = {};

    TIPOS_CONFLITO_OPCOES.forEach((tc) => {
      counts[tc] = 0;
    });

    filteredApontamentos.forEach((item) => {
      const tc = item.tipo_conflito || 'Conflito Físico';
      counts[tc] = (counts[tc] || 0) + 1;
    });

    return Object.entries(counts).map(([name, value], idx) => ({
      name,
      value,
      color: TIPO_CONFLITO_COLORS[idx % TIPO_CONFLITO_COLORS.length],
    }));
  }, [filteredApontamentos]);

  // 4. Distribuição por Prioridade
  const dataPorPrioridade = useMemo(() => {
    const alta = filteredApontamentos.filter((a) => a.prioridade === 'Alta').length;
    const media = filteredApontamentos.filter((a) => a.prioridade === 'Média').length;
    const baixa = filteredApontamentos.filter((a) => a.prioridade === 'Baixa').length;

    return [
      { prioridade: 'Alta', quantidade: alta, color: PRIORIDADE_COLORS.Alta },
      { prioridade: 'Média', quantidade: media, color: PRIORIDADE_COLORS.Média },
      { prioridade: 'Baixa', quantidade: baixa, color: PRIORIDADE_COLORS.Baixa },
    ];
  }, [filteredApontamentos]);

  // Métricas Principais (KPIs)
  const totalApontamentos = filteredApontamentos.length;
  const totalResolvidos = filteredApontamentos.filter((a) => a.status === 'Resolvido').length;
  const taxaResolucao = totalApontamentos > 0 ? ((totalResolvidos / totalApontamentos) * 100).toFixed(1) : '0';
  const disciplinaComMaisConflitos = dataPorDisciplinaOrigem[0]?.disciplina || 'Nenhum';

  return (
    <main className="min-h-screen bg-neutral-50 dark:bg-brand-bg text-brand dark:text-neutral-100 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Banner de status do banco de dados */}
        <BackendStatusBanner />

        {/* Cabeçalho do Dashboard */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-200/80 dark:border-brand-surface">
          <div>
            <div className="flex items-center gap-2 text-brand-accent dark:text-brand-accent-light font-bold text-xs uppercase tracking-wider">
              <LayoutDashboard className="h-4 w-4" /> {brand.name} • Analytics & Indicadores
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-brand dark:text-white mt-1">
              Dashboard de Indicadores BIM
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              Análise gráfica de interferências técnicas por disciplina, tipo de conflito, resolução e prioridade.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            {/* Multi-Select por Projetos no Dashboard */}
            <MultiSelectFilter
              label="Projetos"
              placeholder="Todos"
              options={projetosList.map((p) => ({ value: p.id, label: p.nome }))}
              selectedValues={selectedProjetos}
              onChange={setSelectedProjetos}
              variant="brand"
              searchable
              className="w-56"
            />

            <Button
              variant="outline"
              size="sm"
              onClick={fetchDashboardData}
              disabled={isLoading}
              className="gap-2 text-xs font-semibold"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Atualizar
            </Button>
          </div>
        </div>

        {/* Cards de KPIs em Destaque */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total */}
          <div className="rounded-xl border border-neutral-200/80 bg-white p-5 dark:border-brand-surface dark:bg-brand shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">Total Apontamentos</span>
              <div className="p-2 rounded-lg bg-neutral-100 dark:bg-brand-surface text-brand-accent">
                <BarChart3 className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-brand dark:text-white">{totalApontamentos}</span>
              <span className="text-xs text-neutral-500 dark:text-neutral-400">registrados</span>
            </div>
          </div>

          {/* Taxa de Resolução */}
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-50/30 p-5 dark:border-emerald-800/30 dark:bg-emerald-950/20 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">Taxa de Resolução</span>
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-emerald-900 dark:text-emerald-200">{taxaResolucao}%</span>
              <span className="text-xs text-emerald-700/70 dark:text-emerald-400/70">concluídos</span>
            </div>
          </div>

          {/* Disciplina de Maior Origem */}
          <div className="rounded-xl border border-brand-accent/20 bg-brand-accent/5 p-5 dark:border-brand-accent/30 dark:bg-brand-accent/15 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-brand-accent-hover dark:text-brand-accent-light uppercase tracking-wider">Maior Origem</span>
              <div className="p-2 rounded-lg bg-brand-accent/15 text-brand-accent dark:text-brand-accent-light">
                <ArrowUpRight className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-lg font-black text-brand dark:text-white truncate" title={disciplinaComMaisConflitos}>
                {disciplinaComMaisConflitos}
              </div>
              <span className="text-xs text-brand-accent-hover dark:text-brand-accent-light/80">mais apontamentos</span>
            </div>
          </div>

          {/* Alta Prioridade */}
          <div className="rounded-xl border border-rose-500/20 bg-rose-50/30 p-5 dark:border-rose-800/30 dark:bg-rose-950/20 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wider">Prioridade Alta</span>
              <div className="p-2 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <Flame className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black text-rose-900 dark:text-rose-200">
                {filteredApontamentos.filter((a) => a.prioridade === 'Alta').length}
              </span>
              <span className="text-xs text-rose-700/70 dark:text-rose-400/70">críticos</span>
            </div>
          </div>
        </div>

        {/* Seção Principal de Gráficos Recharts */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-brand-accent" />
            <p className="text-xs text-neutral-500 font-medium">Carregando relatórios visuais...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Gráfico 1: Barras - Apontamentos por Disciplina de Origem */}
            <Card className="lg:col-span-7 dark:bg-brand dark:border-brand-surface">
              <CardHeader>
                <div className="flex items-center gap-2 text-brand-accent dark:text-brand-accent-light text-xs font-bold uppercase tracking-wider">
                  <BarChart3 className="h-4 w-4" /> Gráfico de Barras
                </div>
                <CardTitle className="text-lg">Apontamentos por Disciplina de Origem</CardTitle>
                <CardDescription>
                  Volume total de interferências e pendências abertas/resolvidas por área técnica.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-80 w-full pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={dataPorDisciplinaOrigem}
                      margin={{ top: 20, right: 20, left: -10, bottom: 40 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                      <XAxis
                        dataKey="disciplina"
                        tick={{ fontSize: 11, fill: '#8C8C8C' }}
                        interval={0}
                        angle={-20}
                        textAnchor="end"
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#8C8C8C' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--color-brand)',
                          borderColor: 'var(--color-brand-surface)',
                          borderRadius: '8px',
                          color: '#ffffff',
                          fontSize: '12px',
                        }}
                      />
                      <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="Abertos" fill={STATUS_COLORS.Aberto} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Resolvidos" fill={STATUS_COLORS.Resolvido} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Gráfico 2: Pizza - Proporção de Status (Aberto vs Resolvido) */}
            <Card className="lg:col-span-5 dark:bg-brand dark:border-brand-surface">
              <CardHeader>
                <div className="flex items-center gap-2 text-brand-accent dark:text-brand-accent-light text-xs font-bold uppercase tracking-wider">
                  <PieIcon className="h-4 w-4" /> Gráfico de Pizza
                </div>
                <CardTitle className="text-lg">Proporção de Status</CardTitle>
                <CardDescription>
                  Distribuição percentual entre apontamentos Abertos e Resolvidos.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-80 w-full flex items-center justify-center relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={dataProporcaoStatus}
                        cx="50%"
                        cy="45%"
                        innerRadius={65}
                        outerRadius={95}
                        paddingAngle={5}
                        dataKey="value"
                        label={({ name, percent }) => `${name}: ${((percent || 0) * 100).toFixed(0)}%`}
                        labelLine={false}
                      >
                        {dataProporcaoStatus.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--color-brand)',
                          borderColor: 'var(--color-brand-surface)',
                          borderRadius: '8px',
                          color: '#ffffff',
                          fontSize: '12px',
                        }}
                      />
                      <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>

                  {/* Número Central no Donut */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-8">
                    <span className="text-2xl font-black text-brand dark:text-white">
                      {totalApontamentos}
                    </span>
                    <span className="text-[10px] text-neutral-500 font-medium uppercase">Total</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Gráfico 3: Categorização por Tipo do Conflito */}
            <Card className="lg:col-span-6">
              <CardHeader>
                <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-xs font-semibold uppercase tracking-wider">
                  <ShieldAlert className="h-4 w-4" /> Tipos de Conflitos BIM
                </div>
                <CardTitle className="text-lg">Classificação de Conflitos</CardTitle>
                <CardDescription>
                  Categorização em Conflito Físico, Concepção Técnica, Inconsistência Normativa, etc.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={dataPorTipoConflito}
                      margin={{ top: 10, right: 20, left: -20, bottom: 40 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 10, fill: '#8C8C8C' }}
                        interval={0}
                        angle={-15}
                        textAnchor="end"
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#8C8C8C' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#171717',
                          borderColor: '#404040',
                          borderRadius: '8px',
                          color: '#FAFAFA',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                        {dataPorTipoConflito.map((entry, index) => (
                          <Cell key={`cell-tc-${index}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Gráfico 4: Distribuição por Nível de Prioridade */}
            <Card className="lg:col-span-6">
              <CardHeader>
                <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 text-xs font-semibold uppercase tracking-wider">
                  <Flame className="h-4 w-4" /> Distribuição de Níveis
                </div>
                <CardTitle className="text-lg">Apontamentos por Nível de Prioridade</CardTitle>
                <CardDescription>
                  Classificação da gravidade dos problemas registrados no projeto.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      layout="vertical"
                      data={dataPorPrioridade}
                      margin={{ top: 10, right: 30, left: 20, bottom: 10 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#8C8C8C' }} />
                      <YAxis dataKey="prioridade" type="category" tick={{ fontSize: 12, fill: '#8C8C8C' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#171717',
                          borderColor: '#404040',
                          borderRadius: '8px',
                          color: '#FAFAFA',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="quantidade" radius={[0, 6, 6, 0]}>
                        {dataPorPrioridade.map((entry, index) => (
                          <Cell key={`cell-prio-${index}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </main>
  );
}
