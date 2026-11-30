import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { User, LogOut, ShieldCheck, FileSpreadsheet, PlusCircle, Users, Activity } from 'lucide-react';

export default function Navbar({ activeView, setActiveView, onNewTrip }) {
  const { user, logout, isSuperAdmin, isSeniorOperator, canManageUsers, canViewAuditLogs } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  return (
    <header className="w-full bg-[#FAF8F5] border-b border-[#EEE9DF] px-6 py-3.5 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        
        {/* Left Branding */}
        <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setActiveView('trips')}>
          <div className="w-10 h-10 rounded-full bg-[#F59E0B] flex items-center justify-center text-white shadow-sm font-bold text-lg">
            V
          </div>
          <div className="flex flex-col">
            <span className="font-serif text-2xl font-bold tracking-tight text-[#10264B] leading-none">
              V-explore<span className="text-[#F59E0B]">.</span>
            </span>
            <span className="font-script text-[#D97706] text-sm leading-tight tracking-wide font-medium mt-0.5">
              traveling with us, is always a plus!
            </span>
          </div>
        </div>

        {/* Center Navigation Pills */}
        <nav className="flex items-center space-x-2 bg-white/70 backdrop-blur-sm p-1.5 rounded-full border border-[#EEE9DF] shadow-xs">
          <button
            onClick={() => setActiveView('trips')}
            className={`px-5 py-1.5 rounded-full text-sm font-medium transition-all ${
              activeView === 'trips'
                ? 'bg-[#FEF08A] text-[#854D0E] shadow-xs font-semibold'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
            }`}
          >
            All Trips
          </button>
          
          <button
            onClick={onNewTrip}
            className={`px-5 py-1.5 rounded-full text-sm font-medium transition-all flex items-center space-x-1.5 ${
              activeView === 'editor' && !activeView.isEditingExisting
                ? 'bg-[#FEF08A] text-[#854D0E] shadow-xs font-semibold'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Create New</span>
          </button>

          {canManageUsers && (
            <button
              onClick={() => setActiveView('users')}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all flex items-center space-x-1.5 ${
                activeView === 'users'
                  ? 'bg-[#FEF08A] text-[#854D0E] shadow-xs font-semibold'
                  : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>{isSuperAdmin ? 'Users & RBAC' : 'Team Delegation'}</span>
            </button>
          )}

          {canViewAuditLogs && (
            <button
              onClick={() => setActiveView('audit')}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all flex items-center space-x-1.5 ${
                activeView === 'audit'
                  ? 'bg-[#FEF08A] text-[#854D0E] shadow-xs font-semibold'
                  : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Audit Logs</span>
            </button>
          )}
        </nav>

        {/* Right User Profile Dropdown */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center space-x-2.5 p-1.5 rounded-full hover:bg-white border border-transparent hover:border-[#EEE9DF] transition-all"
          >
            <div className="w-9 h-9 rounded-full bg-[#10264B] text-white flex items-center justify-center font-semibold text-sm ring-2 ring-[#FACC15]">
              {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
            </div>
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-[#EEE9DF] py-3 px-4 z-50">
              <div className="border-b border-slate-100 pb-3 mb-2">
                <p className="text-sm font-bold text-[#10264B]">{user?.full_name}</p>
                <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {user?.roles?.map(r => (
                    <span key={r.id || r.name} className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FEF3C7] text-[#92400E]">
                      {r.name}
                    </span>
                  ))}
                </div>
              </div>

              <button
                onClick={() => {
                  setDropdownOpen(false);
                  logout();
                }}
                className="w-full flex items-center space-x-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-xl transition-all font-medium"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>

      </div>
    </header>
  );
}
