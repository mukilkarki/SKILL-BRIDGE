import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckSquare,
  Compass,
  FolderGit2,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  SlidersHorizontal,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useAuthRouter } from '../context/AuthContext.tsx';

interface NavItem {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'Career Tracks', path: '/careers', icon: Compass },
  { label: 'Skill Assessment', path: '/assessment', icon: SlidersHorizontal },
  { label: 'Skill-Gap Analysis', path: '/gap-analysis', icon: BarChart3 },
  { label: 'My Roadmap', path: '/roadmap', icon: GitBranch },
  { label: 'AI Agents Hub', path: '/agents', icon: Sparkles },
  { label: 'Resources & RAG', path: '/resources', icon: BookOpen },
  { label: 'Projects', path: '/projects', icon: FolderGit2 },
  { label: 'Progress', path: '/progress', icon: CheckSquare },
  { label: 'Student Profile', path: '/profile', icon: User },
  { label: 'Account Settings', path: '/settings', icon: Settings },
];

interface WorkspaceLayoutProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export const WorkspaceLayout: React.FC<WorkspaceLayoutProps> = ({
  title,
  subtitle,
  actions,
  children,
}) => {
  const { user, profile, currentPath, navigate, logout } = useAuthRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (path: string) => {
    setMobileMenuOpen(false);
    navigate(path);
  };

  return (
    <div className="min-h-screen bg-[#060B14] text-slate-100 flex overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0B1220] border-r border-slate-800/80">
        <div className="h-16 px-6 flex items-center border-b border-slate-800/80">
          <button
            type="button"
            onClick={() => handleNav('/dashboard')}
            className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-cyan-300 transition-colors cursor-pointer"
          >
            SKILL BRIDGE
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentPath === item.path;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-blue-600/15 text-cyan-300 border border-blue-500/30'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80">
          <div className="mb-3 px-2">
            <p className="text-sm font-medium text-slate-100 truncate">
              {profile?.fullName || 'Student Account'}
            </p>
            <p className="text-xs text-slate-400 truncate">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-rose-300 hover:bg-slate-800/60 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#0B1220] border-r border-slate-800 flex flex-col z-10">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-800">
              <span className="text-base font-bold tracking-tight text-white">SKILL BRIDGE</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = currentPath === item.path;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleNav(item.path)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-blue-600/15 text-cyan-300 border border-blue-500/30'
                        : 'text-slate-300 hover:bg-slate-800/60 border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-800">
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-300 hover:text-rose-300 hover:bg-slate-800/60"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 min-h-16 py-2.5 sm:py-0 sm:h-16 bg-[#060B14]/90 backdrop-blur-md border-b border-slate-800/80 px-3.5 sm:px-6 lg:px-8 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-300 hover:text-white rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>Workspace</span>
                <span aria-hidden="true">/</span>
                <span className="text-slate-200 truncate">{title}</span>
              </div>
              <h1 className="text-base sm:text-lg font-semibold text-white truncate">{title}</h1>
            </div>
          </div>

          {actions && (
            <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto overflow-x-auto pb-0.5 sm:pb-0 sm:shrink-0">
              {actions}
            </div>
          )}
        </header>

        <main className="flex-1 px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8 max-w-7xl w-full mx-auto">
          {subtitle && <p className="text-sm text-slate-400 mb-6 max-w-3xl">{subtitle}</p>}
          {children}
        </main>
      </div>
    </div>
  );
};
