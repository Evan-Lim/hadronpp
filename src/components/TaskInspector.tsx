import { useEffect, useState, type FormEvent } from 'react';
import { Check, CheckCircle2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { MATERIAL_SPECS, formatWeightDuration, getSubtaskQuark } from '../physics/math.ts';
import type { TaskItem } from '../types/task.ts';

interface TaskInspectorProps {
  task: TaskItem | null;
  onClose: () => void;
  onEditTask: (taskId: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string, nextDone: boolean) => void;
  onAddSubtask: (taskId: string, label: string) => Promise<void>;
  onCompleteTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
}

export function TaskInspector({
  task,
  onClose,
  onEditTask,
  onToggleSubtask,
  onAddSubtask,
  onCompleteTask,
  onDeleteTask,
}: TaskInspectorProps) {
  const [newSubtask, setNewSubtask] = useState('');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    setNewSubtask('');
  }, [task?.id]);

  if (!task) return null;

  const materialSpec = MATERIAL_SPECS[task.material];
  const remainingCount = task.subtasks.filter((s) => !s.isDone).length;
  const damagePct = Math.round(task.damageLevel * 100);

  const handleAddSubtaskSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newSubtask.trim();
    if (!trimmed || adding) return;
    setAdding(true);
    try {
      await onAddSubtask(task.id, trimmed);
      setNewSubtask('');
    } finally {
      setAdding(false);
    }
  };

  return (
    <aside
      aria-label={`Inspect ${task.title}`}
      className="fixed right-3 bottom-16 left-3 z-40 mx-auto max-w-sm rounded-lg border border-[#DADCE0] bg-white p-4 shadow-[0_12px_32px_rgba(32,33,36,0.16)] dark:border-[#3C4043] dark:bg-[#1E1F22] dark:shadow-[0_14px_36px_rgba(0,0,0,0.5)] sm:top-16 sm:right-4 sm:bottom-auto sm:left-auto sm:mx-0 sm:w-[344px]"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
              style={{ backgroundColor: materialSpec.accentHex }}
            />
            <h2 className="truncate text-sm font-semibold tracking-[-0.02em] text-[#202124] dark:text-[#E8EAED]">
              {task.title}
            </h2>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#5F6368] tabular-nums dark:text-[#9AA0A6]">
            <span>
              {materialSpec.label} ({materialSpec.baryonSymbol} {materialSpec.baryonName})
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatWeightDuration(task.effortMinutes)}</span>
            {task.subtasks.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {remainingCount}/{task.subtasks.length} quarks intact
                </span>
              </>
            )}
            {damagePct >= 8 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{damagePct}% stress</span>
              </>
            )}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => onEditTask(task.id)}
            aria-label={`Edit ${task.title}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5F6368] transition-colors hover:bg-[#F1F3F4] hover:text-[#1A73E8] dark:text-[#9AA0A6] dark:hover:bg-[#2D2E32] dark:hover:text-[#8AB4F8]"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task inspector"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5F6368] transition-colors hover:bg-[#F1F3F4] dark:text-[#9AA0A6] dark:hover:bg-[#2D2E32]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Subtasks (quarks) */}
      <div className="mt-3">
        {task.subtasks.length > 0 ? (
          <ul className="kinetic-scroll max-h-48 space-y-0.5 overflow-y-auto pr-0.5">
            {task.subtasks.map((st) => {
              const quark = getSubtaskQuark(st.positionIndex);
              return (
                <li key={st.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={st.isDone}
                    onClick={() => onToggleSubtask(task.id, st.id, !st.isDone)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-[#F1F3F4] dark:hover:bg-[#2D2E32]"
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors ${
                        st.isDone
                          ? 'border-[#1A73E8] bg-[#1A73E8] text-white'
                          : 'border-[#80868B] bg-transparent'
                      }`}
                    >
                      {st.isDone && <Check className="h-3 w-3" />}
                    </span>
                    <span
                      title={`${quark.name} quark (${quark.charge})`}
                      className="inline-flex h-4 min-w-[18px] shrink-0 items-center justify-center rounded bg-[#F1F3F4] px-1 font-mono text-[10px] font-bold text-[#3C4043] dark:bg-[#2D2E32] dark:text-[#BDC1C6]"
                    >
                      {quark.symbol}
                    </span>
                    <span
                      className={`flex-1 leading-snug ${
                        st.isDone
                          ? 'text-[#80868B] line-through'
                          : 'text-[#202124] dark:text-[#E8EAED]'
                      }`}
                    >
                      {st.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs leading-relaxed text-[#5F6368] dark:text-[#9AA0A6]">
            Single solid baryon block. Add subtasks (quarks) below to split it into irregular
            destructible chunks, or drop it into the Collider.
          </p>
        )}

        <form onSubmit={handleAddSubtaskSubmit} className="mt-2.5 flex gap-1.5">
          <input
            type="text"
            value={newSubtask}
            onChange={(e) => setNewSubtask(e.target.value)}
            placeholder="Add subtask…"
            aria-label="Add subtask to this task"
            maxLength={100}
            className="flex-1 rounded-md border border-[#DADCE0] bg-[#F8F9FA] px-2.5 py-1.5 text-xs text-[#202124] placeholder:text-[#80868B] focus:border-[#1A73E8] focus:bg-white focus:outline-none dark:border-[#3C4043] dark:bg-[#131416] dark:text-[#E8EAED]"
          />
          <button
            type="submit"
            disabled={adding || !newSubtask.trim()}
            aria-label="Add subtask"
            className="inline-flex h-8 items-center gap-1 rounded-md bg-[#E8F0FE] px-2.5 text-xs font-medium text-[#174EA6] transition-colors hover:bg-[#D2E3FC] disabled:opacity-45 dark:bg-[#1E314D] dark:text-[#8AB4F8]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </form>
      </div>

      {/* Footer actions */}
      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#E8EAED] pt-3 dark:border-[#2D2E32]">
        <button
          type="button"
          onClick={() => onDeleteTask(task.id)}
          aria-label={`Delete ${task.title}`}
          className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-[#5F6368] transition-colors hover:bg-[#FCE8E6] hover:text-[#D93025] dark:text-[#9AA0A6] dark:hover:bg-[#3C1E1C] dark:hover:text-[#F28B82]"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Delete</span>
        </button>

        <button
          type="button"
          onClick={() => onCompleteTask(task.id)}
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#188038] px-3 text-xs font-medium text-white transition-colors hover:bg-[#137333]"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>Complete</span>
        </button>
      </div>
    </aside>
  );
}
