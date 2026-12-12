import { List } from 'lucide-react';
import { MATERIAL_ORDER, MATERIAL_SPECS } from '../physics/math.ts';
import type { TaskFilter } from '../types/task.ts';

interface BottomDockProps {
  filter: TaskFilter;
  isListOpen: boolean;
  onFilterChange: (next: TaskFilter) => void;
  onOpenCreate: () => void;
  onToggleList: () => void;
}

const FILTER_OPTIONS: Array<{
  value: TaskFilter;
  symbol: string;
  title: string;
  accentHex?: string;
}> = [
  { value: 'all', symbol: 'All', title: 'All tasks' },
  ...MATERIAL_ORDER.map((mat) => ({
    value: mat as TaskFilter,
    symbol: MATERIAL_SPECS[mat].baryonSymbol,
    title: `${MATERIAL_SPECS[mat].baryonSymbol} ${MATERIAL_SPECS[mat].baryonName} · ${MATERIAL_SPECS[mat].label}`,
    accentHex: MATERIAL_SPECS[mat].accentHex,
  })),
];

export function BottomDock({
  filter,
  isListOpen,
  onFilterChange,
  onOpenCreate,
  onToggleList,
}: BottomDockProps) {
  return (
    <nav
      aria-label="Workspace actions"
      className="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex justify-center px-2.5"
    >
      <div className="pointer-events-auto flex max-w-full items-center gap-1 rounded-lg border border-[#DADCE0] bg-white/95 p-1 shadow-[0_4px_16px_rgba(32,33,36,0.1)] dark:border-[#3C4043] dark:bg-[#1E1F22]/95 dark:shadow-[0_6px_20px_rgba(0,0,0,0.45)] sm:gap-1.5">
        {/* Primary Δ⁺⁺ New Task Action */}
        <button
          type="button"
          data-create-trigger="true"
          data-testid="new-task-delta-btn"
          aria-label="New task (Δ⁺⁺)"
          title="New task (Δ⁺⁺)"
          onClick={onOpenCreate}
          className="inline-flex h-8 shrink-0 items-center justify-center whitespace-nowrap rounded-md bg-[#1A73E8] px-2.5 text-xs font-semibold tracking-[-0.01em] text-white transition-colors hover:bg-[#1557B0] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1A73E8] sm:px-3 sm:text-[13px]"
        >
          <span>Δ⁺⁺</span>
        </button>

        <span
          aria-hidden="true"
          className="h-4 w-px shrink-0 bg-[#DADCE0] dark:bg-[#3C4043]"
        />

        {/* Compact Particle Symbol Filter Bar (All / p⁺ / n⁰ / Δ⁺⁺ / Λ⁰ / Σ⁺ / Ω⁻) */}
        <div
          role="group"
          aria-label="Filter tasks by particle"
          className="flex items-center gap-0.5"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                aria-label={opt.title}
                title={opt.title}
                onClick={() => onFilterChange(opt.value)}
                className={`inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1A73E8] sm:px-2.5 ${
                  active
                    ? 'bg-[#E8F0FE] text-[#174EA6] dark:bg-[#1E314D] dark:text-[#8AB4F8]'
                    : 'text-[#5F6368] hover:bg-[#F1F3F4] hover:text-[#202124] dark:text-[#9AA0A6] dark:hover:bg-[#2D2E32] dark:hover:text-[#E8EAED]'
                }`}
              >
                {opt.accentHex && (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rounded-[2px]"
                    style={{ backgroundColor: opt.accentHex }}
                  />
                )}
                <span className={opt.value === 'all' ? '' : 'font-mono text-[11.5px] font-semibold'}>
                  {opt.symbol}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleList}
          aria-label="Inspect active tasks list"
          aria-expanded={isListOpen}
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1A73E8] ${
            isListOpen
              ? 'bg-[#E8F0FE] text-[#174EA6] dark:bg-[#1E314D] dark:text-[#8AB4F8]'
              : 'text-[#5F6368] hover:bg-[#F1F3F4] dark:text-[#9AA0A6] dark:hover:bg-[#2D2E32]'
          }`}
        >
          <List className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}
