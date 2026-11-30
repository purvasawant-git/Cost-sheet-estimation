import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ShieldCheck, Lock, Mail, ArrowRight, UserPlus } from 'lucide-react';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('admin@vexplore.com');
  const [password, setPassword] = useState('AdminPassword@123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await login(email, password);
    } catch (err) {
      setError(err.message || 'Login failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  const setAdminCredentials = () => {
    setEmail('admin@vexplore.com');
    setPassword('AdminPassword@123');
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md space-y-8">
        
        {/* Branding */}
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-[#F59E0B] mx-auto flex items-center justify-center text-white shadow-md font-bold text-2xl mb-4">
            V
          </div>
          <h2 className="font-serif text-3xl font-bold tracking-tight text-[#10264B]">
            V-explore<span className="text-[#F59E0B]">.</span>
          </h2>
          <p className="font-script text-[#D97706] text-lg font-medium mt-1">
            traveling with us, is always a plus!
          </p>
          <p className="text-xs text-slate-500 mt-2">Enterprise Travel Cost Modeling & ERP</p>
        </div>

        {/* Login Box */}
        <div className="bg-white rounded-3xl border border-[#EEE9DF] p-8 shadow-sm space-y-6">
          <h3 className="font-bold text-slate-800 text-lg">Sign In</h3>

          {error && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  placeholder="admin@vexplore.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  placeholder="••••••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center space-x-2 py-3 px-4 rounded-2xl bg-[#FACC15] hover:bg-[#EAB308] text-[#854D0E] font-bold text-sm shadow-sm transition-all"
            >
              <span>{loading ? 'Authenticating...' : 'Sign In to Portal'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Credential Pre-fill & Info */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <button
              type="button"
              onClick={setAdminCredentials}
              className="w-full flex items-center justify-center space-x-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-[#FEF3C7] hover:border-[#FACC15] transition-all"
            >
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              <span>Fill Super Admin (admin@vexplore.com)</span>
            </button>

            <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-100 flex items-start space-x-2 text-[11px] text-blue-800 leading-relaxed">
              <UserPlus className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
              <span>
                As Super Admin, you can invite and create new operators from the <strong>Users & RBAC</strong> tab inside the portal.
              </span>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
