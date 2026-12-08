import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { BrainCircuit, Database, Play, RefreshCw } from 'lucide-react';
import { APPLIANCE_META } from '../components/ApplianceArt';
import type { ModelInfo, SavedModelMetric } from '../types';

interface Props {
  models: ModelInfo[];
  runtime: Record<string, unknown> | null;
  selectedAppliance: string;
  onSelectAppliance: (app: string) => void;
  selectedModel: string;
  onSelectModel: (m: string) => void;
  onTrain: (opts: { appliance: string; modelName?: string; epochs: number; debugMode: boolean }) => Promise<void>;
  trainingProgress: { active: boolean; progress: number; message: string } | null;
  datasetSummary: Record<string, unknown> | null;
  onScanDataset: () => Promise<void>;
  scanningDataset: boolean;
}

export const ModelsPage: React.FC<Props> = ({
  models,
  runtime,
  selectedAppliance,
  onSelectAppliance,
  selectedModel,
  onSelectModel,
  onTrain,
  trainingProgress,
  datasetSummary,
  onScanDataset,
  scanningDataset,
}) => {
  const [epochs, setEpochs] = useState(16);
  const [debugMode, setDebugMode] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoMessage, setDemoMessage] = useState('');
  const [demoResult, setDemoResult] = useState<any>(null);
  const [demoError, setDemoError] = useState('');
  const [savedMetrics, setSavedMetrics] = useState<SavedModelMetric[]>([]);
const [metricsLoading, setMetricsLoading] = useState(false);
const [metricsError, setMetricsError] = useState('');

