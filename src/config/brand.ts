import type { CSSProperties } from 'react';

/**
 * Identidade visual (white label).
 *
 * Este é o ÚNICO arquivo que precisa ser alterado para aplicar a marca de um
 * cliente: nome, sigla do logotipo, site e paleta de cores. As cores são
 * injetadas como variáveis CSS no <html> (ver src/app/layout.tsx) e consumidas
 * pelos utilitários Tailwind `brand-*` definidos em src/app/globals.css.
 */
export const brand = {
  /** Nome completo da empresa, exibido em cabeçalhos, capas e rodapés. */
  name: 'Sua Empresa',
  /** Texto curto usado como logotipo (2 a 5 caracteres funcionam melhor). */
  shortName: 'LOGO',
  /** Subtítulo opcional exibido abaixo do logotipo. Deixe '' para ocultar. */
  tagline: '',
  /** Site exibido no rodapé do login e nos relatórios. Deixe '' para ocultar. */
  website: 'www.suaempresa.com.br',
  /** Nome do produto, usado no título da aba do navegador e nos relatórios. */
  productName: 'Gestão Integrada de Apontamentos BIM',

  /**
   * Paleta padrão em escala de cinza (neutra, sem identidade de cliente).
   * Para aplicar uma marca, troque estes valores pelas cores do cliente.
   */
  colors: {
    /** Fundo escuro da aplicação (modo escuro). */
    bg: '#0A0A0A',
    /** Tom intermediário entre o fundo e a cor principal. */
    deep: '#121212',
    /** Cor principal (textos fortes, cabeçalhos, botões padrão). */
    primary: '#171717',
    /** Superfícies levemente elevadas. */
    raised: '#1C1C1C',
    /** Superfícies de cartões e painéis (modo escuro). */
    surface: '#262626',
    /** Hover de superfícies. */
    surfaceHover: '#333333',
    /** Cor de destaque (botões de ação, links, ícones) no modo claro. */
    accent: '#404040',
    /** Hover da cor de destaque no modo claro. */
    accentHover: '#262626',
    /** Variação clara da cor de destaque (textos no modo escuro). */
    accentLight: '#E5E5E5',
    /** Segunda cor da marca, usada no final dos degradês. */
    secondary: '#737373',
    /**
     * Ajustes do modo escuro: a cor de destaque precisa ser mais clara sobre fundo escuro.
     * Com uma marca colorida de luminosidade média, pode repetir os valores de accent/accentHover.
     */
    dark: {
      accent: '#6B6B6B',
      accentHover: '#5A5A5A',
    },
  },
} as const;

/** Variáveis CSS correspondentes à paleta, aplicadas no elemento <html>. */
export const brandCssVars = {
  '--color-brand-bg': brand.colors.bg,
  '--color-brand-deep': brand.colors.deep,
  '--color-brand': brand.colors.primary,
  '--color-brand-raised': brand.colors.raised,
  '--color-brand-surface': brand.colors.surface,
  '--color-brand-surface-hover': brand.colors.surfaceHover,
  '--brand-accent': brand.colors.accent,
  '--brand-accent-hover': brand.colors.accentHover,
  '--brand-accent-dark': brand.colors.dark.accent,
  '--brand-accent-hover-dark': brand.colors.dark.accentHover,
  '--color-brand-accent-light': brand.colors.accentLight,
  '--color-brand-secondary': brand.colors.secondary,
} as CSSProperties;
