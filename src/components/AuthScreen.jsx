import React, { useState } from 'react';
import {
  ShieldAlert,
  HeartHandshake,
  ArrowRight,
  UserPlus,
  Mail,
  Lock,
  User,
} from 'lucide-react';
import { API_BASE_URL } from '../config';
import MagicRings from './MagicRings';

export default function AuthScreen({ onLoginSuccess }) {
  const [activeRole, setActiveRole] = useState('USER');
  const [isSignup, setIsSignup] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const switchMode = (signup) => {
    setIsSignup(signup);
    setErrorMsg('');
    setName('');
    setPassword('');
  };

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
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Authentication failed');
      }

      onLoginSuccess(
        data.user || { name: name || email.split('@')[0], email, role: activeRole }
      );
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isSignup) {
    return (
      <div className="min-h-screen bg-zinc-50 text-zinc-900 flex items-center justify-center px-4 py-12 relative overflow-hidden">
        {/* MagicRings Full Bleed Background */}
        <div className="absolute inset-0 w-full h-full pointer-events-none opacity-90 z-0">
          <MagicRings
            color="#0284C7"
            colorTwo="#0D9488"
            ringCount={7}
            speed={0.8}
            attenuation={8}
            lineThickness={2.2}
            baseRadius={0.28}
            radiusStep={0.12}
            scaleRate={0.12}
            opacity={0.85}
            noiseAmount={0.05}
            followMouse={true}
            mouseInfluence={0.15}
            hoverScale={1.15}
            parallax={0.04}
            clickBurst={true}
          />
        </div>

        <div className="w-full max-w-md relative z-10">
          {/* Logo & Header */}
          <div className="text-center mb-8">
            <div className="flex justify-center mb-4">
              <img
                src="/bridgeway-logo.png"
                alt="BridgeWay Logo"
                className="w-16 h-16 rounded-2xl shadow-md border border-zinc-200 object-cover"
              />
            </div>
            <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">
              Welcome to BridgeWay
            </h1>
            <p className="mt-2 text-xs md:text-sm text-zinc-500">
              Sign in to access your recovery portal or caregiver dashboard
            </p>
          </div>

          <div className="bg-white/95 border border-zinc-200/90 rounded-2xl p-6 md:p-8 shadow-xl backdrop-blur-md">
            {errorMsg && (
              <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleAuth} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 mb-1.5 uppercase tracking-wider">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                  <input
                    type="email"
                    required
                    placeholder="user@bridgeway.org"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 placeholder-zinc-400 text-sm focus:outline-none focus:border-zinc-400 focus:bg-white transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-600 mb-1.5 uppercase tracking-wider">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                  <input
                    type="password"
                    required
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 placeholder-zinc-400 text-sm focus:outline-none focus:border-zinc-400 focus:bg-white transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-2.5 px-4 rounded-xl font-semibold text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 disabled:opacity-60 transition flex items-center justify-center gap-2 text-sm shadow-md"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4 text-zinc-300" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-zinc-200/80 text-center">
              <p className="text-xs text-zinc-500">
                New to BridgeWay?{' '}
                <button
                  type="button"
                  onClick={() => switchMode(true)}
                  className="text-zinc-900 font-semibold hover:underline transition"
                >
                  Create an account
                </button>
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 flex items-center justify-center px-4 py-12 relative overflow-hidden">
      {/* MagicRings Full Bleed Background */}
      <div className="absolute inset-0 w-full h-full pointer-events-none opacity-90 z-0">
        <MagicRings
          color="#0284C7"
          colorTwo="#0D9488"
          ringCount={7}
          speed={0.8}
          attenuation={8}
          lineThickness={2.2}
          baseRadius={0.28}
          radiusStep={0.12}
          scaleRate={0.12}
          opacity={0.85}
          noiseAmount={0.05}
          followMouse={true}
          mouseInfluence={0.15}
          hoverScale={1.15}
          parallax={0.04}
          clickBurst={true}
        />
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Logo & Header */}
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <img
              src="/bridgeway-logo.png"
              alt="BridgeWay Logo"
              className="w-16 h-16 rounded-2xl shadow-md border border-zinc-200 object-cover"
            />
          </div>
          <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">
            Join BridgeWay
          </h1>
          <p className="mt-2 text-xs md:text-sm text-zinc-500">
            Choose your role and set up access in under a minute
          </p>
        </div>

        <div className="bg-white/95 border border-zinc-200/90 rounded-2xl p-6 md:p-8 shadow-xl backdrop-blur-md">
          <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-3">
            Select Your Portal Role
          </p>

          <div className="grid grid-cols-2 gap-3 mb-6">
            <button
              type="button"
              onClick={() => setActiveRole('USER')}
              className={`text-left p-3.5 rounded-xl border transition-all ${
                activeRole === 'USER'
                  ? 'bg-zinc-100 border-zinc-300 text-zinc-900 shadow-sm'
                  : 'bg-zinc-50 border-zinc-200 hover:border-zinc-300 text-zinc-600'
              }`}
            >
              <ShieldAlert
                className={`w-4 h-4 mb-1.5 ${
                  activeRole === 'USER' ? 'text-rose-600' : 'text-zinc-400'
                }`}
              />
              <p className="text-xs font-semibold text-zinc-900">Recovery User</p>
              <p className="mt-0.5 text-[10px] text-zinc-500 leading-relaxed">
                Grounding & alerts
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveRole('CAREGIVER')}
              className={`text-left p-3.5 rounded-xl border transition-all ${
                activeRole === 'CAREGIVER'
                  ? 'bg-zinc-100 border-zinc-300 text-zinc-900 shadow-sm'
                  : 'bg-zinc-50 border-zinc-200 hover:border-zinc-300 text-zinc-600'
              }`}
            >
              <HeartHandshake
                className={`w-4 h-4 mb-1.5 ${
                  activeRole === 'CAREGIVER' ? 'text-teal-600' : 'text-zinc-400'
                }`}
              />
              <p className="text-xs font-semibold text-zinc-900">Caregiver</p>
              <p className="mt-0.5 text-[10px] text-zinc-500 leading-relaxed">
                Co-Pilot guidance
              </p>
            </button>
          </div>

          {errorMsg && (
            <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-600 mb-1.5 uppercase tracking-wider">
                Full Name
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 placeholder-zinc-400 text-sm focus:outline-none focus:border-zinc-400 focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-600 mb-1.5 uppercase tracking-wider">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input
                  type="email"
                  required
                  placeholder="user@bridgeway.org"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 placeholder-zinc-400 text-sm focus:outline-none focus:border-zinc-400 focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-600 mb-1.5 uppercase tracking-wider">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input
                  type="password"
                  required
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 placeholder-zinc-400 text-sm focus:outline-none focus:border-zinc-400 focus:bg-white transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 px-4 rounded-xl font-semibold text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 disabled:opacity-60 transition flex items-center justify-center gap-2 text-sm shadow-md"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <UserPlus className="w-4 h-4 text-zinc-300" />
                  <span>Create Account</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-zinc-200/80 text-center">
            <p className="text-xs text-zinc-500">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode(false)}
                className="text-zinc-900 font-semibold hover:underline transition"
              >
                Sign in
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
