import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Archive,
  BookOpen,
  CalendarDays,
  Camera,
  Clock,
  Home,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BotanicalSprig } from '../components/FloralDecor';

const NAV_ITEMS = [
  { to: '/', label: 'Home Dashboard', icon: Home, end: true },
  { to: '/diary', label: 'Daily Diary', icon: BookOpen },
  { to: '/dreams', label: 'My 2027 Dreams', icon: Target },
  { to: '/scrapbook', label: 'Scrapbook', icon: Camera },
  { to: '/calendar', label: 'Memory Calendar', icon: CalendarDays },
  { to: '/archive', label: 'Saved Details', icon: Archive },
  { to: '/wrapped', label: 'My 2027 Wrapped', icon: Sparkles },
  { to: '/on-this-day', label: 'On This Day', icon: Clock },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { owner, settings, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const title = settings?.journalTitle || "Lytra's Diary";
  const tagline = settings?.journalTagline || 'My days, my dreams, my memories.';

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-5">
      <div>
        <div className="mb-6 text-center">
          <p className="font-hand text-2xl text-[#8d6d5c]">private journal</p>
          <h2 className="font-serif text-2xl font-semibold tracking-tight text-[#5a4033]">
            {title} <span className="text-[#765747]">♡</span>
          </h2>
          <p className="mt-1 text-xs text-[#7a6457]">{tagline}</p>
          {settings?.showFloralAccents !== false && (
            <BotanicalSprig className="mx-auto mt-3 h-6 w-28 opacity-85" />
          )}
        </div>

        <nav className="space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#765747] text-[#FFFDF9] shadow-sm'
                      : 'text-[#5a4033] hover:bg-[#F2E9DC] hover:text-[#463329]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 border-t border-[#D8C8B8]/80 pt-4">
        <div className="mb-3 rounded-xl bg-[#F2E9DC]/70 px-3 py-2">
          <p className="truncate text-xs font-semibold text-[#5a4033]">
            {owner?.displayName || 'Lytra'}
          </p>
          <p className="truncate text-[11px] text-[#7a6457]">Private Owner Diary</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#C7AE98] bg-[#FFFDF9] px-3 py-2 text-xs font-medium text-[#765747] transition-colors hover:bg-[#F2E9DC]"
        >
          <LogOut className="h-3.5 w-3.5" />
          Lock Diary
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-[#D8C8B8] bg-[#FFFDF9]/95 shadow-sm lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Header + Drawer */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#D8C8B8] bg-[#FFFDF9]/95 px-4 py-3 backdrop-blur-sm lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-[#D8C8B8] bg-[#F2E9DC]/60 p-2 text-[#5a4033]"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-serif text-xl font-semibold text-[#5a4033]">
            {title} ♡
          </span>
          <div className="w-9" />
        </header>

        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-[#38271e]/45 backdrop-blur-[1px]"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative z-50 h-full w-72 max-w-[85vw] border-r border-[#D8C8B8] bg-[#FFFDF9] shadow-2xl">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="absolute right-3 top-3 rounded-lg p-1.5 text-[#765747] hover:bg-[#F2E9DC]"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
              {sidebarContent}
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <div className="notebook-fade-in">{children}</div>
        </main>

        <footer className="border-t border-[#D8C8B8]/60 px-6 py-4 text-center text-xs text-[#8d6d5c]">
          <span className="font-serif italic">{title} ♡</span> · Private single-owner journal · Stored locally &amp; securely
        </footer>
      </div>
    </div>
  );
}
