import { forwardRef } from 'react';
import { Atom } from 'lucide-react';

interface IncineratorZoneProps {
  active: boolean;
  inside: boolean;
}

export const IncineratorZone = forwardRef<HTMLDivElement, IncineratorZoneProps>(
  function IncineratorZone({ active, inside }, ref) {
    return (
      <div
        ref={ref}
        data-testid="incinerator-zone"
        aria-label="Collider: drop a task block here to complete it"
        className={`pointer-events-none fixed bottom-[72px] left-1/2 z-20 flex h-[52px] w-[196px] -translate-x-1/2 flex-col items-center justify-center gap-0.5 rounded-lg border border-dashed px-2 text-center transition-all duration-150 sm:right-4 sm:bottom-4 sm:left-auto sm:h-[72px] sm:w-[184px] sm:translate-x-0 sm:gap-1 ${
          active ? 'opacity-100' : 'opacity-0 sm:opacity-100'
        } ${
          inside
            ? 'scale-[1.02] border-[#188038] bg-[#E6F4EA]/95 text-[#137333] shadow-[0_0_0_4px_rgba(52,168,83,0.18)] dark:border-[#34A853] dark:bg-[#1B3324]/95 dark:text-[#81C995]'
            : active
              ? 'border-[#34A853]/75 bg-[#E6F4EA]/90 text-[#188038] dark:border-[#34A853]/70 dark:bg-[#192B20]/92 dark:text-[#81C995]'
              : 'border-[#BDC1C6] bg-white/88 text-[#5F6368] dark:border-[#3C4043] dark:bg-[#1E1F22]/90 dark:text-[#9AA0A6]'
        }`}
      >
        <Atom
          className={`h-3.5 w-3.5 transition-transform duration-150 sm:h-4 sm:w-4 ${
            inside ? 'scale-110 text-[#188038] dark:text-[#34A853]' : ''
          }`}
        />
        <span className="text-[11px] font-semibold tracking-[-0.01em] leading-tight">
          {inside ? 'Release to collide' : 'Collider'}
        </span>
      </div>
    );
  },
);
