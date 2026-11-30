import React from 'react';
import { 
  MapPin, 
  Users, 
  Bed, 
  Plane, 
  UtensilsCrossed, 
  Compass, 
  ShieldAlert, 
  ShieldCheck, 
  Wallet, 
  Calculator 
} from 'lucide-react';

export const STEP_DEFINITIONS = [
  { id: 1, label: 'Trip Classification', icon: MapPin },
  { id: 2, label: 'Participants', icon: Users },
  { id: 3, label: 'Accommodation', icon: Bed },
  { id: 4, label: 'Travel', icon: Plane },
  { id: 5, label: 'Meals', icon: UtensilsCrossed },
  { id: 6, label: 'Activities & Other Expenses', icon: Compass },
  { id: 7, label: 'Visa / Insurance', icon: ShieldCheck },
  { id: 8, label: 'Overheads', icon: Wallet },
  { id: 9, label: 'Cost Summary', icon: Calculator },
];

export default function SidebarStepper({ currentStep, onSelectStep }) {
  return (
    <aside className="w-64 flex-shrink-0 py-4 px-2">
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
              {/* Number Badge */}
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

              {/* Step Icon */}
              <Icon
                className={`w-4 h-4 flex-shrink-0 transition-all ${
                  isActive
                    ? 'text-[#F59E0B]'
                    : isDone
                    ? 'text-[#475569]'
                    : 'text-[#94A3B8]'
                }`}
              />

              {/* Step Label */}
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
  );
}
