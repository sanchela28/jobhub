import { useState } from 'react';
import { signup, login } from '../auth.js';

// Login / Sign-up dialog. On success it hands the {token, user} back up to App.
export default function AuthModal({ initialMode = 'login', onClose, onAuthed }) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const isSignup = mode === 'signup';

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = isSignup
        ? await signup({ name, email, password })
        : await login({ email, password });
      onAuthed(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-overlay" onClick={onClose}>
      <div className="auth-card" onClick={(e) => e.stopPropagation()}>
        <button className="auth-close" onClick={onClose} aria-label="Close">×</button>
        <div className="auth-brand">💼 JobHub</div>
        <h2 className="auth-title">{isSignup ? 'Create your account' : 'Welcome back'}</h2>
        <p className="auth-sub">
          {isSignup
            ? 'Save your tracked jobs & searches — synced across every device.'
            : 'Sign in to sync your tracker across devices.'}
        </p>

        <form onSubmit={submit} className="auth-form">
          {isSignup && (
            <label className="auth-field">
              <span>Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Shubham Sanchela" autoFocus required />
            </label>
          )}
          <label className="auth-field">
            <span>Email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoFocus={!isSignup} required />
          </label>
          <label className="auth-field">
            <span>Password</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" minLength={6} required />
          </label>

          {error && <div className="auth-error">{error}</div>}

          <button className="auth-submit" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : isSignup ? 'Create account' : 'Log in'}
          </button>
        </form>

        <div className="auth-switch">
          {isSignup ? (
            <>Already have an account? <button onClick={() => { setMode('login'); setError(''); }}>Log in</button></>
          ) : (
            <>New to JobHub? <button onClick={() => { setMode('signup'); setError(''); }}>Create an account</button></>
          )}
        </div>
      </div>
    </div>
  );
}
