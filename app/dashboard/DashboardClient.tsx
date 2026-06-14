'use client';

import {FormEvent, useEffect, useState} from 'react';
import Link from 'next/link';

type Status = {
  projectId: string;
  parentProjectId?: string;
  status: 'queued' | 'running' | 'done' | 'error';
  currentStep: string;
  steps: Array<{label: string; status: 'pending' | 'running' | 'done' | 'error'}>;
  error?: string;
  outputUrl?: string;
  folderPath: string;
};

const defaultPrompt =
  'Create a polished UGC commercial for a service that helps busy founders turn raw ideas into conversion-ready video ads.';
const activeProjectStorageKey = 'prompt-to-commercial-active-project';

export function DashboardClient() {
  const [prompt, setPrompt] = useState(defaultPrompt);
  const [website, setWebsite] = useState('');
  const [brandName, setBrandName] = useState('');
  const [durationSeconds, setDurationSeconds] = useState(45);
  const [format, setFormat] = useState('9:16');
  const [style, setStyle] = useState('UGC commercial');
  const [speakerCount, setSpeakerCount] = useState(2);
  const [useHeyGen, setUseHeyGen] = useState(true);
  const [mockMode, setMockMode] = useState(true);
  const [sessionKeys, setSessionKeys] = useState(false);
  const [sessionApiSettings, setSessionApiSettings] = useState({
    anthropicApiKey: '',
    elevenLabsApiKey: '',
    heyGenApiKey: '',
    elevenLabsModelAVoiceId: '',
    elevenLabsModelBVoiceId: '',
    heyGenModelAAvatarId: '',
    heyGenModelBAvatarId: '',
  });
  const [projectId, setProjectId] = useState('');
  const [status, setStatus] = useState<Status | null>(null);
  const [recentProjects, setRecentProjects] = useState<Status[]>([]);
  const [revisionPrompt, setRevisionPrompt] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [revising, setRevising] = useState(false);

  const clearOutput = () => {
    setStatus(null);
    setProjectId('');
    setError('');
    setRevisionPrompt('');
    window.localStorage.removeItem(activeProjectStorageKey);
  };

  const onMockModeChange = (checked: boolean) => {
    setMockMode(checked);
    if (checked) setUseHeyGen(false);
    clearOutput();
  };

  const onHeyGenChange = (checked: boolean) => {
    setUseHeyGen(checked);
    clearOutput();
  };

  const loadStatus = async (nextProjectId: string) => {
    const response = await fetch(`/api/status/${nextProjectId}`, {cache: 'no-store'});
    if (!response.ok) return null;
    const nextStatus = (await response.json()) as Status;
    setStatus(nextStatus);
    setProjectId(nextStatus.projectId);
    window.localStorage.setItem(activeProjectStorageKey, nextStatus.projectId);
    return nextStatus;
  };

  const loadRecentProjects = async () => {
    const response = await fetch('/api/projects', {cache: 'no-store'});
    if (!response.ok) return;
    const data = (await response.json()) as {projects: Status[]};
    setRecentProjects(data.projects ?? []);
  };

  useEffect(() => {
    const savedProjectId = window.localStorage.getItem(activeProjectStorageKey);
    if (savedProjectId) {
      loadStatus(savedProjectId);
    }
    loadRecentProjects();
  }, []);

  useEffect(() => {
    if (!projectId || status?.status === 'done' || status?.status === 'error') return;

    const fetchStatus = async () => {
      const nextStatus = await loadStatus(projectId);
      if (nextStatus?.status === 'done' || nextStatus?.status === 'error') {
        loadRecentProjects();
      }
    };

    fetchStatus();
    const timer = window.setInterval(fetchStatus, 1500);
    return () => window.clearInterval(timer);
  }, [projectId, status?.status]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    setStatus(null);

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({
          prompt,
          website,
          brandName,
          durationSeconds,
          format,
          style,
          speakerCount,
          useHeyGen: mockMode ? false : useHeyGen,
          mockMode,
          sessionApiSettings: sessionKeys ? sessionApiSettings : undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Generation failed.');
      setProjectId(data.projectId);
      window.localStorage.setItem(activeProjectStorageKey, data.projectId);
      setStatus({
        projectId: data.projectId,
        status: 'queued',
        currentStep: 'Creating script with Claude',
        steps: [],
        folderPath: '',
      });
      loadRecentProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const onRevise = async (event: FormEvent) => {
    event.preventDefault();
    if (!status?.projectId || !revisionPrompt.trim()) return;

    setError('');
    setRevising(true);

    try {
      const response = await fetch(`/api/revise/${status.projectId}`, {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({revisionPrompt, mockMode}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Revision failed.');
      setProjectId(data.projectId);
      window.localStorage.setItem(activeProjectStorageKey, data.projectId);
      setStatus({
        projectId: data.projectId,
        parentProjectId: status.projectId,
        status: 'queued',
        currentStep: 'Creating script with Claude',
        steps: [],
        folderPath: '',
      });
      setRevisionPrompt('');
      loadRecentProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRevising(false);
    }
  };

  const deleteRecentProject = async (deleteProjectId: string) => {
    setError('');
    const response = await fetch(`/api/projects/${deleteProjectId}`, {method: 'DELETE'});
    const data = await response.json();
    if (!response.ok) {
      setError(data.error ?? 'Could not delete render.');
      return;
    }

    if (deleteProjectId === projectId) {
      clearOutput();
    }
    await loadRecentProjects();
  };

  return (
    <main className="page">
      <h1>Prompt to Commercial</h1>
      <div className="topbar inline">
        <p>Enter one prompt, generate one local commercial video output. Mock mode is on by default.</p>
        <div className="nav-actions">
          <Link href="/settings">API Settings</Link>
          <Link href="/">Login</Link>
        </div>
      </div>

      <div className="shell">
        <form className="panel" onSubmit={onSubmit}>
          <label>
            Commercial prompt
            <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} required />
          </label>

          <div className="grid">
            <label>
              Website URL
              <input value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://example.com" />
            </label>
            <label>
              Brand name
              <input value={brandName} onChange={(event) => setBrandName(event.target.value)} placeholder="Your Brand" />
            </label>
            <label>
              Duration
              <select value={durationSeconds} onChange={(event) => setDurationSeconds(Number(event.target.value))}>
                <option value={30}>30s</option>
                <option value={45}>45s</option>
                <option value={60}>60s</option>
              </select>
            </label>
            <label>
              Format
              <select value={format} onChange={(event) => setFormat(event.target.value)}>
                <option>9:16</option>
                <option>1:1</option>
                <option>16:9</option>
              </select>
            </label>
            <label>
              Style
              <select value={style} onChange={(event) => setStyle(event.target.value)}>
                <option>UGC commercial</option>
                <option>luxury commercial</option>
                <option>playful lifestyle</option>
                <option>founder story</option>
                <option>product demo</option>
              </select>
            </label>
            <label>
              Speaker count
              <select value={speakerCount} onChange={(event) => setSpeakerCount(Number(event.target.value))}>
                <option value={1}>1 model</option>
                <option value={2}>2 models</option>
              </select>
            </label>
          </div>

          <div className="toggles">
            <label className="toggle">
              Use HeyGen real-person avatars
              <input
                type="checkbox"
                checked={!mockMode && useHeyGen}
                disabled={mockMode}
                onChange={(event) => onHeyGenChange(event.target.checked)}
              />
            </label>
            <label className="toggle">
              Mock mode
              <input type="checkbox" checked={mockMode} onChange={(event) => onMockModeChange(event.target.checked)} />
            </label>
            <label className="toggle">
              Use session-only API keys
              <input type="checkbox" checked={sessionKeys} onChange={(event) => setSessionKeys(event.target.checked)} />
            </label>
          </div>

          <div className={`mode-note ${mockMode ? 'preview' : useHeyGen ? 'real' : 'voice-only'}`}>
            {mockMode ? (
              <p>
                Mock mode is a fast preview. It does not call Claude, ElevenLabs, or HeyGen, so the output appears almost instantly.
              </p>
            ) : useHeyGen ? (
              <p>
                Real avatar mode needs saved HeyGen avatar IDs. Your HeyGen API key can be connected, but the app still needs the
                exact avatar/person ID to create a real-person video.
              </p>
            ) : (
              <p>
                Real voice-only mode uses Claude and ElevenLabs, then renders with Remotion. HeyGen avatar IDs are not needed.
              </p>
            )}
          </div>

          {sessionKeys ? (
            <div className="session-box">
              <label>
                Claude API key
                <input
                  type="password"
                  value={sessionApiSettings.anthropicApiKey}
                  onChange={(event) => setSessionApiSettings((current) => ({...current, anthropicApiKey: event.target.value}))}
                />
              </label>
              <label>
                ElevenLabs API key
                <input
                  type="password"
                  value={sessionApiSettings.elevenLabsApiKey}
                  onChange={(event) => setSessionApiSettings((current) => ({...current, elevenLabsApiKey: event.target.value}))}
                />
              </label>
              <label>
                HeyGen API key
                <input
                  type="password"
                  value={sessionApiSettings.heyGenApiKey}
                  onChange={(event) => setSessionApiSettings((current) => ({...current, heyGenApiKey: event.target.value}))}
                />
              </label>
              <label>
                Optional Speaker A Voice ID
                <input
                  type="password"
                  value={sessionApiSettings.elevenLabsModelAVoiceId}
                  onChange={(event) =>
                    setSessionApiSettings((current) => ({...current, elevenLabsModelAVoiceId: event.target.value}))
                  }
                />
              </label>
              <label>
                Optional Speaker B Voice ID
                <input
                  type="password"
                  value={sessionApiSettings.elevenLabsModelBVoiceId}
                  onChange={(event) =>
                    setSessionApiSettings((current) => ({...current, elevenLabsModelBVoiceId: event.target.value}))
                  }
                />
              </label>
              <label>
                HeyGen Speaker A Avatar ID
                <input
                  type="password"
                  value={sessionApiSettings.heyGenModelAAvatarId}
                  onChange={(event) =>
                    setSessionApiSettings((current) => ({...current, heyGenModelAAvatarId: event.target.value}))
                  }
                />
              </label>
              <label>
                HeyGen Speaker B Avatar ID
                <input
                  type="password"
                  value={sessionApiSettings.heyGenModelBAvatarId}
                  onChange={(event) =>
                    setSessionApiSettings((current) => ({...current, heyGenModelBAvatarId: event.target.value}))
                  }
                />
              </label>
            </div>
          ) : null}

          <button className="button" disabled={loading || !prompt.trim()}>
            {loading ? 'Starting...' : 'Generate Commercial'}
          </button>
        </form>

        <section className="panel">
          <div className="output-heading">
            <h2>Output</h2>
            {status ? (
              <button type="button" onClick={clearOutput}>
                Clear output
              </button>
            ) : null}
          </div>
          {error ? <div className="error">{error}</div> : null}
          {status ? (
            <>
              <p>
                <strong>{status.currentStep}</strong>
              </p>
              {status.parentProjectId ? <p>Revision of {status.parentProjectId}</p> : null}
              <div className="steps">
                {(status.steps.length ? status.steps : [{label: 'Creating script with Claude', status: 'running'}]).map((step) => (
                  <div className="step" key={step.label}>
                    <span>{step.label}</span>
                    <strong>{step.status}</strong>
                  </div>
                ))}
              </div>
              {status.error ? <div className="error">{status.error}</div> : null}
              {status.outputUrl ? (
                <>
                  <video src={status.outputUrl} controls />
                  <div className="output-actions">
                    <a href={status.outputUrl} target="_blank" rel="noreferrer">
                      Open video
                    </a>
                    <a href={`/api/download/${status.projectId}`}>Download MP4</a>
                  </div>
                </>
              ) : null}
              {status.folderPath ? <div className="path">{status.folderPath}</div> : null}
              {status.status === 'done' ? (
                <form className="revision-box" onSubmit={onRevise}>
                  <label>
                    Revise this output
                    <textarea
                      value={revisionPrompt}
                      onChange={(event) => setRevisionPrompt(event.target.value)}
                      placeholder="Example: Make it more luxury, shorten the hook, stronger CTA, less playful tone..."
                    />
                  </label>
                  <button className="button" disabled={revising || !revisionPrompt.trim()}>
                    {revising ? 'Starting revision...' : 'Generate Revision'}
                  </button>
                </form>
              ) : null}
            </>
          ) : (
            <p>Your rendered commercial, download link, and local project folder path will appear here.</p>
          )}
          {recentProjects.length ? (
            <div className="recent-renders">
              <h3>Recent renders</h3>
              {recentProjects.map((project) => (
                <div className={`recent-render-row ${project.projectId === projectId ? 'active' : ''}`} key={project.projectId}>
                  <button type="button" onClick={() => loadStatus(project.projectId)}>
                    <span>{project.projectId}</span>
                    <strong>{project.status}</strong>
                  </button>
                  <button
                    type="button"
                    className="delete-render"
                    aria-label={`Delete ${project.projectId}`}
                    onClick={() => deleteRecentProject(project.projectId)}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