useEffect(() => {
  let active = true;

  const loadMetrics = async () => {
    setMetricsLoading(true);
    setMetricsError('');

    try {
      const response = await api.modelMetrics(selectedAppliance);

      if (active) {
        setSavedMetrics(response.metrics ?? []);
      }
    } catch (error) {
      if (active) {
        setSavedMetrics([]);
        setMetricsError(
          error instanceof Error
            ? error.message
            : 'Unable to load saved model metrics.',
        );
      }
    } finally {
      if (active) {
        setMetricsLoading(false);
      }
    }
  };

  loadMetrics();

  return () => {
    active = false;
  };
}, [selectedAppliance]);

  const startDemoTraining = async () => {
    try {
      setDemoLoading(true);
      setDemoError('');
      setDemoResult(null);
      setDemoMessage('Starting demo training...');

      const job = await api.startDemoTraining({
        appliance: 'AirConditioner',
        epochs: 3,
        seed: 42,
      });

      setDemoMessage('Demo training job accepted. Waiting for completion...');

      let finished = false;

      while (!finished) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const status = await api.jobStatus(job.job_id);

        setDemoMessage(status.message);

        if (status.status === 'completed') {
          setDemoResult(status.result);
          finished = true;
        } else if (status.status === 'failed') {
          throw new Error(status.error || status.message);
        }
      }
    } catch (error) {
      setDemoError(error instanceof Error ? error.message : 'Demo training failed.');
    } finally {
      setDemoLoading(false);
    }
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="glass-card">
        <div className="section-header" style={{ marginBottom: 14 }}>
          <h2 className="card-title">
            <BrainCircuit size={18} color="var(--accent-primary)" />
            Deep Learning EEG Models &amp; Training
          </h2>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'flex-end' }}>
          <div style={{ minWidth: 200 }}>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>Appliance Dataset</label>
            <select className="select-field" value={selectedAppliance} onChange={(e) => onSelectAppliance(e.target.value)}>
              {Object.entries(APPLIANCE_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.displayName}
                </option>
              ))}
            </select>
          </div>
          <div style={{ width: 110 }}>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>Epochs</label>
            <input
              type="number"
              className="input-field"
              min={1}
              max={100}
              value={epochs}
              onChange={(e) => setEpochs(Number(e.target.value) || 8)}
            />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer', paddingBottom: 10 }}>
            <input type="checkbox" checked={debugMode} onChange={(e) => setDebugMode(e.target.checked)} />
            Fast Debug Mode (subset of subjects/files)
          </label>
          <button
            type="button"
            className="btn btn-primary"
            disabled={Boolean(trainingProgress?.active)}
            onClick={() => onTrain({ appliance: selectedAppliance, epochs, debugMode })}
          >
            <Play size={15} />
            Train All 5 Models ({APPLIANCE_META[selectedAppliance]?.displayName ?? selectedAppliance})
          </button>
        </div>

        {runtime && (
          <div style={{ marginTop: 12, fontSize: 12, color: 'var(--text-secondary)' }}>
            Runtime Engine: <strong style={{ color: 'var(--accent-primary)' }}>{String(runtime.runtime_engine)}</strong>
            {runtime.torch_error ? ` — Note: ${String(runtime.torch_error)}` : ''}
          </div>
        )}

        {trainingProgress && (
          <div style={{ marginTop: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-primary)', marginBottom: 6 }}>
              <span>{trainingProgress.message}</span>
              <span>{Math.round(trainingProgress.progress * 100)}%</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${trainingProgress.progress * 100}%` }} />
            </div>
          </div>
        )}
      </div>
      {/* Limited Live Demo Training */}
      <div className="glass-card">
        <div className="section-header" style={{ marginBottom: 12 }}>
          <h2 className="card-title">
            <BrainCircuit size={18} color="var(--accent-primary)" />
            Limited Live Demo Training
          </h2>
          <span className="pill pill-green">Demo Mode</span>
        </div>

        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          Train a separate EEGNet demonstration model using a small
          Air Conditioner dataset split. This does not replace your
          existing trained models.
        </p>

        <div className="subpanel" style={{ padding: 12, marginBottom: 12 }}>
          <div style={{ fontSize: 13 }}>
            <strong>Appliance:</strong> Air Conditioner
          </div>
          <div style={{ fontSize: 13, marginTop: 5 }}>
            <strong>Architecture:</strong> EEGNet
          </div>
          <div style={{ fontSize: 13, marginTop: 5 }}>
            <strong>Maximum epochs:</strong> 3
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={startDemoTraining}
          disabled={demoLoading}
        >
          <Play size={15} />
          {demoLoading ? 'Training Demo...' : 'Start Live Demo Training'}
        </button>

        {demoMessage && (
          <div style={{ marginTop: 12, fontSize: 13 }}>
            {demoMessage}
          </div>
        )}

        {demoError && (
          <div style={{ marginTop: 12, color: '#ef4444', fontSize: 13 }}>
            Error: {demoError}
          </div>
        )}

        {demoResult && (
          <div className="subpanel" style={{ marginTop: 14, padding: 14 }}>
            <h3 style={{ fontSize: 15, marginBottom: 10 }}>
              Demo Training Results
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 12 }}>
              {[
                ['Accuracy', demoResult.test_metrics?.accuracy],
                ['Precision', demoResult.test_metrics?.precision],
                ['Recall', demoResult.test_metrics?.recall],
                ['F1-Score', demoResult.test_metrics?.f1_score],
              ].map(([label, value]) => (
                <div key={String(label)}>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    {label}
                  </div>
                  <strong style={{ fontSize: 20 }}>
                    {typeof value === 'number'
                      ? `${(value * 100).toFixed(2)}%`
                      : 'N/A'}
                  </strong>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 12, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              Training samples: {demoResult.sample_counts?.train ?? 'N/A'} |
              Validation samples: {demoResult.sample_counts?.validation ?? 'N/A'} |
              Test samples: {demoResult.sample_counts?.test ?? 'N/A'}
            </div>

            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 10 }}>
              Experimental demonstration only. These results are not a
              full research benchmark and should not be used to claim
              reliable real-world appliance control.
            </p>
          </div>
        )}
      </div>
      {/* Model Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        {models.map((m) => {
          const st = m.appliances?.[selectedAppliance];
          const isActive = selectedModel === m.model_name;
          return (
            <div
              key={m.model_name}
              className="glass-card"
              style={{
                borderColor: isActive ? 'rgba(56, 189, 248, 0.7)' : undefined,
                boxShadow: isActive ? '0 12px 32px rgba(56, 189, 248, 0.18), var(--highlight-inset)' : undefined,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 16 }}>{m.display_name}</strong>
                <span className={`pill ${st?.trained ? 'pill-green' : 'pill-grey'}`}>
                  {st?.trained ? 'Trained' : 'Not Trained'}
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--accent-primary)', fontWeight: 600 }}>{m.architecture}</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.45 }}>{m.description}</div>

              {st?.metrics ? (
                <div className="subpanel" style={{ padding: 10, fontSize: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <div>Cmd Acc: <strong>{st.metrics.command_accuracy !== null ? `${(st.metrics.command_accuracy * 100).toFixed(1)}%` : 'N/A'}</strong></div>
                  <div>Cmd F1: <strong>{st.metrics.command_f1 !== null ? `${(st.metrics.command_f1 * 100).toFixed(1)}%` : 'N/A'}</strong></div>
                  <div>Epoch Acc: <strong>{st.metrics.epoch_accuracy !== null ? `${(st.metrics.epoch_accuracy * 100).toFixed(1)}%` : 'N/A'}</strong></div>
                  <div>Train Time: <strong>{st.metrics.training_time_sec ?? 'N/A'}s</strong></div>
                </div>
              ) : (
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Metrics: Not available yet</div>
              )}

              <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 6 }}>
                <button
                  type="button"
                  className={`btn ${isActive ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ flex: 1, padding: '8px 12px', fontSize: 13 }}
                  onClick={() => onSelectModel(m.model_name)}
                >
                  {isActive ? 'Active Model' : 'Use Model'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '8px 12px', fontSize: 13 }}
                  disabled={Boolean(trainingProgress?.active)}
                  onClick={() => onTrain({ appliance: selectedAppliance, modelName: m.model_name, epochs, debugMode })}
                >
                  Train
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Model Comparison Table */}
      <div className="glass-card">
        <div className="section-header" style={{ marginBottom: 10 }}>
          <h2 className="card-title">
            Model Comparison (
            {APPLIANCE_META[selectedAppliance]?.displayName ?? selectedAppliance}
            )
          </h2>
        </div>

        {metricsLoading && (
          <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            Loading saved model metrics...
          </p>
        )}

        {metricsError && (
          <p style={{ color: '#f87171', fontSize: 13 }}>
            Could not load saved metrics: {metricsError}
          </p>
        )}

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Model</th>
                <th>Status</th>
                <th>Engine</th>
                <th>Command Acc</th>
                <th>Precision</th>
                <th>Recall</th>
                <th>F1-Score</th>
                <th>Inference (ms)</th>
              </tr>
            </thead>

            <tbody>
              {models.map((m) => {
                const st = m.appliances?.[selectedAppliance];

                const saved = savedMetrics.find(
                  (item) =>
                    item.appliance === selectedAppliance &&
                    item.model_name === m.model_name,
                );

                const met = st?.metrics;

                const accuracy =
                  saved?.command_accuracy ?? met?.command_accuracy;
                const precision =
                  saved?.command_precision ?? met?.command_precision;
                const recall =
                  saved?.command_recall ?? met?.command_recall;
                const f1 =
                  saved?.command_f1 ?? met?.command_f1;
                const inference =
                  saved?.inference_time_ms ?? met?.inference_time_ms;

                const formatPercent = (value: number | null | undefined) =>
                  value != null
                    ? `${(value * 100).toFixed(2)}%`
                    : 'Not available';

                return (
                  <tr key={m.model_name}>
                    <td>
                      <strong>{m.display_name}</strong>
                    </td>
                    <td>
                      {st?.trained
                        ? st.debug_mode
                          ? 'Trained (Debug)'
                          : 'Trained'
                        : saved
                          ? 'Saved Results'
                          : 'Not trained'}
                    </td>
                    <td>
                      {saved?.runtime_engine ??
                        st?.runtime_engine ??
                        'Not available'}
                    </td>
                    <td>{formatPercent(accuracy)}</td>
                    <td>{formatPercent(precision)}</td>
                    <td>{formatPercent(recall)}</td>
                    <td>{formatPercent(f1)}</td>
                    <td>
                      {inference != null
                        ? Number(inference).toFixed(2)
                        : 'Not available'}
                    </td>
                  </tr>
                );
              })}

              {models.length === 0 && (
                <tr>
                  <td colSpan={8}>No models available.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {!metricsLoading &&
          !metricsError &&
          savedMetrics.length === 0 && (
            <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
              No saved training metrics found for this appliance.
            </p>
          )}
      </div>

      {/* Dataset Summary */}
      <div className="glass-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
          <h2 className="card-title" style={{ margin: 0 }}>
            <Database size={18} color="var(--accent-primary)" />
            Dataset Inspection Summary
          </h2>
          <button type="button" className="btn btn-secondary" onClick={onScanDataset} disabled={scanningDataset}>
            <RefreshCw size={15} />
            {scanningDataset ? 'Scanning...' : 'Full Dataset Scan'}
          </button>
        </div>
        {datasetSummary ? (
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
            <div>
              Total Participants: <strong style={{ color: 'var(--text-primary)' }}>{String(datasetSummary.total_participants)}</strong> | Appliance Experiments:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{String(datasetSummary.num_appliance_experiments)}</strong> | Total Files:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{String(datasetSummary.total_files)}</strong> | Valid EEG Files:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{String(datasetSummary.valid_eeg_files)}</strong> | Errors/Unsupported:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{String(Number(datasetSummary.error_files_count ?? 0) + Number(datasetSummary.unsupported_files_count ?? 0))}</strong>
            </div>
            <div>
              Sampling Rate: <strong style={{ color: 'var(--text-primary)' }}>{String(datasetSummary.sampling_frequency_hz)} Hz</strong> (Downsampled:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{String(datasetSummary.downsampled_frequency_hz)} Hz</strong>) | Root: <code>{String(datasetSummary.dataset_root)}</code>
            </div>
          </div>
        ) : (
          <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Not available</div>
        )}
      </div>
    </div>
  );
};
