"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, ListFilter, FolderKanban, FileText, Presentation, LogOut, User as UserIcon, LogIn, Menu, X, ChevronRight, PanelLeftClose, ShieldAlert, Calculator } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Button } from '@/components/ui/button';
import { getCurrentUserAction, signOutAction } from '@/lib/actions/auth';
import { publicBackend } from '@/lib/backend/public-config';
import { brand } from '@/config/brand';

export function Navigation() {
  const pathname = usePathname();
  const router = useRouter();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  
  // Estado do Menu Mobile (Drawer)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  // Estado do Menu Desktop (Recolher / Expandir no clique)
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(false);

  // Atualiza o usuário exibido a cada troca de rota (login, logout e expiração de sessão)
  useEffect(() => {
    if (publicBackend.auth === 'none') return;
    let active = true;
    getCurrentUserAction()
      .then((user) => {
        if (active) setUserEmail(user?.email ?? null);
      })
      .catch(() => {
        if (active) setUserEmail(null);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  // Fechar menu mobile ao trocar de rota
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      if (publicBackend.auth !== 'none') {
        await signOutAction();
      }
      setUserEmail(null);
      router.push('/login');
      router.refresh();
    } catch (err) {
      console.error('Erro ao efetuar logout:', err);
    } finally {
      setIsLoggingOut(false);
    }
  };

  const navSections = [
    {
      id: 'apontamentos',
      title: 'Gestão de Apontamentos',
      items: [
        { href: '/projetos', label: 'Projetos', icon: FolderKanban },
        { href: '/', label: 'Apontamentos', icon: ListFilter },
        { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { href: '/relatorios', label: 'Relatórios PDF', icon: FileText },
        { href: '/rsc', label: 'Módulo RSC', icon: ShieldAlert },
        { href: '/apresentacao', label: 'Resumo', icon: Presentation },
      ],
    },
    {
      id: 'orcamentos',
      title: 'Orçamentos & Medições',
      items: [
        { href: '/orcamentos', label: 'Orçamentos & Medições', icon: Calculator, badge: 'Módulo' },
      ],
    },
  ];

  const isLoginPage = pathname === '/login';
  const isPresentationPage = pathname === '/apresentacao';

  if (isLoginPage || isPresentationPage) return null;
  return (
    <>
      {/* 1. BARRA SUPERIOR MOBILE (Apenas em telas de celular < md) */}
      <header className="md:hidden sticky top-0 z-40 w-full border-b border-neutral-200 dark:border-brand-surface bg-white/95 dark:bg-brand/95 backdrop-blur-md px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {/* Botão Hambúrguer Sólido no Mobile */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 rounded-xl bg-brand-accent text-white shadow-md hover:bg-brand-accent-hover active:scale-95 transition-all flex items-center justify-center cursor-pointer"
            title="Abrir menu lateral"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link href="/" className="flex items-center gap-2">
            <div className="px-2 py-0.5 rounded bg-brand dark:bg-white text-white dark:text-brand font-black text-xs tracking-wider border border-brand-accent/40">
              {brand.shortName}
            </div>
            <div className="flex flex-col">
              {brand.tagline && <span className="font-extrabold text-sm text-brand dark:text-white tracking-tight leading-none">{brand.tagline}</span>}
              <span className="text-[9px] font-bold text-brand-accent tracking-widest leading-none mt-0.5">
                GESTÃO BIM 2026
              </span>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
        </div>
      </header>

      {/* 2. MENU LATERAL DESKTOP COM FUNÇÃO DE CLIQUE PARA OCULTAR / EXPANDIR */}
      <aside
        className={cn(
          "hidden md:flex flex-col h-screen sticky top-0 border-r border-neutral-200 dark:border-brand-surface bg-white dark:bg-brand justify-between p-4 z-40 shrink-0 select-none transition-all duration-300 shadow-sm",
          isDesktopCollapsed ? "w-20 items-center" : "w-64"
        )}
      >
        <div className="space-y-6 w-full">
          {/* Header do Menu Lateral Desktop */}
          <div className={cn("flex flex-col border-b border-neutral-100 dark:border-brand-surface pb-4", isDesktopCollapsed && "items-center")}>
            <div className={cn("flex items-center justify-between w-full", isDesktopCollapsed && "justify-center")}>
              <div className="flex items-center gap-3 overflow-hidden">
                {/* Botão Hambúrguer Sólido Clicável */}
                <button
                  type="button"
                  onClick={() => setIsDesktopCollapsed(!isDesktopCollapsed)}
                  className="p-2 rounded-xl bg-brand-accent text-white shadow-md hover:bg-brand-accent-hover active:scale-95 transition-all flex items-center justify-center cursor-pointer shrink-0"
                  title={isDesktopCollapsed ? "Expandir menu lateral" : "Ocultar / Recolher menu lateral"}
                >
                  <Menu className="h-4 w-4" />
                </button>

                {!isDesktopCollapsed && (
                  <Link href="/" className="flex flex-col">
                    <div className="flex items-center gap-1.5">
                      <span className="font-black text-lg text-brand dark:text-white tracking-wider">
                        {brand.shortName}
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-accent/15 text-brand-accent dark:bg-brand-accent/25 dark:text-brand-accent-light">
                        2026
                      </span>
                    </div>
                    {brand.tagline && <span className="text-[10px] font-bold text-neutral-500 dark:text-neutral-300 uppercase tracking-widest">{brand.tagline}</span>}
                  </Link>
                )}
              </div>

              {!isDesktopCollapsed && (
                <button
                  type="button"
                  onClick={() => setIsDesktopCollapsed(true)}
                  className="text-neutral-400 hover:text-brand dark:hover:text-white p-1"
                  title="Esconder menu"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Linha gradiente sutil */}
            {!isDesktopCollapsed && (
              <div className="brand-gradient-bar mt-3.5 opacity-80" />
            )}
          </div>

          {/* Links de Navegação Lateral Agrupados */}
          <nav className="space-y-4 w-full">
            {navSections.map((section, sIdx) => (
              <div key={section.id} className="space-y-1 w-full">
                {sIdx > 0 && (
                  <div
                    className={cn(
                      "border-t border-neutral-200/80 dark:border-brand-surface my-3",
                      isDesktopCollapsed ? "w-8 mx-auto" : "mx-2"
                    )}
                  />
                )}

                {!isDesktopCollapsed && (
                  <div className="flex items-center justify-between px-3 py-1 mb-1">
                    <span className="text-[10px] font-extrabold text-neutral-400 dark:text-neutral-400 uppercase tracking-wider truncate">
                      {section.title}
                    </span>
                    {section.id === 'orcamentos' && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-brand-accent/15 text-brand-accent-hover dark:text-brand-accent-light">
                        Módulo
                      </span>
                    )}
                  </div>
                )}

                <div className="space-y-1">
                  {section.items.map((link) => {
                    const Icon = link.icon;
                    const isActive = link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);

                    return (
                      <Link
                        key={`desktop-side-${link.href}`}
                        href={link.href}
                        title={isDesktopCollapsed ? `${link.label} (${section.title})` : undefined}
                        className={cn(
                          "flex items-center rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 relative group",
                          isDesktopCollapsed ? "justify-center p-3" : "justify-between px-3.5 py-2.5",
                          isActive
                            ? "bg-brand-accent/10 text-brand-accent-hover dark:bg-brand-accent/20 dark:text-brand-accent-light font-bold border border-brand-accent/30 dark:border-brand-accent/40 shadow-xs"
                            : "text-neutral-600 hover:text-brand hover:bg-neutral-100 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-brand-surface/70"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className={cn("h-4 w-4 shrink-0", isActive ? "text-brand-accent dark:text-brand-accent-light" : "text-neutral-400")} />
                          {!isDesktopCollapsed && <span className="truncate">{link.label}</span>}
                        </div>
                        {!isDesktopCollapsed && isActive && <ChevronRight className="h-4 w-4 text-brand-accent dark:text-brand-accent-light shrink-0" />}

                        {/* Tooltip flutuante quando o menu estiver recolhido */}
                        {isDesktopCollapsed && (
                          <div className="absolute left-full ml-3 px-2.5 py-1 rounded-md bg-brand text-white text-xs font-semibold whitespace-nowrap shadow-md opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 border border-brand-surface">
                            <span>{link.label}</span>
                            <span className="text-[10px] text-brand-accent block font-normal">{section.title}</span>
                          </div>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* Rodapé do Menu Lateral (User & Theme & Logout) */}
        <div className="pt-4 border-t border-neutral-100 dark:border-brand-surface space-y-3 w-full">
          {!isDesktopCollapsed && (
            <div className="text-[10px] text-neutral-400 dark:text-neutral-400 font-medium px-1 flex items-center justify-between">
              <span>{brand.name}</span>
            </div>
          )}

          {!isDesktopCollapsed && userEmail && (
            <div className="flex items-center gap-2 text-xs font-semibold px-3 py-2 rounded-xl bg-neutral-100 text-brand dark:bg-brand-surface dark:text-neutral-200 border border-neutral-200 dark:border-brand-surface shadow-2xs truncate">
              <UserIcon className="h-3.5 w-3.5 text-brand-accent shrink-0" />
              <span className="truncate" title={userEmail}>{userEmail}</span>
            </div>
          )}

          <div className={cn("flex items-center justify-between gap-2", isDesktopCollapsed && "justify-center")}>
            {!isDesktopCollapsed && <span className="text-xs text-neutral-500 dark:text-neutral-400 font-medium pl-1">Tema da Tela</span>}
            <ThemeToggle />
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            disabled={isLoggingOut}
            title={isDesktopCollapsed ? "Encerrar sessão" : undefined}
            className={cn(
              "w-full text-xs font-semibold text-neutral-600 hover:text-rose-600 hover:bg-rose-50 dark:text-neutral-300 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 gap-2 h-9",
              isDesktopCollapsed && "justify-center px-0"
            )}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!isDesktopCollapsed && <span>Encerrar Sessão</span>}
          </Button>
        </div>
      </aside>

      {/* 3. DRAWER MOBILE (SLIDE OVER APENAS QUANDO ABERTO NO CELULAR) */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex animate-in fade-in-0 duration-200">
          <div
            className="fixed inset-0 bg-brand/80 backdrop-blur-xs"
            onClick={() => setIsMobileMenuOpen(false)}
          />

          <div className="relative w-4/5 max-w-xs bg-white dark:bg-brand h-full border-r border-neutral-200 dark:border-brand-surface p-6 flex flex-col justify-between shadow-2xl z-10">
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-neutral-100 dark:border-brand-surface pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-brand-accent text-white shadow-md">
                    <Menu className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="font-black text-lg text-brand dark:text-white tracking-wide block">
                      {brand.shortName}
                    </span>
                    {brand.tagline && <span className="text-[9px] font-bold text-brand-accent uppercase tracking-wider block">{brand.tagline}</span>}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="h-8 w-8 text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>

              <nav className="space-y-4 overflow-y-auto max-h-[calc(100vh-220px)] pr-1">
                {navSections.map((section, sIdx) => (
                  <div key={`mobile-section-${section.id}`} className="space-y-1.5">
                    {sIdx > 0 && (
                      <div className="border-t border-neutral-200/80 dark:border-brand-surface my-2 mx-1" />
                    )}
                    <div className="flex items-center justify-between px-3 mb-1">
                      <span className="text-[10px] font-extrabold text-neutral-400 dark:text-neutral-400 uppercase tracking-wider block">
                        {section.title}
                      </span>
                      {section.id === 'orcamentos' && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-brand-accent/15 text-brand-accent-hover dark:text-brand-accent-light">
                          Módulo
                        </span>
                      )}
                    </div>
                    {section.items.map((link) => {
                      const Icon = link.icon;
                      const isActive = link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);

                      return (
                        <Link
                          key={`mobile-drawer-${link.href}`}
                          href={link.href}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className={cn(
                            "flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all",
                            isActive
                              ? "bg-brand-accent/10 text-brand-accent-hover dark:bg-brand-accent/20 dark:text-brand-accent-light border border-brand-accent/40 font-bold"
                              : "text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-brand-surface/60"
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <Icon className={cn("h-4 w-4", isActive ? "text-brand-accent dark:text-brand-accent-light" : "text-neutral-400")} />
                            <span>{link.label}</span>
                          </div>
                          <ChevronRight className="h-4 w-4 text-neutral-400" />
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </nav>
            </div>

            <div className="pt-4 border-t border-neutral-100 dark:border-brand-surface space-y-3">
              {userEmail && (
                <div className="flex items-center gap-2 text-xs font-semibold px-3 py-2.5 rounded-xl bg-neutral-100 text-brand dark:bg-brand-surface dark:text-neutral-200 border border-neutral-200 dark:border-brand-surface shadow-2xs truncate">
                  <UserIcon className="h-4 w-4 text-brand-accent shrink-0" />
                  <span className="truncate">{userEmail}</span>
                </div>
              )}
              <Button
                variant="outline"
                onClick={handleLogout}
                className="w-full text-xs font-semibold text-rose-600 border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 gap-2 h-10"
              >
                <LogOut className="h-4 w-4" /> Encerrar Sessão
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
