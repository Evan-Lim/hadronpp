import { auth, authFetch } from './firebase.ts';
import type { CreateTaskInput, SubtaskItem, TaskItem, UpdateTaskInput } from '../types/task.ts';

const LOCAL_STORAGE_KEY = 'kinetic_workspace_tasks_v2';
const DISMISSED_SHARDS_KEY = 'kinetic_dismissed_shards_v1';

export const IS_STATIC_BUILD = import.meta.env.VITE_STATIC_BUILD === 'true';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function readLocalTasks(): TaskItem[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TaskItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalTasks(tasks: TaskItem[]) {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // Ignore storage quota errors
  }
}

export function getDismissedShardIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(DISMISSED_SHARDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as string[];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

export function markShardDismissed(taskId: string) {
  try {
    const set = getDismissedShardIds();
    set.add(taskId);
    window.localStorage.setItem(DISMISSED_SHARDS_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // Ignore
  }
}

export function unmarkShardDismissed(taskId: string) {
  try {
    const set = getDismissedShardIds();
    if (set.delete(taskId)) {
      window.localStorage.setItem(DISMISSED_SHARDS_KEY, JSON.stringify(Array.from(set)));
    }
  } catch {
    // Ignore
  }
}

function isCloudSignedIn(): boolean {
  if (IS_STATIC_BUILD) return false;
  return Boolean(auth.currentUser);
}

export async function fetchAllTasks(): Promise<{ tasks: TaskItem[]; source: 'cloud' | 'local' }> {
  if (isCloudSignedIn()) {
    try {
      const res = await authFetch('/api/tasks');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as { tasks: TaskItem[] };
        return { tasks: data.tasks, source: 'cloud' };
      }
    } catch {
      // Fall back seamlessly to local storage when static/offline
    }
  }

  return { tasks: readLocalTasks(), source: 'local' };
}

export async function createTaskRecord(input: CreateTaskInput): Promise<TaskItem> {
  const safeMinutes = Math.max(5, Math.min(1440, Math.round(input.effortMinutes || 60)));

  if (isCloudSignedIn()) {
    const res = await authFetch('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ ...input, effortMinutes: safeMinutes }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || 'Failed to save task.');
    }
    const data = (await res.json()) as { task: TaskItem };
    return data.task;
  }

  const taskId = createId();
  const created: TaskItem = {
    id: taskId,
    title: input.title.trim(),
    material: input.material,
    effortMinutes: safeMinutes,
    damageLevel: 0,
    status: 'active',
    posX: null,
    posY: null,
    angle: 0,
    createdAt: new Date().toISOString(),
    completedAt: null,
    subtasks: input.subtasks
      .map((s) => s.trim())
      .filter(Boolean)
      .map((label, idx) => ({
        id: createId(),
        taskId,
        label,
        isDone: false,
        positionIndex: idx,
      })),
  };

  const current = readLocalTasks();
  writeLocalTasks([created, ...current]);
  return created;
}

export async function updateTaskDetailsRecord(
  taskId: string,
  input: UpdateTaskInput,
): Promise<TaskItem> {
  const safeMinutes = Math.max(5, Math.min(1440, Math.round(input.effortMinutes || 60)));

  if (isCloudSignedIn()) {
    const res = await authFetch(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PUT',
      body: JSON.stringify({ ...input, effortMinutes: safeMinutes }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || 'Failed to save task changes.');
    }
    const data = (await res.json()) as { task: TaskItem };
    return data.task;
  }

  const current = readLocalTasks();
  let updatedTask: TaskItem | null = null;
  const next = current.map((task) => {
    if (task.id !== taskId) return task;
    const cleanSubtasks: SubtaskItem[] = input.subtasks
      .map((s) => ({ ...s, label: s.label.trim() }))
      .filter((s) => s.label.length > 0)
      .map((s, idx) => ({
        id: s.id || createId(),
        taskId,
        label: s.label,
        isDone: Boolean(s.isDone),
        positionIndex: idx,
      }));
    updatedTask = {
      ...task,
      title: input.title.trim(),
      material: input.material,
      effortMinutes: safeMinutes,
      subtasks: cleanSubtasks,
    };
    return updatedTask;
  });

  writeLocalTasks(next);
  if (!updatedTask) {
    throw new Error('Task not found.');
  }
  return updatedTask;
}

export async function toggleSubtaskRecord(
  taskId: string,
  subtaskId: string,
  isDone: boolean,
): Promise<void> {
  if (isCloudSignedIn()) {
    const res = await authFetch(`/api/subtasks/${encodeURIComponent(subtaskId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isDone }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || 'Failed to update subtask.');
    }
    return;
  }

  const tasks = readLocalTasks().map((task) => {
    if (task.id !== taskId) return task;
    return {
      ...task,
      subtasks: task.subtasks.map((st) => (st.id === subtaskId ? { ...st, isDone } : st)),
    };
  });
  writeLocalTasks(tasks);
}

export async function addSubtaskRecord(taskId: string, label: string): Promise<SubtaskItem> {
  if (isCloudSignedIn()) {
    const res = await authFetch(`/api/tasks/${encodeURIComponent(taskId)}/subtasks`, {
      method: 'POST',
      body: JSON.stringify({ label }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || 'Failed to add subtask.');
    }
    const data = (await res.json()) as { subtask: SubtaskItem };
    return data.subtask;
  }

  const tasks = readLocalTasks();
  const target = tasks.find((t) => t.id === taskId);
  const nextIndex = target ? target.subtasks.length : 0;
  const created: SubtaskItem = {
    id: createId(),
    taskId,
    label: label.trim(),
    isDone: false,
    positionIndex: nextIndex,
  };

  const updated = tasks.map((task) =>
    task.id === taskId ? { ...task, subtasks: [...task.subtasks, created] } : task,
  );
  writeLocalTasks(updated);
  return created;
}

export async function updateDamageRecord(taskId: string, damageLevel: number): Promise<void> {
  const clamped = Math.max(0, Math.min(1, Number(damageLevel.toFixed(3))));
  if (isCloudSignedIn()) {
    await authFetch(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ damageLevel: clamped }),
    }).catch(() => {});
    return;
  }

  const tasks = readLocalTasks().map((task) =>
    task.id === taskId ? { ...task, damageLevel: clamped } : task,
  );
  writeLocalTasks(tasks);
}

export async function updateTaskLayoutRecord(
  taskId: string,
  posX: number,
  posY: number,
  angle: number,
): Promise<void> {
  const cleanX = Math.round(posX * 10) / 10;
  const cleanY = Math.round(posY * 10) / 10;
  const cleanAngle = Math.round(angle * 1000) / 1000;

  if (isCloudSignedIn()) {
    await authFetch(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ posX: cleanX, posY: cleanY, angle: cleanAngle }),
    }).catch(() => {});
    return;
  }

  const tasks = readLocalTasks().map((task) =>
    task.id === taskId ? { ...task, posX: cleanX, posY: cleanY, angle: cleanAngle } : task,
  );
  writeLocalTasks(tasks);
}

export async function setTaskStatusRecord(
  taskId: string,
  status: 'active' | 'completed',
): Promise<void> {
  if (isCloudSignedIn()) {
    const res = await authFetch(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || 'Failed to update task status.');
    }
    return;
  }

  const now = status === 'completed' ? new Date().toISOString() : null;
  const tasks = readLocalTasks().map((task) =>
    task.id === taskId ? { ...task, status, completedAt: now } : task,
  );
  writeLocalTasks(tasks);
}

export async function deleteTaskRecord(taskId: string): Promise<void> {
  if (isCloudSignedIn()) {
    const res = await authFetch(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || 'Failed to delete task.');
    }
    return;
  }

  const tasks = readLocalTasks().filter((task) => task.id !== taskId);
  writeLocalTasks(tasks);
}
