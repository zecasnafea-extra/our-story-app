import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Field } from '../ui';
import { START, daysBetween, today } from '../../lib/dates';

const Auth = () => {
  const { login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try { await login(form.email, form.password); }
    catch { setError('That email and password do not match.'); setBusy(false); }
  };
  return (
    <main className="page min-h-screen flex flex-col justify-center !pb-8">
      <div className="ticket self-center px-8 py-2 mb-4 hand">{daysBetween(START, today())} days</div>
      <form onSubmit={submit} className="index space-y-4 p-5">
        <h1 className="font-display font-semibold text-3xl text-center">Our Story</h1>
        <Field label="Email"><input className="input" type="email" autoComplete="username" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Password"><input className="input" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
        {error && <p className="text-berry" role="alert">{error}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? 'Signing in' : 'Sign in'}</button>
      </form>
    </main>
  );
};

export default Auth;
