import { RotateCcw, Trash2, X } from 'lucide-react';
import { MATERIAL_SPECS, formatWeightDuration } from '../physics/math.ts';
import type { TaskItem } from '../types/task.ts';

interface ArchiveDrawerProps {
  open: boolean;
  completedTasks: TaskItem[];
  onClose: () => void;
  onRestore: (taskId: string) => void;
  onDelete: (taskId: string) => void;
}

function formatCompletedTime(iso: string | null): string {
  if (!iso) return 'Completed';
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return 'Completed';
  }
}

export function ArchiveDrawer({
  open,
  completedTasks,
  onClose,
  onRestore,
  onDelete,
}: ArchiveDrawerProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="archive-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-[#202124]/35"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-sm flex-col border-l border-[#DADCE0] bg-white p-4 shadow-[0_16px_44px_rgba(32,33,36,0.18)] dark:border-[#3C4043] dark:bg-[#1E1F22] dark:shadow-[0_16px_44px_rgba(0,0,0,0.55)]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2
              id="archive-drawer-title"
              className="text-sm font-semibold tracking-[-0.02em] text-[#202124] dark:text-[#E8EAED]"
            >
              Completed archive
            </h2>
            <p className="mt-0.5 text-xs text-[#5F6368] tabular-nums dark:text-[#9AA0A6]">
              {completedTasks.length} {completedTasks.length === 1 ? 'item' : 'items'} cleared
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close completed archive"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#5F6368] transition-colors hover:bg-[#F1F3F4] dark:text-[#9AA0A6] dark:hover:bg-[#2D2E32]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="kinetic-scroll mt-4 flex-1 overflow-y-auto pr-0.5">
          {completedTasks.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center text-center">
              <p className="text-sm font-medium text-[#3C4043] dark:text-[#BDC1C6]">
                Nothing archived yet
              </p>
              <p className="mt-1 max-w-[220px] text-xs leading-relaxed text-[#5F6368] dark:text-[#9AA0A6]">
                Drag any task block into the completion zone or mark it complete in the inspector.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E8EAED] dark:divide-[#2D2E32]">
              {completedTasks.map((task) => (
                <li key={task.id} className="py-2.5">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#202124] dark:text-[#E8EAED]">
                        {task.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#5F6368] tabular-nums dark:text-[#9AA0A6]">
                        {MATERIAL_SPECS[task.material].label} ·{' '}
                        {formatWeightDuration(task.effortMinutes)} ·{' '}
                        {formatCompletedTime(task.completedAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => onRestore(task.id)}
                        aria-label={`Restore ${task.title}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5F6368] transition-colors hover:bg-[#E8F0FE] hover:text-[#174EA6] dark:text-[#9AA0A6] dark:hover:bg-[#1E314D] dark:hover:text-[#8AB4F8]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(task.id)}
                        aria-label={`Delete ${task.title} permanently`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5F6368] transition-colors hover:bg-[#FCE8E6] hover:text-[#D93025] dark:text-[#9AA0A6] dark:hover:bg-[#3C1E1C] dark:hover:text-[#F28B82]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
