import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  GRID_SIZE,
  MATERIAL_ORDER,
  MATERIAL_SPECS,
  MAX_SUBTASKS,
  computeBlockGeometry,
  formatWeightDuration,
  getSubtaskQuark,
} from '../physics/math.ts';
import type { CreateTaskInput, TaskItem, TaskMaterial, UpdateTaskInput } from '../types/task.ts';

interface CreateTaskPopoverProps {
  open: boolean;
  editingTask: TaskItem | null;
  onClose: () => void;
  onCreate: (input: CreateTaskInput) => Promise<void>;
  onUpdate: (taskId: string, input: UpdateTaskInput) => Promise<void>;
}

const TIME_PRESETS: Array<{ label: string; minutes: number }> = [
  { label: '15m', minutes: 15 },
  { label: '30m', minutes: 30 },
  { label: '1h', minutes: 60 },
  { label: '2h', minutes: 120 },
  { label: '4h', minutes: 240 },
];

interface EditableSubtask {
  id?: string;
  label: string;
  isDone?: boolean;
}

export function CreateTaskModal({
  open,
  editingTask,
  onClose,
  onCreate,
  onUpdate,
}: CreateTaskPopoverProps) {
  const [title, setTitle] = useState('');
  const [hours, setHours] = useState<string>('1');
  const [minutes, setMinutes] = useState<string>('0');
  const [material, setMaterial] = useState<TaskMaterial>('steel');
  const [subtasks, setSubtasks] = useState<EditableSubtask[]>([]);
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const popoverRef = useRef<HTMLDivElement | null>(null);

  // Sync form fields whenever opening in create or edit mode
  useEffect(() => {
    if (!open) return;
    setValidationError(null);
    setSubtaskDraft('');
    if (editingTask) {
      setTitle(editingTask.title);
      setHours(String(Math.floor(editingTask.effortMinutes / 60)));
      setMinutes(String(editingTask.effortMinutes % 60));
      setMaterial(editingTask.material);
      setSubtasks(
        editingTask.subtasks.map((st) => ({
          id: st.id,
          label: st.label,
          isDone: st.isDone,
        })),
      );
    } else {
      setTitle('');
      setHours('1');
      setMinutes('0');
      setMaterial('steel');
      setSubtasks([]);
    }
  }, [open, editingTask]);

  // Dismiss minimal popover when clicking outside (ignores clicks on the bottom dock trigger)
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (target.closest('[data-create-trigger="true"]')) return;
      onClose();
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [open, onClose]);

  if (!open) return null;

  const isEditMode = Boolean(editingTask);
  const parsedHours = Math.max(0, Math.min(24, Number.parseInt(hours || '0', 10) || 0));
  const parsedMinutes = Math.max(0, Math.min(59, Number.parseInt(minutes || '0', 10) || 0));
  const totalMinutes = parsedHours * 60 + parsedMinutes;
  const activeSubCount = subtasks.filter((s) => !s.isDone).length;
  const previewLayout = computeBlockGeometry(Math.max(5, totalMinutes), activeSubCount, 1440);

  const applyPreset = (presetMinutes: number) => {
    setHours(String(Math.floor(presetMinutes / 60)));
    setMinutes(String(presetMinutes % 60));
    if (validationError) setValidationError(null);
  };

  const handleAddSubtask = () => {
    const trimmed = subtaskDraft.trim();
    if (!trimmed) return;
    if (subtasks.length >= MAX_SUBTASKS) return;
    setSubtasks((prev) => [...prev, { label: trimmed, isDone: false }]);
    setSubtaskDraft('');
  };

  const handleRemoveSubtask = (index: number) => {
    setSubtasks((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setValidationError('Please enter a task title.');
      return;
    }
    if (totalMinutes < 5) {
      setValidationError('Enter at least 5 minutes for effort duration.');
      return;
    }

    const finalSubtasks: EditableSubtask[] = subtaskDraft.trim()
      ? [...subtasks, { label: subtaskDraft.trim(), isDone: false }]
      : subtasks;

    setSubmitting(true);
    setValidationError(null);
    try {
      const clampedMinutes = Math.min(1440, totalMinutes);
      if (editingTask) {
        await onUpdate(editingTask.id, {
          title: trimmed,
          effortMinutes: clampedMinutes,
          material,
          subtasks: finalSubtasks,
        });
      } else {
        await onCreate({
          title: trimmed,
          effortMinutes: clampedMinutes,
          material,
          subtasks: finalSubtasks.map((s) => s.label),
        });
      }
      onClose();
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Could not save task.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby="task-popover-title"
      className="fixed bottom-[64px] left-1/2 z-40 w-[calc(100vw-1.25rem)] max-w-[368px] -translate-x-1/2 rounded-lg border border-[#DADCE0] bg-white p-3.5 shadow-[0_12px_32px_rgba(32,33,36,0.18)] dark:border-[#3C4043] dark:bg-[#1E1F22] dark:shadow-[0_14px_36px_rgba(0,0,0,0.55)]"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="task-popover-title"
          className="text-sm font-semibold tracking-[-0.02em] text-[#202124] dark:text-[#E8EAED]"
        >
          {isEditMode ? 'Edit task' : 'New task · Δ⁺⁺'}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close task popover"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5F6368] transition-colors hover:bg-[#F1F3F4] dark:text-[#9AA0A6] dark:hover:bg-[#2D2E32]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="kinetic-scroll mt-2.5 max-h-[70vh] space-y-3 overflow-y-auto pr-0.5" noValidate>
        {/* Title */}
        <div>
          <input
            id="task-title-input"
            aria-label="Task title"
            type="text"
            autoFocus
            maxLength={140}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (validationError) setValidationError(null);
            }}
            placeholder="Task title…"
            className="w-full rounded-md border border-[#DADCE0] bg-[#F8F9FA] px-2.5 py-1.5 text-sm text-[#202124] placeholder:text-[#80868B] focus:border-[#1A73E8] focus:bg-white focus:outline-none dark:border-[#3C4043] dark:bg-[#131416] dark:text-[#E8EAED] dark:placeholder:text-[#80868B] dark:focus:border-[#8AB4F8] dark:focus:bg-[#18191C]"
          />
        </div>

        {/* Custom Duration */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#5F6368] dark:text-[#9AA0A6]">
              Duration
            </span>
            <span className="text-[11px] text-[#5F6368] tabular-nums dark:text-[#9AA0A6]">
              {totalMinutes >= 5 ? formatWeightDuration(totalMinutes) : '—'} ·{' '}
              {Math.round(previewLayout.totalWidth / GRID_SIZE)}×
              {Math.round(previewLayout.totalHeight / GRID_SIZE)} grid
            </span>
          </div>

          <div className="mt-1 flex items-center gap-1.5">
            <div className="flex flex-1 items-center rounded-md border border-[#DADCE0] bg-[#F8F9FA] px-2 focus-within:border-[#1A73E8] focus-within:bg-white dark:border-[#3C4043] dark:bg-[#131416] dark:focus-within:border-[#8AB4F8]">
              <input
                id="effort-hours-input"
                aria-label="Effort hours"
                type="number"
                min={0}
                max={24}
                value={hours}
                onChange={(e) => {
                  setHours(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                className="w-full bg-transparent py-1 text-xs text-[#202124] tabular-nums focus:outline-none dark:text-[#E8EAED]"
              />
              <span className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">h</span>
            </div>

            <div className="flex flex-1 items-center rounded-md border border-[#DADCE0] bg-[#F8F9FA] px-2 focus-within:border-[#1A73E8] focus-within:bg-white dark:border-[#3C4043] dark:bg-[#131416] dark:focus-within:border-[#8AB4F8]">
              <input
                id="effort-minutes-input"
                aria-label="Effort minutes"
                type="number"
                min={0}
                max={59}
                step={5}
                value={minutes}
                onChange={(e) => {
                  setMinutes(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                className="w-full bg-transparent py-1 text-xs text-[#202124] tabular-nums focus:outline-none dark:text-[#E8EAED]"
              />
              <span className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">m</span>
            </div>

            <div className="flex items-center gap-1">
              {TIME_PRESETS.map((preset) => {
                const selected = totalMinutes === preset.minutes;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset.minutes)}
                    className={`rounded border px-1.5 py-1 text-[10.5px] font-medium tabular-nums transition-colors ${
                      selected
                        ? 'border-[#1A73E8] bg-[#E8F0FE] text-[#174EA6] dark:border-[#8AB4F8] dark:bg-[#1E314D] dark:text-[#8AB4F8]'
                        : 'border-[#DADCE0] text-[#5F6368] hover:bg-[#F1F3F4] dark:border-[#3C4043] dark:text-[#9AA0A6] dark:hover:bg-[#2D2E32]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 6 Categories (Baryon families) */}
        <div>
          <span className="block text-[11px] font-medium text-[#5F6368] dark:text-[#9AA0A6]">
            Category (Baryon)
          </span>
          <div className="mt-1 grid grid-cols-3 gap-1">
            {MATERIAL_ORDER.map((mat) => {
              const spec = MATERIAL_SPECS[mat];
              const selected = material === mat;
              return (
                <button
                  key={mat}
                  type="button"
                  aria-pressed={selected}
                  title={`${spec.label} · ${spec.baryonSymbol} ${spec.baryonName}`}
                  onClick={() => setMaterial(mat)}
                  className={`flex items-center justify-between gap-1 rounded-md border px-2 py-1.5 text-left transition-colors ${
                    selected
                      ? 'border-[#1A73E8] bg-[#E8F0FE]/80 text-[#174EA6] dark:border-[#8AB4F8] dark:bg-[#1E314D] dark:text-[#E8F0FE]'
                      : 'border-[#DADCE0] bg-transparent text-[#3C4043] hover:bg-[#F1F3F4] dark:border-[#3C4043] dark:text-[#BDC1C6] dark:hover:bg-[#2D2E32]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="h-2 w-2 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: spec.accentHex }}
                    />
                    <span className="truncate text-[11px] font-medium">{spec.label}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[9.5px] opacity-75">
                    {spec.baryonSymbol}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Subtasks */}
        <div>
          <div className="flex gap-1.5">
            <input
              id="subtask-draft-input"
              aria-label="Add subtask"
              type="text"
              maxLength={100}
              value={subtaskDraft}
              onChange={(e) => setSubtaskDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSubtask();
                }
              }}
              placeholder="Add subtask (optional)…"
              className="flex-1 rounded-md border border-[#DADCE0] bg-[#F8F9FA] px-2.5 py-1.5 text-xs text-[#202124] placeholder:text-[#80868B] focus:border-[#1A73E8] focus:bg-white focus:outline-none dark:border-[#3C4043] dark:bg-[#131416] dark:text-[#E8EAED] dark:focus:border-[#8AB4F8] dark:focus:bg-[#18191C]"
            />
            <button
              type="button"
              onClick={handleAddSubtask}
              aria-label="Add subtask"
              className="inline-flex h-8 items-center gap-1 rounded-md bg-[#E8F0FE] px-2.5 text-xs font-medium text-[#174EA6] transition-colors hover:bg-[#D2E3FC] dark:bg-[#1E314D] dark:text-[#8AB4F8] dark:hover:bg-[#253C5E]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {subtasks.length > 0 && (
            <ul className="kinetic-scroll mt-1.5 max-h-36 divide-y divide-[#E8EAED] overflow-y-auto rounded-md border border-[#DADCE0] px-2 dark:divide-[#2D2E32] dark:border-[#3C4043]">
              {subtasks.map((item, idx) => {
                const quark = getSubtaskQuark(idx);
                return (
                  <li
                    key={`${item.id ?? item.label}-${idx}`}
                    className="flex items-center justify-between gap-2 py-1 text-xs text-[#202124] dark:text-[#E8EAED]"
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        title={`${quark.name} quark`}
                        className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded bg-[#F1F3F4] px-1 font-mono text-[9.5px] font-bold text-[#3C4043] dark:bg-[#2D2E32] dark:text-[#BDC1C6]"
                      >
                        {quark.symbol}
                      </span>
                      <span className={`truncate ${item.isDone ? 'text-[#80868B] line-through' : ''}`}>
                        {item.label}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSubtask(idx)}
                      aria-label={`Remove subtask ${item.label}`}
                      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#5F6368] hover:bg-[#FCE8E6] hover:text-[#D93025] dark:text-[#9AA0A6] dark:hover:bg-[#3C1E1C] dark:hover:text-[#F28B82]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {validationError && (
          <p role="alert" className="text-xs text-[#D93025] dark:text-[#F28B82]">
            {validationError}
          </p>
        )}

        {/* Footer actions */}
        <div className="flex items-center justify-end gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-md px-2.5 text-xs font-medium text-[#5F6368] transition-colors hover:bg-[#F1F3F4] dark:text-[#9AA0A6] dark:hover:bg-[#2D2E32]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-8 rounded-md bg-[#1A73E8] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#1557B0] disabled:opacity-55"
          >
            {submitting
              ? 'Saving…'
              : isEditMode
                ? 'Save changes'
                : 'Add task'}
          </button>
        </div>
      </form>
    </div>
  );
}
