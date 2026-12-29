import React from 'react';
import { Settings } from 'lucide-react';
import { ActivePage } from '../../types/navigation';
import { PWAInstallButton } from '../common/PWAStatusBanner';

interface TopBarProps {
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
}

export const TopBar: React.FC<TopBarProps> = ({ activePage, onNavigate }) => {
  return (
    <header className="w-full bg-[#4A0E17] text-white rounded-none border-none shadow-none select-none">
      <div className="w-full px-6 h-14 flex items-center justify-between">
        {/* Top Left: Business Name with Playfair Display font */}
        <div className="flex items-center h-full">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
            className="text-lg md:text-xl font-medium tracking-wide text-white hover:text-[#FDFBF7] transition-colors rounded-none focus:outline-none cursor-pointer"
          >
            Roya Nova Système
          </button>
        </div>

        {/* Middle: Navigation Buttons with professional left and right borders */}
        <nav className="flex items-center h-full">
          <button
            type="button"
            onClick={() => onNavigate('credits')}
            style={{ fontFamily: '"Noto Serif", Georgia, serif' }}
            className={`h-14 px-4 flex items-center justify-center text-sm font-medium tracking-normal border-l border-white/25 transition-colors rounded-none focus:outline-none cursor-pointer ${
              activePage === 'credits'
                ? 'bg-white/15 text-white'
                : 'text-white/85 hover:text-white hover:bg-white/10'
            }`}
          >
            Credits
          </button>

          <button
            type="button"
            onClick={() => onNavigate('clients')}
            style={{ fontFamily: '"Noto Serif", Georgia, serif' }}
            className={`h-14 px-4 flex items-center justify-center text-sm font-medium tracking-normal border-l border-white/25 transition-colors rounded-none focus:outline-none cursor-pointer ${
              activePage === 'clients'
                ? 'bg-white/15 text-white'
                : 'text-white/85 hover:text-white hover:bg-white/10'
            }`}
          >
            Fiches Clients
          </button>

          <button
            type="button"
            onClick={() => onNavigate('factures')}
            style={{ fontFamily: '"Noto Serif", Georgia, serif' }}
            className={`h-14 px-4 flex items-center justify-center text-sm font-medium tracking-normal border-l border-white/25 transition-colors rounded-none focus:outline-none cursor-pointer ${
              activePage === 'factures'
                ? 'bg-white/15 text-white'
                : 'text-white/85 hover:text-white hover:bg-white/10'
            }`}
          >
            Générateur Factures
          </button>

          <button
            type="button"
            onClick={() => onNavigate('calculator')}
            style={{ fontFamily: '"Noto Serif", Georgia, serif' }}
            className={`h-14 px-4 flex items-center justify-center text-sm font-medium tracking-normal border-l border-r border-white/25 transition-colors rounded-none focus:outline-none cursor-pointer ${
              activePage === 'calculator'
                ? 'bg-white/15 text-white'
                : 'text-white/85 hover:text-white hover:bg-white/10'
            }`}
          >
            Convertisseur de Lentilles
          </button>
        </nav>

        {/* Top Right: Actions & Settings */}
        <div className="flex items-center gap-2 h-full">
          <PWAInstallButton />
          <button
            type="button"
            title="Settings"
            aria-label="Settings"
            onClick={() => onNavigate('settings')}
            className={`p-2 transition-colors rounded-none focus:outline-none cursor-pointer ${
              activePage === 'settings'
                ? 'bg-white/20 text-white'
                : 'text-white/80 hover:text-white hover:bg-white/10'
            }`}
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
};
