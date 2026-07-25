import React, { useState } from 'react';
import { HeartHandshake, ShieldAlert, User, Heart, ArrowRight } from 'lucide-react';
import { API_BASE_URL } from '../config';

export default function AuthScreen({ onLoginSuccess }) {
  const [activeRole, setActiveRole] = useState('USER'); // 'USER' or 'CAREGIVER'
  const [isSignup, setIsSignup] = useState(false);
  
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAuth = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    const endpoint = isSignup 
      ? `${API_BASE_URL}/api/v1/auth/signup` 
      : `${API_BASE_URL}/api/v1/auth/login`;
    const payload = isSignup 
      ? { name, email, password, role: activeRole }
      : { email, password };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Authentication failed');
      }

      onLoginSuccess(data.user || { name: name || email.split('@')[0], email, role: activeRole });
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center px-4 py-12 relative selection:bg-slate-700">
      {/* Subtle Background Structural Elements */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-slate-950 pointer-events-none"></div>

      {/* Main Header / Brand */}
      <div className="text-center max-w-xl mx-auto mb-8 z-10">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white">
          Crisis Response & Caregiver Engine
        </h1>
        <p className="mt-2 text-slate-400 text-sm md:text-base">
          Zero-typing crisis triage for individuals paired with real-time caregiver guidance.
        </p>
      </div>

      {/* Main Auth Card */}
      <div className="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-2xl p-6 md:p-8 shadow-xl z-10">
        {/* Role Switcher Tabs */}
        <div className="grid grid-cols-2 p-1 bg-slate-950 rounded-xl border border-slate-800 mb-6">
          <button
            type="button"
            onClick={() => setActiveRole('USER')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all ${
              activeRole === 'USER'
                ? 'bg-slate-800 text-white shadow-sm border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldAlert className="w-4 h-4 text-indigo-400" />
            <span>Recovery User</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveRole('CAREGIVER')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all ${
              activeRole === 'CAREGIVER'
                ? 'bg-slate-800 text-white shadow-sm border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <HeartHandshake className="w-4 h-4 text-teal-400" />
            <span>Caregiver</span>
          </button>
        </div>

        {/* Role Description */}
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80 text-xs text-slate-400 leading-relaxed mb-6">
          {activeRole === 'USER' ? (
            <div className="flex items-start gap-2">
              <User className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              <span>
                <strong>User Recovery Portal:</strong> Access 1-tap voice crisis grounding audio and notify linked caregiver.
              </span>
            </div>
          ) : (
            <div className="flex items-start gap-2">
              <Heart className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
              <span>
                <strong>Caregiver Dashboard:</strong> Monitor real-time user crisis alerts and generate de-escalation scripts.
              </span>
            </div>
          )}
        </div>

        {/* Error Notification */}
        {errorMsg && (
          <div className="mb-4 p-3 rounded-lg bg-rose-950/60 border border-rose-900 text-rose-300 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        {/* Auth Form */}
        <form onSubmit={handleAuth} className="space-y-4">
          {isSignup && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 placeholder-slate-600 text-sm focus:outline-none focus:border-slate-600 transition"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 placeholder-slate-600 text-sm focus:outline-none focus:border-slate-600 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 placeholder-slate-600 text-sm focus:outline-none focus:border-slate-600 transition"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-lg font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 transition flex items-center justify-center gap-2 text-sm"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              <>
                <span>{isSignup ? `Create ${activeRole === 'USER' ? 'Recovery' : 'Caregiver'} Account` : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Toggle Signup/Login */}
        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => { setIsSignup(!isSignup); setErrorMsg(''); }}
            className="text-xs text-slate-400 hover:text-slate-200 transition"
          >
            {isSignup ? 'Already have an account? Sign In' : 'Need an account? Sign Up'}
          </button>
        </div>
      </div>
    </div>
  );
}
