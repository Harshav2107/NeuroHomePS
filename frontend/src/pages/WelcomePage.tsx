import React from 'react';
import { ArrowRight, Home, Moon, Sun, Wifi, WifiOff } from 'lucide-react';

interface WelcomePageProps {
  onEnterDashboard: () => void;
  backendConnected: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const WelcomePage: React.FC<WelcomePageProps> = ({
  onEnterDashboard,
  backendConnected,
  theme,
  onToggleTheme,
}) => {
  return (
    <div className="welcome-viewport">
      <div
        className="welcome-frame"
        style={{
          backgroundImage: `linear-gradient(90deg, rgba(6, 13, 28, 0.72) 0%, rgba(6, 13, 28, 0.25) 45%, rgba(6, 13, 28, 0.04) 100%), url('/welcome-hero.jpg')`,
          backgroundSize: 'cover',
          backgroundPosition: 'right center',
          backgroundRepeat: 'no-repeat',
        }}
      >
        {/* Minimal Top Header */}
        <header className="welcome-header">
          <div className="welcome-brand">
            <div className="welcome-brand-icon" aria-hidden="true">
              <Home size={18} color="#ffffff" strokeWidth={2.2} />
            </div>
            <span className="welcome-brand-name">NeuroHome</span>
          </div>

          <div className="welcome-header-actions">
            <span
              className={`pill ${backendConnected ? 'pill-green' : 'pill-red'}`}
              style={{ padding: '5px 12px', fontSize: 11.5 }}
            >
              {backendConnected ? <Wifi size={13} /> : <WifiOff size={13} />}
              {backendConnected ? 'Backend Connected' : 'Backend Offline'}
            </span>
            <button
              type="button"
              className="theme-toggle-btn"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </header>

        {/* Hero Left CTA */}
        <div className="welcome-hero-grid">
          <div className="welcome-cta-col">
            <div className="welcome-eyebrow">
              <span className="welcome-eyebrow-dot" />
              EEG-Based Smart Home Control
            </div>

            <h1 className="welcome-title">NeuroHome</h1>

            <button
              type="button"
              className="welcome-enter-btn"
              onClick={onEnterDashboard}
            >
              <span>Enter Dashboard</span>
              <ArrowRight size={19} className="welcome-enter-arrow" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
