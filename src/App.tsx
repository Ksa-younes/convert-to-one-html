import React, { useState, useEffect } from 'react';
import { TopBar } from './components/layout/TopBar';
import { CreditsPage } from './components/pages/CreditsPage';
import { SettingsPage } from './components/pages/SettingsPage';
import { ClientProfilesPage } from './components/pages/ClientProfilesPage';
import { PdfGeneratorPage } from './components/pages/PdfGeneratorPage';
import { LensCalculatorPage } from './components/pages/LensCalculatorPage';
import { ActivePage } from './types/navigation';
import { storage } from './services/storage';
import { PWAStatusBanner } from './components/common/PWAStatusBanner';
import { SecurityLockWall } from './components/common/SecurityLockWall';

export default function App() {
  const [activePage, setActivePage] = useState<ActivePage>(() => {
    return storage.get<ActivePage>('active_page', 'home');
  });

  // Global Enter key navigation handler (never submit on enter, move to next field)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        const target = e.target as HTMLElement;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT')) {
          if (target.getAttribute('type') === 'submit') return;
          e.preventDefault();
          const focusable = Array.from(
            document.querySelectorAll('input:not([type="hidden"]), select, textarea, button:not([type="submit"])')
          ) as HTMLElement[];
          const index = focusable.indexOf(target);
          if (index > -1 && index + 1 < focusable.length) {
            focusable[index + 1].focus();
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleNavigate = (page: ActivePage) => {
    setActivePage(page);
    storage.set('active_page', page);
  };

  return (
    <>
      {/* 24-Hour Inactivity Lock Wall: non-user friendly stark password wall, password 1981 */}
      <SecurityLockWall />

      {/* Phone View: Completely blank page with no message or content (hidden on print) */}
      <div className="block md:hidden min-h-screen bg-white print:hidden" aria-hidden="true" />

      {/* PC View: Background #FDFBF7 with 90 degree sharp angles */}
      <div className="hidden md:flex print:block flex-col min-h-screen bg-[#FDFBF7] text-[#1a1a1a] rounded-none">
        <div className="print:hidden">
          <PWAStatusBanner />
          <TopBar activePage={activePage} onNavigate={handleNavigate} />
        </div>

        <main className="flex-1 flex flex-col rounded-none print:block print:p-0">
          {activePage === 'credits' && <CreditsPage />}
          {activePage === 'clients' && <ClientProfilesPage />}
          {activePage === 'factures' && <PdfGeneratorPage />}
          {activePage === 'calculator' && <LensCalculatorPage />}
          {activePage === 'settings' && <SettingsPage />}
          {activePage === 'home' && <div className="flex-1 rounded-none" />}
        </main>
      </div>
    </>
  );
}

