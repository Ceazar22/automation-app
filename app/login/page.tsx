'use client';

import {FormEvent, useState} from 'react';
import {useRouter} from 'next/navigation';

export default function LoginPage() {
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
    <main className="auth-page compact">
      <section className="auth-card">
        <p className="eyebrow">Prompt to Commercial</p>
        <h1>Login</h1>
        <p>Sign in to open the dashboard and integrations.</p>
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
      </section>
    </main>
  );
}
