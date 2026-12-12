import { useEffect, useRef } from 'react';
import {
  CheckCircle2,
  Eraser,
  ListChecks,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { CanvasContextTarget } from '../physics/engine.ts';

interface ContextMenuProps {
  target: CanvasContextTarget | null;
  totalShardGroups: number;
  onClose: () => void;
  onEditTask: (taskId: string) => void;
  onInspectTask: (taskId: string) => void;
  onCompleteTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onDismissShards: (taskId: string) => void;
  onDismissAllShards: () => void;
  onRestoreTask: (taskId: string) => void;
}

export function ContextMenu({
  target,
  totalShardGroups,
  onClose,
  onEditTask,
  onInspectTask,
  onCompleteTask,
  onDeleteTask,
  onDismissShards,
  onDismissAllShards,
  onRestoreTask,
}: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!target) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [target, onClose]);

  if (!target) return null;

  const menuWidth = 208;
  const menuHeight = target.kind === 'task' ? 182 : totalShardGroups > 1 ? 156 : 120;
  const left = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, target.clientX));
  const top = Math.max(8, Math.min(window.innerHeight - menuHeight - 8, target.clientY));

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={
        target.kind === 'task' ? `Actions for ${target.title}` : `Actions for completed pieces`
      }
      style={{ left, top, width: menuWidth }}
      className="fixed z-50 rounded-lg border border-[#DADCE0] bg-white p-1 shadow-[0_8px_24px_rgba(32,33,36,0.18)] dark:border-[#3C4043] dark:bg-[#1E1F22] dark:shadow-[0_10px_28px_rgba(0,0,0,0.55)]"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="truncate border-b border-[#E8EAED] px-2.5 py-1.5 text-[11px] font-medium text-[#5F6368] dark:border-[#2D2E32] dark:text-[#9AA0A6]">
        {target.title}
      </div>

      {target.kind === 'task' ? (
        <div className="mt-1 space-y-0.5">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onEditTask(target.taskId);
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-[#202124] transition-colors hover:bg-[#F1F3F4] dark:text-[#E8EAED] dark:hover:bg-[#2D2E32]"
          >
            <Pencil className="h-3.5 w-3.5 text-[#1A73E8] dark:text-[#8AB4F8]" />
            <span>Edit task</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onInspectTask(target.taskId);
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-[#202124] transition-colors hover:bg-[#F1F3F4] dark:text-[#E8EAED] dark:hover:bg-[#2D2E32]"
          >
            <ListChecks className="h-3.5 w-3.5 text-[#5F6368] dark:text-[#9AA0A6]" />
            <span>Inspect subtasks</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onCompleteTask(target.taskId);
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-[#188038] transition-colors hover:bg-[#E6F4EA] dark:text-[#81C995] dark:hover:bg-[#1B3324]"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Complete & break apart</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDeleteTask(target.taskId);
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-[#D93025] transition-colors hover:bg-[#FCE8E6] dark:text-[#F28B82] dark:hover:bg-[#3C1E1C]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete task</span>
          </button>
        </div>
      ) : (
        <div className="mt-1 space-y-0.5">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDismissShards(target.groupId ?? target.taskId);
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-[#D93025] transition-colors hover:bg-[#FCE8E6] dark:text-[#F28B82] dark:hover:bg-[#3C1E1C]"
          >
            <Eraser className="h-3.5 w-3.5" />
            <span>Make disappear</span>
          </button>

          {!target.isSubtaskShard && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onRestoreTask(target.taskId);
                onClose();
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-[#202124] transition-colors hover:bg-[#F1F3F4] dark:text-[#E8EAED] dark:hover:bg-[#2D2E32]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#1A73E8] dark:text-[#8AB4F8]" />
              <span>Restore task</span>
            </button>
          )}

          {totalShardGroups > 1 && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onDismissAllShards();
                onClose();
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-[#5F6368] transition-colors hover:bg-[#F1F3F4] dark:text-[#9AA0A6] dark:hover:bg-[#2D2E32]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Clear all pieces</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
