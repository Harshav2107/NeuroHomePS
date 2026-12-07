import React, { useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  CloudUpload,
  Database,
  HardDrive,
  Home,
  Info,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import { APPLIANCE_META, APPLIANCE_ORDER, ApplianceArt } from '../components/ApplianceArt';
import { TechnicalDetails } from '../components/TechnicalDetails';
import type { AgentRunResult, ApplianceState, DatasetSample, ModelInfo } from '../types';

interface HomePageProps {
  selectedAppliance: string;
  onSelectAppliance: (app: string) => void;
  selectedModel: string;
  appliances: ApplianceState[];
  samples: Record<string, DatasetSample[]>;
  loadingSamples?: boolean;
  models: ModelInfo[];
  datasetSummary: Record<string, unknown> | null;
  experiments: Record<string, unknown>[];
  agentResult: AgentRunResult | null;
  loadingPrediction: boolean;
  progressPct: number;
  errorMsg: string | null;
  onRunPrediction: (opts: { file?: File | null; samplePath?: string | null; userConfirmed?: boolean }) => Promise<void>;
  onResetAppliances: () => Promise<void>;
  onScanDataset: () => Promise<void>;
  onRunExperiments: () => Promise<void>;
  scanningDataset: boolean;
  runningExperiment: boolean;
  experimentMessage: string | null;
}

export const HomePage: React.FC<HomePageProps> = ({
  selectedAppliance,
  onSelectAppliance,
  selectedModel,
  appliances,
  samples,
  loadingSamples = false,
  models,
  datasetSummary,
  experiments,
  agentResult,
  loadingPrediction,
  progressPct,
  errorMsg,
  onRunPrediction,
  onResetAppliances,
  onScanDataset,
  onRunExperiments,
  scanningDataset,
  runningExperiment,
  experimentMessage,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [selectedSample, setSelectedSample] = useState<DatasetSample | null>(null);
  const [showSamplePicker, setShowSamplePicker] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  const appSamples = samples[selectedAppliance] ?? [];
  const activeFileName = uploadedFile
    ? uploadedFile.name
    : selectedSample
      ? `${selectedSample.subject_id} / ${selectedSample.filename}`
      : null;
  const activeFileSize = uploadedFile
    ? `${(uploadedFile.size / 1024).toFixed(1)} KB`
    : selectedSample
      ? `${selectedSample.size_kb} KB`
      : null;

  const handleFileSelect = (file: File | undefined | null) => {
    setLocalError(null);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.mat')) {
      setLocalError('Please select a valid MATLAB (.mat) EEG file.');
      return;
    }
    setUploadedFile(file);
    setSelectedSample(null);
  };

  const handleUseSample = (sample?: DatasetSample) => {
    setLocalError(null);
    const chosen = sample ?? appSamples[0] ?? null;
    if (!chosen) {
      setLocalError(`No sample EEG files found for ${selectedAppliance}.`);
      return;
    }
    setSelectedSample(chosen);
    setUploadedFile(null);
    setShowSamplePicker(false);
  };

  const handleStart = async (userConfirmed = false) => {
    setLocalError(null);
    if (!uploadedFile && !selectedSample) {
      setLocalError('Please upload a .mat EEG file or choose Sample Dataset first.');
      return;
    }
    await onRunPrediction({
      file: uploadedFile,
      samplePath: selectedSample?.path ?? null,
      userConfirmed,
    });
  };

  const pred = agentResult?.prediction ?? null;
  const decision = agentResult?.agent_decision ?? null;
  const risk = agentResult?.risk_assessment ?? null;
  const wasExecuted = Boolean(agentResult?.execution_result?.executed);

  const selectedMeta = APPLIANCE_META[selectedAppliance] ?? APPLIANCE_META.AirConditioner;
  const predApplianceKey = pred?.appliance ?? selectedAppliance;
  const predMeta = APPLIANCE_META[predApplianceKey] ?? selectedMeta;

  const orderedAppliances: ApplianceState[] = APPLIANCE_ORDER.map((key) => {
    const found = appliances.find((a) => a.appliance === key);
    if (found) return found;
    const meta = APPLIANCE_META[key];
    return {
      appliance: key,
      display_name: meta.displayName,
      current_state: key === 'Doorlock' ? 'LOCKED' : 'OFF',
      last_command: 'NONE',
      risk_level: meta.risk.replace(' RISK', ''),
      status_indicator: 'inactive',
      updated_at: '',
      available_commands: [],
      possible_states: [],
      details: {},
    };
  });

  const decisionVisual = getDecisionVisual(decision, wasExecuted);
  const riskLevelRaw = risk?.risk_level ? `${risk.risk_level} RISK` : selectedMeta.risk;
  const riskLabelShort = riskLevelRaw.includes('HIGH') ? 'High' : riskLevelRaw.includes('MEDIUM') ? 'Medium' : 'Low';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* 1. Five Colourful Appliance Selection Cards (Direct Row) */}
      <section className="appliance-grid" aria-label="Choose Smart Home Appliance">
        {APPLIANCE_ORDER.map((appKey) => {
          const meta = APPLIANCE_META[appKey];
          const isSelected = selectedAppliance === appKey;
          return (
            <button
              key={appKey}
              type="button"
              onClick={() => {
                onSelectAppliance(appKey);
                setSelectedSample(null);
                setUploadedFile(null);
                setShowSamplePicker(false);
                setLocalError(null);
              }}
              className={`appliance-card ${isSelected ? 'selected' : ''}`}
              style={
                {
                  '--app-color': meta.color,
                  '--app-rgb': meta.rgb,
                } as React.CSSProperties
              }
            >
              {isSelected && (
                <span className="selected-check-badge" aria-label="Selected">
                  <Check size={13} strokeWidth={3} />
                </span>
              )}
              <div className="appliance-icon-spot">
                <ApplianceArt appliance={appKey} active={isSelected} size={46} alwaysColored />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 15, letterSpacing: '-0.2px' }}>{meta.displayName}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>{meta.subtitle}</div>
              </div>
            </button>
          );
        })}
      </section>

      {/* 2. Upload EEG Recording + Prediction & Agent Safety Decision */}
      <section className="two-col">
        {/* Left: Upload EEG Recording */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="section-header" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <CloudUpload size={19} color="#38bdf8" />
              <h2 className="card-title">Upload EEG Recording</h2>
              <span title={`Selected target appliance: ${selectedMeta.displayName}`} style={{ display: 'inline-flex', color: 'var(--text-secondary)' }}>
                <Info size={14} />
              </span>
            </div>
            <span className="pill pill-green" title="Offline dataset replay & MATLAB .mat file decoding">
              <span className="legend-dot" style={{ background: '#22c55e', width: 7, height: 7 }} />
              Offline EEG Replay
            </span>
          </div>

          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFileSelect(e.dataTransfer.files?.[0]);
            }}
          >
            <CloudUpload size={34} color="#38bdf8" style={{ marginBottom: 8, opacity: 0.92 }} />
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 3 }}>
              Drag &amp; drop a MATLAB <code>.mat</code> EEG file here
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 14 }}>
              or upload from your computer for <strong>{selectedMeta.displayName}</strong>
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <input
                ref={fileInputRef}
                type="file"
                accept=".mat"
                style={{ display: 'none' }}
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
              />
              <button type="button" className="btn btn-primary" onClick={() => fileInputRef.current?.click()}>
                <Upload size={15} />
                Upload File
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={loadingSamples && appSamples.length === 0}
                onClick={() => {
                  if (!selectedSample) handleUseSample();
                  setShowSamplePicker((s) => !s);
                }}
              >
                <Database size={15} />
                {loadingSamples && appSamples.length === 0 ? 'Loading Samples...' : 'Sample Dataset'}
              </button>
            </div>
          </div>

          {showSamplePicker && appSamples.length > 0 && (
            <div className="subpanel" style={{ borderColor: `rgba(${selectedMeta.rgb}, 0.45)` }}>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 6, fontWeight: 600 }}>
                Choose a verified {selectedMeta.displayName} dataset sample:
              </div>
              <select
                className="select-field"
                value={selectedSample?.path ?? ''}
                onChange={(e) => {
                  const found = appSamples.find((s) => s.path === e.target.value);
                  if (found) handleUseSample(found);
                }}
              >
                <option value="">-- Choose sample .mat file --</option>
                {appSamples.map((s) => (
                  <option key={s.path} value={s.path}>
                    {s.subject_id} / {s.filename} ({s.size_kb} KB){s.true_command ? ` — Target: ${s.true_command}` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Selected File Bar */}
          <div
            className="subpanel"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              padding: '10px 14px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              {activeFileName ? (
                <CheckCircle2 size={16} color="#22c55e" style={{ flexShrink: 0 }} />
              ) : (
                <span className="legend-dot" style={{ background: '#64748b', flexShrink: 0 }} />
              )}
              <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>Selected:</span>
              <span
                style={{
                  fontWeight: 600,
                  fontSize: 12.5,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {activeFileName ?? 'No .mat file selected'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, fontSize: 12.5, color: 'var(--text-secondary)' }}>
              <HardDrive size={14} color="#60a5fa" />
              <strong style={{ color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{activeFileSize ?? '--'}</strong>
            </div>
          </div>

          {(loadingPrediction || progressPct > 0) && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 5 }}>
                <span>{loadingPrediction ? 'Decoding EEG signal, dynamic stopping & safety gating...' : 'Prediction Complete'}</span>
                <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{Math.round(progressPct)}%</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
            </div>
          )}

          {(localError || errorMsg) && (
            <div className="pill pill-red" style={{ borderRadius: 11, padding: '9px 12px', justifyContent: 'flex-start', whiteSpace: 'normal' }}>
              <AlertTriangle size={15} style={{ flexShrink: 0 }} />
              <span>{localError ?? errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary"
            style={{ width: '100%', padding: '12px 16px', fontSize: 14, marginTop: 'auto' }}
            disabled={loadingPrediction}
            onClick={() => handleStart(false)}
          >
            <Play size={15} />
            {loadingPrediction ? 'Analyzing EEG Signal...' : 'Start Prediction'}
          </button>
        </div>

        {/* Right: Prediction & Agent Safety Decision */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="section-header" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <Activity size={19} color="#38bdf8" />
              <h2 className="card-title">Prediction &amp; Agent Safety Decision</h2>
            </div>
            <RiskBadge risk={riskLevelRaw} />
          </div>

          {/* 3-Column Showcase matching reference design */}
          <div className="prediction-showcase">
            {/* Left Stage: Glowing Appliance Icon + Pill */}
            <div
              className="prediction-icon-stage"
              style={{
                background: `radial-gradient(circle at 50% 42%, rgba(${predMeta.rgb}, 0.28), transparent 72%)`,
              }}
            >
              <div style={{ filter: `drop-shadow(0 0 16px rgba(${predMeta.rgb}, 0.55))` }}>
                <ApplianceArt appliance={predApplianceKey} active={Boolean(pred && wasExecuted)} size={54} alwaysColored />
              </div>
              <span
                className="pill"
                style={{
                  background: `rgba(${predMeta.rgb}, 0.16)`,
                  color: predMeta.color,
                  border: `1px solid rgba(${predMeta.rgb}, 0.42)`,
                  fontSize: 11,
                }}
              >
                {predMeta.displayName}
              </span>
            </div>

            {/* Center: Prominent Command + Confidence + 4 Metrics */}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 500 }}>Predicted Command</div>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 800,
                  letterSpacing: '-0.6px',
                  color: pred ? predMeta.color : 'var(--text-primary)',
                  lineHeight: 1.15,
                  marginTop: 2,
                }}
              >
                {pred ? pred.predicted_command : 'Awaiting Signal'}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                <span className={`pill ${getConfidencePillClass(pred?.confidence_category)}`}>
                  <CheckCircle2 size={12} />
                  {pred ? `Confidence: ${(pred.confidence * 100).toFixed(1)}%` : 'Confidence: --'}
                </span>
                {pred?.prediction_status && (
                  <span className="pill pill-grey" style={{ fontSize: 11 }}>
                    Status: {pred.prediction_status}
                  </span>
                )}
              </div>

              <div className="prediction-stats-row">
                <div className="stat-mini">
                  <div className="stat-mini-label">Trials Used</div>
                  <div className="stat-mini-value">{pred ? `${pred.trials_used} / ${pred.max_trials_available}` : '--'}</div>
                </div>
                <div className="stat-mini">
                  <div className="stat-mini-label">Latency</div>
                  <div className="stat-mini-value">{pred ? `${pred.latency_ms} ms` : '--'}</div>
                </div>
                <div className="stat-mini">
                  <div className="stat-mini-label">Entropy</div>
                  <div className="stat-mini-value">{pred ? pred.entropy : '--'}</div>
                </div>
                <div className="stat-mini">
                  <div className="stat-mini-label">Conformal Set</div>
                  <div className="stat-mini-value">{pred ? pred.conformal_set.join(', ') : '--'}</div>
                </div>
              </div>
            </div>

            {/* Right: Dedicated Glowing Agent Decision Box */}
            <div className={`agent-decision-box ${decisionVisual.boxClass}`}>
              {decisionVisual.icon}
              <div style={{ fontSize: 15.5, fontWeight: 800, letterSpacing: '0.02em', color: decisionVisual.color, marginTop: 2 }}>
                {decisionVisual.title}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                {decisionVisual.caption}
              </div>
            </div>
          </div>

          {/* Bottom Summary + Explanation / Confirmation Action */}
          <div className="subpanel" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 12.5 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <CheckCircle2 size={15} color={decisionVisual.color} />
                <span>
                  Agent Decision: <strong style={{ color: decisionVisual.color }}>{decision ?? 'IDLE'}</strong>
                </span>
                <span style={{ color: 'var(--text-muted)' }}>&bull;</span>
                <span>
                  Risk Level: <strong style={{ color: riskLabelShort === 'High' ? 'var(--red-text)' : riskLabelShort === 'Medium' ? 'var(--orange-text)' : 'var(--green-text)' }}>{riskLabelShort}</strong>
                </span>
              </div>

              {pred?.true_command && (
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  True: <strong style={{ color: pred.true_command === pred.predicted_command ? 'var(--green-text)' : 'var(--orange-text)' }}>{pred.true_command}</strong>
                </span>
              )}
            </div>

            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              {agentResult
                ? agentResult.explanation
                : 'Select an appliance and upload or pick a .mat EEG sample to view calibrated prediction and safety validation.'}
            </div>

            {(decision === 'NEED_CONFIRMATION' || decision === 'CONFIRM') && pred && (
              <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-success"
                  disabled={loadingPrediction}
                  onClick={() => handleStart(true)}
                >
                  <CheckCircle2 size={15} />
                  Confirm &amp; Execute ({pred.predicted_command})
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. Simulated Smart Home Appliance Status */}
      <section className="glass-card">
        <div className="section-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                background: 'rgba(56, 189, 248, 0.16)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Home size={15} color="#38bdf8" />
            </div>
            <h2 className="card-title">Simulated Smart Home Appliance Status</h2>
            <span
              className="pill"
              style={{
                background: `rgba(${selectedMeta.rgb}, 0.16)`,
                color: selectedMeta.color,
                border: `1px solid rgba(${selectedMeta.rgb}, 0.45)`,
                fontSize: 11,
              }}
            >
              Working on: {selectedMeta.displayName}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div className="legend-row" aria-label="Status colour legend">
              <span className="legend-item">
                <span className="legend-dot" style={{ background: '#22c55e', boxShadow: '0 0 8px rgba(34,197,94,0.6)' }} />
                Green = ON / Executed
              </span>
              <span className="legend-item">
                <span className="legend-dot" style={{ background: '#94a3b8' }} />
                Grey = OFF / Inactive
              </span>
              <span className="legend-item">
                <span className="legend-dot" style={{ background: '#f97316', boxShadow: '0 0 8px rgba(249,115,22,0.5)' }} />
                Orange = Confirmation Required
              </span>
              <span className="legend-item">
                <span className="legend-dot" style={{ background: '#ef4444', boxShadow: '0 0 8px rgba(239,68,68,0.5)' }} />
                Red = Safety Blocked
              </span>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '5px 11px', fontSize: 11.5 }}
              disabled={resetting}
              onClick={async () => {
                setResetting(true);
                try {
                  await onResetAppliances();
                } finally {
                  setResetting(false);
                }
              }}
            >
              <RefreshCw size={12} />
              {resetting ? 'Resetting...' : 'Reset All'}
            </button>
          </div>
        </div>

        <div className="status-grid">
          {orderedAppliances.map((app) => {
            const meta = APPLIANCE_META[app.appliance] ?? {
              displayName: app.display_name,
              subtitle: '',
              risk: app.risk_level,
              color: '#38bdf8',
              rgb: '56, 189, 248',
            };
            const indicator = app.status_indicator;
            const isActive = indicator === 'active';
            const isConfirm = indicator === 'needs_confirmation';
            const isBlocked = indicator === 'blocked';

            const pillClass = isActive
              ? 'pill-green'
              : isConfirm
                ? 'pill-orange'
                : isBlocked
                  ? 'pill-red'
                  : 'pill-grey';

            const dotColor = isActive
              ? '#22c55e'
              : isConfirm
                ? '#f97316'
                : isBlocked
                  ? '#ef4444'
                  : '#94a3b8';

            const statusBadgeText = isActive
              ? app.current_state
              : isConfirm
                ? `Confirm (${app.current_state})`
                : isBlocked
                  ? `Blocked (${app.current_state})`
                  : app.current_state;

            const isWorkingTarget = app.appliance === selectedAppliance;
            const isActionTarget = Boolean(agentResult?.prediction?.appliance === app.appliance);
            const cardClasses = [
              'status-card',
              `state-${indicator}`,
              isWorkingTarget ? 'working-target' : 'dimmed-other',
              isActionTarget && wasExecuted ? 'just-acted' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <div
                key={`${app.appliance}-${isActionTarget ? agentResult?.session_id ?? 'idle' : 'idle'}`}
                className={cardClasses}
                style={
                  {
                    '--app-color': meta.color,
                    '--app-rgb': meta.rgb,
                  } as React.CSSProperties
                }
              >
                <div className="status-icon-spot">
                  <ApplianceArt
                    appliance={app.appliance}
                    active={isActive}
                    state={app.current_state}
                    size={38}
                    alwaysColored={isActive}
                  />
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700, letterSpacing: '-0.2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {app.display_name}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', marginTop: 5 }}>
                    <span className={`pill ${pillClass}`} style={{ padding: '2px 8px', fontSize: 10.5 }}>
                      <span className="legend-dot" style={{ background: dotColor, width: 6, height: 6 }} />
                      {statusBadgeText}
                    </span>
                    {app.appliance === 'AirConditioner' && app.details?.temperature_c !== undefined && (
                      <span
                        style={{
                          padding: '2px 6px',
                          borderRadius: 999,
                          background: 'rgba(56, 189, 248, 0.16)',
                          color: '#38bdf8',
                          fontWeight: 700,
                          fontSize: 10,
                          flexShrink: 0,
                        }}
                      >
                        {String(app.details.temperature_c)}°C
                      </span>
                    )}
                    {isWorkingTarget && (
                      <span className="working-badge">
                        <span className="legend-dot" style={{ background: meta.color, width: 5, height: 5 }} />
                        {isActionTarget && wasExecuted ? 'Executed' : 'Target'}
                      </span>
                    )}
                  </div>

                  <div style={{ marginTop: 6, fontSize: 11, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    Last Action: <strong style={{ color: 'var(--text-primary)' }}>{app.last_command || 'NONE'}</strong>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Expandable Technical Details (collapsed by default) */}
      <TechnicalDetails
        selectedAppliance={selectedAppliance}
        selectedModel={selectedModel}
        agentResult={agentResult}
        models={models}
        datasetSummary={datasetSummary}
        experiments={experiments}
        onScanDataset={onScanDataset}
        onRunExperiments={onRunExperiments}
        scanningDataset={scanningDataset}
        runningExperiment={runningExperiment}
        experimentMessage={experimentMessage}
      />
    </div>
  );
};

function getConfidencePillClass(category?: string): string {
  if (category === 'HIGH') return 'pill-green';
  if (category === 'MEDIUM') return 'pill-orange';
  if (category === 'LOW') return 'pill-red';
  return 'pill-grey';
}

function getDecisionVisual(decision: string | null, wasExecuted: boolean): {
  boxClass: string;
  color: string;
  title: string;
  caption: string;
  icon: React.ReactNode;
} {
  if (!decision) {
    return {
      boxClass: '',
      color: 'var(--text-secondary)',
      title: 'IDLE',
      caption: 'Awaiting EEG signal analysis',
      icon: <Activity size={30} color="#64748b" />,
    };
  }
  if (decision === 'EXECUTE' && wasExecuted) {
    return {
      boxClass: 'decision-EXECUTE',
      color: '#4ade80',
      title: 'EXECUTE',
      caption: 'Command executed safely on simulator',
      icon: <CheckCircle2 size={32} color="#22c55e" />,
    };
  }
  if (decision === 'NEED_CONFIRMATION' || decision === 'CONFIRM') {
    return {
      boxClass: 'decision-CONFIRM',
      color: '#fb923c',
      title: 'CONFIRM',
      caption: 'Explicit user confirmation required',
      icon: <ShieldAlert size={32} color="#f97316" />,
    };
  }
  if (decision === 'REQUEST_MORE_DATA' || decision === 'REQUEST_MORE_FLASHES') {
    return {
      boxClass: 'decision-MORE',
      color: '#60a5fa',
      title: 'MORE FLASHES',
      caption: 'Additional EEG trials requested',
      icon: <RefreshCw size={30} color="#3b82f6" />,
    };
  }
  return {
    boxClass: 'decision-BLOCKED',
    color: '#f87171',
    title: 'BLOCKED',
    caption: 'Blocked by safety policy — not executed',
    icon: <XCircle size={32} color="#ef4444" />,
  };
}

const RiskBadge: React.FC<{ risk: string }> = ({ risk }) => {
  if (risk.includes('HIGH')) {
    return (
      <span className="pill pill-red">
        <ShieldAlert size={13} /> Risk: High
      </span>
    );
  }
  if (risk.includes('MEDIUM')) {
    return (
      <span className="pill pill-orange">
        <AlertTriangle size={13} /> Risk: Medium
      </span>
    );
  }
  return (
    <span className="pill pill-green">
      <ShieldCheck size={13} /> Risk: Low
    </span>
  );
};
