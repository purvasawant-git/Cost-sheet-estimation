import React from 'react';
import {
  MapPin,
  Users,
  Bed,
  Plane,
  UtensilsCrossed,
  Compass,
  ShieldCheck,
  Wallet,
  Calculator
} from 'lucide-react';

export const STEP_DEFINITIONS = [
  { id: 1, label: 'Trip Classification', shortLabel: 'Classification', icon: MapPin },
  { id: 2, label: 'Participants', shortLabel: 'Participants', icon: Users },
  { id: 3, label: 'Accommodation', shortLabel: 'Hotels', icon: Bed },
  { id: 4, label: 'Travel', shortLabel: 'Travel', icon: Plane },
  { id: 5, label: 'Meals', shortLabel: 'Meals', icon: UtensilsCrossed },
  { id: 6, label: 'Activities & Other Expenses', shortLabel: 'Activities', icon: Compass },
  { id: 7, label: 'Insurance / Visa', shortLabel: 'Ins./Visa', icon: ShieldCheck },
  { id: 8, label: 'Overheads', shortLabel: 'Overheads', icon: Wallet },
  { id: 9, label: 'Cost Summary', shortLabel: 'Summary', icon: Calculator },
];

export default function SidebarStepper({ currentStep, onSelectStep }) {
  return (
    <>
      {/* Mobile & Tablet Horizontal Step Bar (< lg) */}
      <nav aria-label="Trip Steps" className="w-full lg:hidden overflow-x-auto no-scrollbar pb-1">
        <div className="flex items-center space-x-2 min-w-max">
          {STEP_DEFINITIONS.map((step) => {
            const Icon = step.icon;
            const isActive = currentStep === step.id;
            const isDone = currentStep > step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onSelectStep(step.id)}
                className={`flex items-center space-x-2 px-3 py-2 rounded-2xl text-xs font-semibold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#FFFBEB] border-[#FACC15] text-[#854D0E] shadow-xs font-bold'
                    : isDone
                    ? 'bg-white border-slate-200 text-slate-700'
                    : 'bg-white/70 border-[#EEE9DF] text-slate-500'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                    isActive
                      ? 'bg-[#F59E0B] text-white'
                      : isDone
                      ? 'bg-slate-200 text-slate-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {step.id}
                </span>
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#F59E0B]' : 'text-slate-400'}`} />
                <span>{step.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Laptop & Desktop Vertical Stepper (lg+) */}
      <aside className="hidden lg:block lg:w-56 xl:w-64 flex-shrink-0 py-4 px-2">
        <div className="relative flex flex-col space-y-1">
          
          {/* Continuous vertical connecting line */}
          <div className="absolute left-[26px] top-6 bottom-6 w-[2px] bg-[#E2E8F0] z-0" />

          {STEP_DEFINITIONS.map((step) => {
            const Icon = step.icon;
            const isActive = currentStep === step.id;
            const isDone = currentStep > step.id;

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onSelectStep(step.id)}
                className={`relative z-10 w-full flex items-center space-x-3.5 px-3 py-2.5 rounded-2xl text-left transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#FFFBEB] border border-[#FDE68A] shadow-xs'
                    : 'hover:bg-white/80'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs transition-all flex-shrink-0 ${
                    isActive
                      ? 'bg-[#F59E0B] text-white shadow-sm ring-4 ring-[#FEF3C7]'
                      : isDone
                      ? 'bg-[#E2E8F0] text-[#475569]'
                      : 'bg-[#F1F5F9] text-[#94A3B8]'
                  }`}
                >
                  {step.id}
                </div>

                <Icon
                  className={`w-4 h-4 flex-shrink-0 transition-all ${
                    isActive
                      ? 'text-[#F59E0B]'
                      : isDone
                      ? 'text-[#475569]'
                      : 'text-[#94A3B8]'
                  }`}
                />

                <span
                  className={`text-sm transition-all font-medium truncate ${
                    isActive
                      ? 'text-[#0F172A] font-bold'
                      : isDone
                      ? 'text-[#334155]'
                      : 'text-[#64748B]'
                  }`}
                >
                  {step.label}
                </span>
              </button>
            );
          })}
        </div>
      </aside>
    </>
  );
}
