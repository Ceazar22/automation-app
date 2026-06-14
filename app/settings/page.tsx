'use client';

import Link from 'next/link';
import {FormEvent, useEffect, useState} from 'react';
import {useRouter} from 'next/navigation';

const fieldLabels = {
  anthropicApiKey: 'Claude / Anthropic API key',
  elevenLabsApiKey: 'ElevenLabs API key',
  heyGenApiKey: 'HeyGen API key',
  elevenLabsModelAVoiceId: 'Optional ElevenLabs Speaker A voice ID',
  elevenLabsModelBVoiceId: 'Optional ElevenLabs Speaker B voice ID',
  heyGenModelAAvatarId: 'HeyGen Speaker A avatar ID, not API key',
  heyGenModelBAvatarId: 'HeyGen Speaker B avatar ID, not API key',
};

type Settings = Record<keyof typeof fieldLabels, string>;
type Service = 'claude' | 'elevenlabs' | 'heygen';
type TestStatus = {
  status: 'Connected' | 'Missing key' | 'Invalid key' | 'Insufficient credits' | 'API error';
  message: string;
};

const emptySettings = Object.fromEntries(Object.keys(fieldLabels).map((key) => [key, ''])) as Settings;

export default function SettingsPage() {
  const router = useRouter();
  const [settings, setSettings] = useState<Settings>(emptySettings);
  const [masked, setMasked] = useState<Partial<Settings>>({});
  const [sessionSettings, setSessionSettings] = useState<Settings>(emptySettings);
  const [testStatuses, setTestStatuses] = useState<Partial<Record<Service, TestStatus>>>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/settings').then(async (response) => {
      if (response.status === 401) {
        router.push('/login');
        return;
      }
      const data = await response.json();
      setMasked(data.settings ?? {});
    });
  }, [router]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');

    const response = await fetch('/api/settings', {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify(settings),
    });
    const data = await response.json();

    if (!response.ok) {
      setError(data.error ?? 'Could not save settings.');
      return;
    }

    setMasked(data.settings ?? {});
    setSettings(emptySettings);
    setMessage('Settings saved securely on the server.');
  };

  const logout = async () => {
    await fetch('/api/logout', {method: 'POST'});
    router.push('/login');
  };

  const testService = async (service: Service) => {
    setTestStatuses((current) => ({...current, [service]: {status: 'API error', message: 'Testing...'}}));
    const response = await fetch('/api/integrations/test', {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({service, sessionApiSettings: sessionSettings}),
    });
    const data = await response.json();
    setTestStatuses((current) => ({
      ...current,
      [service]: response.ok ? data : {status: 'API error', message: data.error ?? 'Test failed.'},
    }));
  };

  const removeSavedKey = async (key: keyof typeof fieldLabels) => {
    setError('');
    setMessage('');
    const response = await fetch('/api/settings', {
      method: 'DELETE',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({keys: [key]}),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error ?? 'Could not remove saved key.');
      return;
    }
    setMasked(data.settings ?? {});
    setSettings((current) => ({...current, [key]: ''}));
    setMessage(`${fieldLabels[key]} removed.`);
  };

  const saveSingleKey = async (key: keyof typeof fieldLabels) => {
    const value = settings[key].trim();
    if (!value) {
      setError(`Enter a value for ${fieldLabels[key]} before saving.`);
      return;
    }

    setError('');
    setMessage('');
    const response = await fetch('/api/settings', {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({[key]: value}),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error ?? 'Could not save key.');
      return;
    }
    setMasked(data.settings ?? {});
    setSettings((current) => ({...current, [key]: ''}));
    setMessage(`${fieldLabels[key]} saved.`);
  };

  const field = (key: keyof typeof fieldLabels, mode: 'saved' | 'session') => (
    <div className="settings-field" key={`${mode}-${key}`}>
      <label>
        {fieldLabels[key]}
        <input
          type="password"
          value={mode === 'saved' ? settings[key] : sessionSettings[key]}
          placeholder={mode === 'saved' && masked[key] ? `Saved: ${masked[key]}` : mode === 'saved' ? 'Not saved yet' : 'Use once only'}
          onChange={(event) =>
            mode === 'saved'
              ? setSettings((current) => ({...current, [key]: event.target.value}))
              : setSessionSettings((current) => ({...current, [key]: event.target.value}))
          }
        />
      </label>
      {mode === 'saved' && masked[key] ? (
        <div className="field-actions">
          <button className="save-key-button" type="button" onClick={() => saveSingleKey(key)}>
            Save
          </button>
          <button className="remove-key-button" type="button" onClick={() => removeSavedKey(key)}>
            Remove saved key
          </button>
        </div>
      ) : mode === 'saved' ? (
        <button className="save-key-button" type="button" onClick={() => saveSingleKey(key)}>
          Save
        </button>
      ) : null}
    </div>
  );

  return (
    <main className="page settings-page">
      <div className="settings-hero">
        <div>
          <p className="eyebrow">Bring your own keys</p>
          <h1>Integrations Settings</h1>
          <p>BYOK for Claude, ElevenLabs, and HeyGen. Saved keys stay server-side; session-only keys are used once and not saved.</p>
        </div>
        <div className="nav-actions">
          <Link href="/dashboard">Dashboard</Link>
          <button type="button" onClick={logout}>
            Logout
          </button>
        </div>
      </div>

      <section className="panel settings-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Encrypted local storage</p>
            <h2>Saved Provider Keys</h2>
          </div>
          <span className="settings-chip">Server-side only</span>
        </div>
        <form onSubmit={onSubmit}>
          <div className="settings-grid">
            {(Object.keys(fieldLabels) as Array<keyof typeof fieldLabels>).map((key) => field(key, 'saved'))}
          </div>
          <p>
            Blank saved fields keep their current value. For ElevenLabs restricted keys, enable Text to Speech Access and Voices Read.
            ElevenLabs voice IDs are optional because the app can auto-pick voices from your account.
          </p>
          <div className="mode-note real">
            <p>
              HeyGen API connection only checks the key. Real HeyGen avatar generation also needs a Speaker A avatar ID, and Speaker B
              avatar ID when you choose 2 models. Without avatar IDs, turn off HeyGen on the dashboard to test Claude + ElevenLabs.
            </p>
          </div>
          {message ? <p className="success">{message}</p> : null}
          {error ? <p className="error">{error}</p> : null}
          <button className="button">Save API Settings</button>
        </form>
      </section>

      <section className="panel spaced settings-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Use once</p>
            <h2>Session-only Keys</h2>
          </div>
          <span className="settings-chip">Not saved</span>
        </div>
        <p>
          Use these for one generation or one connection test without saving them locally. ElevenLabs needs Text to Speech Access and
          Voices Read when voice IDs are blank.
        </p>
        <div className="settings-grid">
          {(Object.keys(fieldLabels) as Array<keyof typeof fieldLabels>).map((key) => field(key, 'session'))}
        </div>
      </section>

      <section className="panel spaced settings-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Provider health</p>
            <h2>Connection Tests</h2>
          </div>
        </div>
        <div className="integration-grid">
          {[
            ['claude', 'Claude', 'Test Claude'],
            ['elevenlabs', 'ElevenLabs', 'Test ElevenLabs'],
            ['heygen', 'HeyGen', 'Test HeyGen'],
          ].map(([service, name, label]) => {
            const result = testStatuses[service as Service];
            return (
              <div className="integration-card" key={service}>
                <h3>{name}</h3>
                <p className={`status-pill ${result?.status ? result.status.toLowerCase().replaceAll(' ', '-') : ''}`}>
                  {result?.status ?? 'Missing key'}
                </p>
                <p>{result?.message ?? 'Run a test to check this provider.'}</p>
                <button type="button" onClick={() => testService(service as Service)}>
                  {label}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
