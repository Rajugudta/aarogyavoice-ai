import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AppView } from '../types/triage';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  onStartTriage: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'landing', label: 'Overview' },
  { id: 'voice', label: 'Voice Triage' },
  { id: 'doctor', label: 'Doctor Console' },
  { id: 'reports', label: 'Reports' },
  { id: 'settings', label: 'Settings' },
];

export function Navbar({ currentView, onNavigate, onStartTriage }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isTriageFlowActive =
    currentView === 'register' ||
    currentView === 'voice' ||
    currentView === 'result' ||
    currentView === 'ticket';

  return (
    <header className="sticky top-0 z-40 border-b border-black/[0.06] dark:border-white/[0.08] glass-panel no-print">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element clean wordmark */}
        <button
          type="button"
          onClick={() => {
            onNavigate('landing');
            setMobileMenuOpen(false);
          }}
          className="font-display text-lg font-bold tracking-tight text-[#111111] dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111] dark:focus-visible:outline-[#BAFF39] rounded-md cursor-pointer"
        >
          AarogyaVoice AI
        </button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              item.id === 'voice'
                ? isTriageFlowActive
                : currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111] dark:focus-visible:outline-[#BAFF39] rounded-sm ${
                  active
                    ? 'text-[#111111] dark:text-white font-semibold'
                    : 'text-[#6E6E6E] dark:text-neutral-400 hover:text-[#111111] dark:hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-[#BAFF39]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA + mobile toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onStartTriage();
              setMobileMenuOpen(false);
            }}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-[#0D1107] bg-[#BAFF39] hover:bg-[#aee832] active:scale-[0.98] rounded-full transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer shadow-[0_6px_20px_-6px_rgba(186,255,57,0.8)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] dark:focus-visible:outline-[#BAFF39]"
          >
            Start Triage
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-black/[0.08] dark:border-white/[0.12] text-[#111111] dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile slide-down drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#111311] px-4 py-4 space-y-1"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              item.id === 'voice' ? isTriageFlowActive : currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-4 py-3 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F4F7F2] dark:bg-white/[0.08] text-[#111111] dark:text-white font-semibold'
                    : 'text-[#6E6E6E] dark:text-neutral-400 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                onStartTriage();
                setMobileMenuOpen(false);
              }}
              className="w-full py-3 px-5 rounded-full bg-[#BAFF39] text-[#0D1107] text-sm font-semibold text-center cursor-pointer"
            >
              Start Voice Triage
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
