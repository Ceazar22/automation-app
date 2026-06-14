'use client';

import Link from 'next/link';
import {FormEvent, useState} from 'react';
import {useRouter} from 'next/navigation';

export default function LoginLandingPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    const response = await fetch('/api/login', {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({password}),
    });

    if (!response.ok) {
      const data = await response.json();
      setError(data.error ?? 'Login failed');
      setLoading(false);
      return;
    }

    router.push('/dashboard');
  };

  return (
    <main className="auth-page">
      <section className="auth-hero">
        <div className="brand-mark">PTC</div>
        <p className="eyebrow">Prompt to Commercial</p>
        <h1>Turn one prompt into a polished AI commercial.</h1>
        <p className="auth-copy">
          Sign in to manage BYOK integrations, generate scripts, create voiceovers, prepare avatar scenes, and render
          local MP4 commercials with Remotion.
        </p>
        <div className="feature-row">
          <span>Claude scripts</span>
          <span>ElevenLabs voices</span>
          <span>HeyGen avatars</span>
        </div>
      </section>

      <section className="auth-card">
        <div>
          <p className="eyebrow">Secure local access</p>
          <h2>Welcome back</h2>
          <p>Use your app password to open the dashboard. API keys stay server-side only.</p>
        </div>

        <form onSubmit={onSubmit}>
          <label>
            App password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter password"
              autoFocus
            />
          </label>
          {error ? <p className="error">{error}</p> : null}
          <button className="button primary" disabled={loading || !password}>
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="auth-footer">
          <span>Default local password: admin</span>
          <Link href="/settings">Integration settings</Link>
        </div>
      </section>
    </main>
  );
}
