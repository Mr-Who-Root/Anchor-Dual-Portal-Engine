import React, { useState } from 'react';
import { HeartHandshake, ShieldAlert, Sparkles, User, Heart, ArrowRight, CheckCircle2 } from 'lucide-react';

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

    const endpoint = isSignup ? '/api/v1/auth/signup' : '/api/v1/auth/login';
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

  const handleQuickDemo = (role) => {
    if (role === 'USER') {
      onLoginSuccess({
        email: 'user@anchor.org',
        name: 'Alex Rivera',
        role: 'USER',
        caregiver_email: 'caregiver@anchor.org',
        caregiver_name: 'Sarah Rivera'
      });
    } else {
      onLoginSuccess({
        email: 'caregiver@anchor.org',
        name: 'Sarah Rivera',
        role: 'CAREGIVER'
      });
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden">
      {/* Dynamic Background Glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-900/20 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-10 right-10 w-[400px] h-[400px] bg-teal-900/20 rounded-full blur-3xl pointer-events-none"></div>

      {/* Header / Brand */}
      <div className="text-center max-w-2xl mx-auto mb-8 z-10">
        <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-slate-900/90 border border-slate-800 text-teal-400 text-sm font-medium mb-4 shadow-lg">
          <Sparkles className="w-4 h-4 text-teal-400 animate-pulse" />
          <span>Anchor Dual-Portal Recovery Engine</span>
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-slate-100 via-indigo-200 to-teal-300">
          Zero-Typing Triage & Caregiver Co-Pilot
        </h1>
        <p className="mt-3 text-slate-400 text-base md:text-lg">
          Instant crisis grounding for individuals in recovery paired with real-time situational guidance for caregivers.
        </p>
      </div>

      {/* Main Auth Card */}
      <div className="w-full max-w-md bg-slate-900/80 backdrop-blur-xl border border-slate-800/80 rounded-3xl p-6 md:p-8 shadow-2xl z-10">
        {/* Role Switcher Tabs */}
        <div className="grid grid-cols-2 p-1.5 bg-slate-950/80 rounded-2xl border border-slate-800/60 mb-6">
          <button
            type="button"
            onClick={() => setActiveRole('USER')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-semibold transition-all duration-300 ${
              activeRole === 'USER'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>In Recovery</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveRole('CAREGIVER')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-semibold transition-all duration-300 ${
              activeRole === 'CAREGIVER'
                ? 'bg-teal-600 text-white shadow-md shadow-teal-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <HeartHandshake className="w-4 h-4" />
            <span>Caregiver</span>
          </button>
        </div>

        {/* Role Description Banner */}
        <div className={`p-3.5 rounded-2xl border text-xs leading-relaxed mb-6 transition-all duration-300 ${
          activeRole === 'USER'
            ? 'bg-indigo-950/40 border-indigo-800/40 text-indigo-200'
            : 'bg-teal-950/40 border-teal-800/40 text-teal-200'
        }`}>
          {activeRole === 'USER' ? (
            <div className="flex items-start gap-2.5">
              <User className="w-4 h-4 shrink-0 text-indigo-400 mt-0.5" />
              <span>
                <strong>User Recovery Portal:</strong> Access 1-tap voice crisis grounding audio and automatic caregiver alerts.
              </span>
            </div>
          ) : (
            <div className="flex items-start gap-2.5">
              <Heart className="w-4 h-4 shrink-0 text-teal-400 mt-0.5" />
              <span>
                <strong>Caregiver Dashboard:</strong> Receive live crisis feeds and Gemini AI Co-Pilot scripts for high-stress situations.
              </span>
            </div>
          )}
        </div>

        {/* Form Error */}
        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-rose-950/60 border border-rose-800/60 text-rose-300 text-xs font-medium">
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
                placeholder="e.g. Alex Rivera"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 bg-slate-950/60 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition"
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
              placeholder={activeRole === 'USER' ? "user@anchor.org" : "caregiver@anchor.org"}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 bg-slate-950/60 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 bg-slate-950/60 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`w-full py-3.5 px-4 rounded-xl font-bold text-white shadow-lg transition-all flex items-center justify-center gap-2 ${
              activeRole === 'USER'
                ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 shadow-indigo-600/30'
                : 'bg-gradient-to-r from-teal-600 to-teal-500 hover:from-teal-500 hover:to-teal-400 shadow-teal-600/30'
            }`}
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              <>
                <span>{isSignup ? `Create ${activeRole === 'USER' ? 'Recovery' : 'Caregiver'} Account` : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Toggle Signup/Login */}
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => { setIsSignup(!isSignup); setErrorMsg(''); }}
            className="text-xs text-slate-400 hover:text-slate-200 transition underline underline-offset-4"
          >
            {isSignup ? 'Already have an account? Sign In' : 'Need an account? Sign Up'}
          </button>
        </div>

        {/* Quick Demo Switchers */}
        <div className="mt-6 pt-5 border-t border-slate-800/80">
          <div className="text-center text-xs font-semibold text-slate-400 mb-3 uppercase tracking-wider">
            ⚡ Quick Demo Access (1-Tap Test)
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleQuickDemo('USER')}
              className="py-2.5 px-3 rounded-xl bg-indigo-950/60 hover:bg-indigo-900/60 border border-indigo-800/50 text-indigo-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-indigo-400" />
              <span>Demo User</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('CAREGIVER')}
              className="py-2.5 px-3 rounded-xl bg-teal-950/60 hover:bg-teal-900/60 border border-teal-800/50 text-teal-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            >
              <HeartHandshake className="w-3.5 h-3.5 text-teal-400" />
              <span>Demo Caregiver</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
