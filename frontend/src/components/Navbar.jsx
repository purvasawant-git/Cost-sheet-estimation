import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { LogOut, PlusCircle, Users, Activity } from 'lucide-react';

export default function Navbar({ activeView, setActiveView, onNewTrip }) {
  const { user, logout, isSuperAdmin, canViewAuditLogs } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <header className="w-full bg-[#FAF8F5] border-b border-[#EEE9DF] px-4 md:px-6 py-2.5 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        
        {/* Left Branding */}
        <div className="flex items-center shrink-0 cursor-pointer" onClick={() => setActiveView('trips')}>
          <img
            src="/vexplore-logo.png"
            alt="V-explore."
            className="h-11 sm:h-12 w-auto object-contain mix-blend-multiply select-none"
          />
        </div>

        {/* Center Navigation Pills */}
        <nav className="order-3 md:order-2 w-full md:w-auto flex items-center justify-center space-x-1.5 bg-white/80 backdrop-blur-sm p-1.5 rounded-full border border-[#EEE9DF] shadow-sm overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveView('trips')}
            className={`px-3.5 lg:px-5 py-1.5 rounded-full text-xs lg:text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'trips'
                ? 'bg-[#FEF08A] text-[#854D0E] shadow-sm font-semibold'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
            }`}
          >
            All Trips
          </button>
          
          <button
            onClick={onNewTrip}
            className={`px-3.5 lg:px-5 py-1.5 rounded-full text-xs lg:text-sm font-medium transition-all flex items-center space-x-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'editor' && !activeView.isEditingExisting
                ? 'bg-[#FEF08A] text-[#854D0E] shadow-sm font-semibold'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
            }`}
          >
            <PlusCircle className="w-4 h-4 shrink-0" />
            <span>Create New</span>
          </button>

          <button
            onClick={() => setActiveView('users')}
            className={`px-3 lg:px-4 py-1.5 rounded-full text-xs lg:text-sm font-medium transition-all flex items-center space-x-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'users'
                ? 'bg-[#FEF08A] text-[#854D0E] shadow-sm font-semibold'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>Operators</span>
          </button>

          {canViewAuditLogs && (
            <button
              onClick={() => setActiveView('audit')}
              className={`px-3 lg:px-4 py-1.5 rounded-full text-xs lg:text-sm font-medium transition-all flex items-center space-x-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'audit'
                  ? 'bg-[#FEF08A] text-[#854D0E] shadow-sm font-semibold'
                  : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              <Activity className="w-4 h-4 shrink-0" />
              <span>Audit Logs</span>
            </button>
          )}
        </nav>

        {/* Right User Profile Dropdown */}
        <div ref={dropdownRef} className="relative order-2 md:order-3 shrink-0">
          <button
            type="button"
            onClick={() => setDropdownOpen((prev) => !prev)}
            className="flex items-center space-x-2.5 p-1.5 rounded-full hover:bg-white border border-transparent hover:border-[#EEE9DF] transition-all cursor-pointer"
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
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                    isSuperAdmin ? 'bg-[#FEF3C7] text-[#92400E]' : 'bg-blue-100 text-blue-800'
                  }`}>
                    {isSuperAdmin ? 'Super Admin' : 'Operator'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  setActiveView('users');
                }}
                className="w-full flex items-center space-x-2 px-3 py-2 text-sm text-[#10264B] hover:bg-[#FAF8F5] rounded-xl transition-all font-medium mb-1 cursor-pointer"
              >
                <Users className="w-4 h-4 text-amber-600" />
                <span>Operators &amp; Create Account</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  logout();
                }}
                className="w-full flex items-center space-x-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-xl transition-all font-medium cursor-pointer"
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
