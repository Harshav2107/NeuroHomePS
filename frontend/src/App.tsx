
import React, { useCallback, useEffect, useState } from 'react';
import {
  Home,
  Info,
  Layers,
  LayoutGrid,
  Moon,
  Settings,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';

import { AboutPage } from './pages/AboutPage';
import { HomePage } from './pages/HomePage';
import { ModelsPage } from './pages/ModelsPage';
import { SettingsPage } from './pages/SettingsPage';
import { WelcomePage } from './pages/WelcomePage';

import { api } from './services/api';

import type {
  AgentRunResult,
  ApplianceState,
  DatasetSample,
  ModelInfo,
  RuntimeSettings,
} from './types';

type Page = 'home' | 'models' | 'about' | 'settings';
type Theme = 'dark' | 'light';

const PAGE_HEADERS: Record<Page, { title: string; subtitle: string }> = {
  home: {
    title: 'Choose Smart Home Appliance',
    subtitle: 'Select an appliance to control using your EEG signals.',
  },
  models: {
    title: 'EEG Models & Training',
    subtitle: 'Inspect architectures, train deep learning decoders, and compare performance.',
  },
  about: {
    title: 'About NeuroHome',
    subtitle: 'Agentic, risk-aware EEG smart home control with dynamic stopping & safety gating.',
  },
  settings: {
    title: 'System Settings',
    subtitle: 'Configure confidence thresholds, dynamic stopping trials, risk policies, and backend.',
  },
};

export function App() {
  const [showWelcome, setShowWelcome] = useState(true);
  const [page, setPage] = useState<Page>('home');

  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('neurohome_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  const [backendConnected, setBackendConnected] = useState(false);
  const [runtime, setRuntime] = useState<Record<string, unknown> | null>(null);

  const [selectedAppliance, setSelectedAppliance] = useState('AirConditioner');
  const [selectedModel, setSelectedModel] = useState('eegnet');

  const [appliances, setAppliances] = useState<ApplianceState[]>([]);

  const [samples, setSamples] = useState<Record<string, DatasetSample[]>>(() => {
    try {
      const cached = localStorage.getItem('neurohome_cached_samples');
      return cached
        ? (JSON.parse(cached) as Record<string, DatasetSample[]>)
        : {};
    } catch {
      return {};
    }
  });

  const [loadingSamples, setLoadingSamples] = useState(false);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [datasetSummary, setDatasetSummary] = useState<Record<string, unknown> | null>(null);
  const [experiments, setExperiments] = useState<Record<string, unknown>[]>([]);
  const [settings, setSettings] = useState<RuntimeSettings | null>(null);

  const [agentResult, setAgentResult] = useState<AgentRunResult | null>(null);
  const [loadingPrediction, setLoadingPrediction] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [trainingProgress, setTrainingProgress] = useState<{
    active: boolean;
    progress: number;
    message: string;
  } | null>(null);

  const [scanningDataset, setScanningDataset] = useState(false);
  const [runningExperiment, setRunningExperiment] = useState(false);
  const [experimentMessage, setExperimentMessage] = useState<string | null>(null);

  // Apply selected theme
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('neurohome_theme', theme);
  }, [theme]);

  // Load backend and application data
  const loadAll = useCallback(async () => {
    // 1. Check backend health independently
    try {
      const h = await api.health();

      setBackendConnected(h.status === 'ok');
      setRuntime(h.runtime);
    } catch (error) {
      console.error('Backend health check failed:', error);
      setBackendConnected(false);
      return;
    }

    // 2. Load each application resource independently

    // Load model inventory first.
    // Failure in another endpoint cannot block model loading.
    try {
      const modRes = await api.models();
      setModels(modRes.models ?? []);
    } catch (error) {
      console.error('Failed to load model inventory:', error);
    }

    try {
      const appRes = await api.appliances();
      setAppliances(appRes.appliances);
    } catch (error) {
      console.error('Failed to load appliances:', error);
    }

    try {
      const setRes = await api.getSettings();
      setSettings(setRes);
      setSelectedModel(setRes.selected_model || 'eegnet');
    } catch (error) {
      console.error('Failed to load settings:', error);
    }

    try {
      const dsRes = await api.datasetSummary();
      setDatasetSummary(dsRes);
    } catch (error) {
      console.error('Failed to load dataset summary:', error);
    }

    try {
      const expRes = await api.experiments();
      setExperiments(expRes.experiments);
    } catch (error) {
      console.error('Failed to load experiments:', error);
    }

    // 3. Load dataset samples independently
    setLoadingSamples(true);

    try {
      const sampRes = await api.datasetSamples();

      setSamples(sampRes.samples);

      try {
        localStorage.setItem(
          'neurohome_cached_samples',
          JSON.stringify(sampRes.samples),
        );
      } catch {
        console.warn('Could not cache dataset samples.');
      }
    } catch (error) {
      console.error('Failed to load dataset samples:', error);
    } finally {
      setLoadingSamples(false);
    }
  }, []);

  // Initial loading and periodic backend health checks
  useEffect(() => {
    loadAll();

    const timer = setInterval(async () => {
      try {
        const h = await api.health();
        setBackendConnected(h.status === 'ok');
        setRuntime(h.runtime);
      } catch (error) {
        console.error('Backend health check failed:', error);
        setBackendConnected(false);
      }
    }, 10000);

    return () => clearInterval(timer);
  }, [loadAll]);

  // Poll background jobs
  const pollJob = async (
    jobId: string,
    onProgress: (p: number, msg: string) => void,
    onDone: () => Promise<void>,
    onFail: (err: string) => void,
  ) => {
    const interval = setInterval(async () => {
      try {
        const j = await api.jobStatus(jobId);

        onProgress(j.progress, j.message);

        if (j.status === 'completed') {
          clearInterval(interval);
          await onDone();
        } else if (j.status === 'failed') {
          clearInterval(interval);
          onFail(j.error || j.message);
        }
      } catch (err) {
        clearInterval(interval);
        onFail(err instanceof Error ? err.message : 'Job polling error');
      }
    }, 1000);
  };

  // Run EEG prediction and agent decision
  const handleRunPrediction = async (opts: {
    file?: File | null;
    samplePath?: string | null;
    userConfirmed?: boolean;
  }) => {
    setLoadingPrediction(true);
    setErrorMsg(null);
    setProgressPct(25);

    try {
      setProgressPct(55);

      const res = await api.runAgent({
        appliance: selectedAppliance,
        model_name: selectedModel,
        file: opts.file,
        sample_file_path: opts.samplePath,
        user_confirmed: opts.userConfirmed,
      });

      setProgressPct(100);
      setAgentResult(res);

      if (res.appliances) {
        setAppliances(res.appliances);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Prediction failed');
      setProgressPct(0);
    } finally {
      setLoadingPrediction(false);
    }
  };

  // Train selected model
  const handleTrain = async (opts: {
    appliance: string;
    modelName?: string;
    epochs: number;
    debugMode: boolean;
  }) => {
    setTrainingProgress({
      active: true,
      progress: 0.05,
      message: 'Starting training...',
    });

    try {
      const { job_id } = await api.trainModel({
        appliance: opts.appliance,
        model_name: opts.modelName,
        epochs: opts.epochs,
        debug_mode: opts.debugMode,
      });

      pollJob(
        job_id,
        (p, msg) =>
          setTrainingProgress({
            active: true,
            progress: p,
            message: msg,
          }),
        async () => {
          setTrainingProgress({
            active: false,
            progress: 1,
            message: 'Training complete!',
          });

          await loadAll();
        },
        (err) =>
          setTrainingProgress({
            active: false,
            progress: 0,
            message: `Failed: ${err}`,
          }),
      );
    } catch (err) {
      setTrainingProgress({
        active: false,
        progress: 0,
        message: err instanceof Error ? err.message : 'Training failed',
      });
    }
  };

  // Scan EEG dataset
  const handleScanDataset = async () => {
    setScanningDataset(true);

    try {
      const rep = await api.scanDataset(true);
      setDatasetSummary(rep);
    } catch (err) {
      console.error('Dataset scan failed:', err);
      setErrorMsg(err instanceof Error ? err.message : 'Dataset scan failed');
    } finally {
      setScanningDataset(false);
    }
  };

  // Run experiments A-D
  const handleRunExperiments = async () => {
    setRunningExperiment(true);
    setExperimentMessage('Starting Experiments A-D...');

    try {
      const { job_id } = await api.runExperiments({
        appliance: selectedAppliance,
        epochs: 8,
        debug_mode: true,
      });

      pollJob(
        job_id,
        (p, msg) =>
          setExperimentMessage(`${Math.round(p * 100)}% — ${msg}`),
        async () => {
          setRunningExperiment(false);
          setExperimentMessage('Experiments A-D completed.');
          await loadAll();
        },
        (err) => {
          setRunningExperiment(false);
          setExperimentMessage(`Failed: ${err}`);
        },
      );
    } catch (err) {
      setRunningExperiment(false);
      setExperimentMessage(
        err instanceof Error ? err.message : 'Experiment failed',
      );
    }
  };

  // Save settings
  const handleSaveSettings = async (patch: Partial<RuntimeSettings>) => {
    const updated = await api.updateSettings(patch);

    setSettings(updated);
    setSelectedModel(updated.selected_model);
  };

  // Reset appliances
  const handleResetAppliances = async () => {
    const resetCmds: Record<string, string> = {
      AirConditioner: 'AC_OFF',
      BluetoothSpeaker: 'SPEAKER_OFF',
      Doorlock: 'LOCK',
      ElectricLight: 'LIGHT_OFF',
      TV: 'TV_OFF',
    };

    await Promise.all(
      Object.entries(resetCmds).map(([appliance, command_code]) =>
        api.manualCommand({
          appliance,
          command_code,
          confidence: 0.99,
          stability_score: 1.0,
          user_confirmed: true,
        }),
      ),
    );

    const appRes = await api.appliances();

    setAppliances(appRes.appliances);
    setAgentResult(null);
    setProgressPct(0);
    setErrorMsg(null);
  };

  // Navigation items
  const navItems: Array<{
    id: Page;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'home', label: 'Home', icon: <Home size={18} /> },
    { id: 'models', label: 'Models', icon: <Layers size={18} /> },
    { id: 'about', label: 'About', icon: <Info size={18} /> },
    { id: 'settings', label: 'Settings', icon: <Settings size={18} /> },
  ];

  const headerCopy = PAGE_HEADERS[page];

  // Welcome screen
  if (showWelcome) {
    return (
      <WelcomePage
        onEnterDashboard={() => setShowWelcome(false)}
        backendConnected={backendConnected}
        theme={theme}
        onToggleTheme={() =>
          setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
        }
      />
    );
  }

  // Main dashboard
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div
          className="sidebar-brand"
          role="button"
          tabIndex={0}
          title="Return to Welcome Screen"
          style={{ cursor: 'pointer' }}
          onClick={() => setShowWelcome(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              setShowWelcome(true);
            }
          }}
        >
          <div className="brand-icon" aria-hidden="true">
            <Home size={20} color="#ffffff" strokeWidth={2.2} />
          </div>

          <div>
            <div className="brand-title">NeuroHome</div>
            <div className="brand-subtitle">
              EEG-Based Smart Home Control
            </div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const active = page === item.id;

            return (
              <button
                key={item.id}
                type="button"
                className={`nav-btn ${active ? 'active' : ''}`}
                onClick={() => setPage(item.id)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <img
            src="/sidebar-brain.png"
            alt="NeuroHome Neural Brain Graphic"
            style={{
              width: 138,
              height: 'auto',
              display: 'block',
              filter: 'drop-shadow(0 0 18px rgba(99, 102, 241, 0.45))',
              pointerEvents: 'none',
            }}
          />

          <div className="sidebar-tagline">
            Think &bull; Control &bull; Live Smart
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title-group">
            <div className="topbar-icon-badge" aria-hidden="true">
              <LayoutGrid size={19} />
            </div>

            <div>
              <h1 className="topbar-heading">{headerCopy.title}</h1>
              <p className="topbar-subtitle">{headerCopy.subtitle}</p>
            </div>
          </div>

          <div className="topbar-actions">
            <span
              className={`pill ${
                backendConnected ? 'pill-green' : 'pill-red'
              }`}
              style={{ padding: '6px 13px', fontSize: 12 }}
            >
              {backendConnected ? <Wifi size={14} /> : <WifiOff size={14} />}
              {backendConnected
                ? 'Backend Connected'
                : 'Backend Disconnected'}
            </span>

            <button
              type="button"
              className="theme-toggle-btn"
              onClick={() =>
                setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
              }
              title={
                theme === 'dark'
                  ? 'Switch to Light Mode'
                  : 'Switch to Dark Mode'
              }
              aria-label={
                theme === 'dark'
                  ? 'Switch to Light Mode'
                  : 'Switch to Dark Mode'
              }
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        <main className="content-wrap">
          {page === 'home' && (
            <HomePage
              selectedAppliance={selectedAppliance}
              onSelectAppliance={(app) => {
                setSelectedAppliance(app);
                setAgentResult(null);
                setErrorMsg(null);
                setProgressPct(0);
              }}
              selectedModel={selectedModel}
              appliances={appliances}
              samples={samples}
              loadingSamples={loadingSamples}
              models={models}
              datasetSummary={datasetSummary}
              experiments={experiments}
              agentResult={agentResult}
              loadingPrediction={loadingPrediction}
              progressPct={progressPct}
              errorMsg={errorMsg}
              onRunPrediction={handleRunPrediction}
              onResetAppliances={handleResetAppliances}
              onScanDataset={handleScanDataset}
              onRunExperiments={handleRunExperiments}
              scanningDataset={scanningDataset}
              runningExperiment={runningExperiment}
              experimentMessage={experimentMessage}
            />
          )}

          {page === 'models' && (
            <ModelsPage
              models={models}
              runtime={runtime}
              selectedAppliance={selectedAppliance}
              onSelectAppliance={setSelectedAppliance}
              selectedModel={selectedModel}
              onSelectModel={setSelectedModel}
              onTrain={handleTrain}
              trainingProgress={trainingProgress}
              datasetSummary={datasetSummary}
              onScanDataset={handleScanDataset}
              scanningDataset={scanningDataset}
            />
          )}

          {page === 'about' && <AboutPage />}

          {page === 'settings' && (
            <SettingsPage
              settings={settings}
              models={models}
              onSaveSettings={handleSaveSettings}
              backendConnected={backendConnected}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
