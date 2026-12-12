import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from './index.ts';
import { subtasks, tasks, users } from './schema.ts';
import type { CreateTaskInput, SubtaskItem, TaskItem, TaskMaterial } from '../types/task.ts';

const VALID_MATERIALS: ReadonlySet<TaskMaterial> = new Set([
  'steel',
  'stone',
  'wood',
  'ceramic',
  'glass',
  'terracotta',
]);

function sanitizeMaterial(material: unknown): TaskMaterial {
  if (typeof material === 'string' && VALID_MATERIALS.has(material as TaskMaterial)) {
    return material as TaskMaterial;
  }
  return 'wood';
}

function sanitizeEffortMinutes(minutes: unknown): number {
  const num = Math.round(Number(minutes));
  if (!Number.isFinite(num)) return 60;
  return Math.max(5, Math.min(1440, num));
}

export async function getOrCreateUser(uid: string, email: string) {
  try {
    const result = await db
      .insert(users)
      .values({ uid, email })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Unable to sync user profile.', { cause: error });
  }
}

export async function listTasksForUser(userId: number): Promise<TaskItem[]> {
  try {
    const taskRows = await db
      .select()
      .from(tasks)
      .where(eq(tasks.userId, userId))
      .orderBy(desc(tasks.createdAt));

    if (taskRows.length === 0) {
      return [];
    }

    const taskIds = taskRows.map((t) => t.id);
    const subtaskRows = await db
      .select()
      .from(subtasks)
      .where(inArray(subtasks.taskId, taskIds))
      .orderBy(asc(subtasks.positionIndex));

    const subtasksByTask = new Map<string, SubtaskItem[]>();
    for (const row of subtaskRows) {
      const list = subtasksByTask.get(row.taskId) ?? [];
      list.push({
        id: row.id,
        taskId: row.taskId,
        label: row.label,
        isDone: row.isDone,
        positionIndex: row.positionIndex,
      });
      subtasksByTask.set(row.taskId, list);
    }

    return taskRows.map((row) => ({
      id: row.id,
      title: row.title,
      material: sanitizeMaterial(row.material),
      effortMinutes: sanitizeEffortMinutes(row.effortMinutes),
      damageLevel: Number(row.damageLevel ?? 0),
      status: row.status === 'completed' ? 'completed' : 'active',
      posX: typeof row.posX === 'number' && Number.isFinite(row.posX) ? row.posX : null,
      posY: typeof row.posY === 'number' && Number.isFinite(row.posY) ? row.posY : null,
      angle: typeof row.angle === 'number' && Number.isFinite(row.angle) ? row.angle : 0,
      createdAt: row.createdAt.toISOString(),
      completedAt: row.completedAt ? row.completedAt.toISOString() : null,
      subtasks: subtasksByTask.get(row.id) ?? [],
    }));
  } catch (error) {
    console.error('Failed to list tasks:', error);
    throw new Error('Unable to load tasks right now.', { cause: error });
  }
}

export async function createTaskForUser(
  userId: number,
  input: CreateTaskInput,
): Promise<TaskItem> {
  try {
    const title = input.title.trim();
    const material = sanitizeMaterial(input.material);
    const effortMinutes = sanitizeEffortMinutes(input.effortMinutes);

    const [created] = await db
      .insert(tasks)
      .values({
        userId,
        title,
        material,
        effortMinutes,
        damageLevel: 0,
        status: 'active',
        posX: null,
        posY: null,
        angle: 0,
      })
      .returning();

    const cleanSubtasks = (input.subtasks ?? [])
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    let createdSubtasks: SubtaskItem[] = [];
    if (cleanSubtasks.length > 0) {
      const inserted = await db
        .insert(subtasks)
        .values(
          cleanSubtasks.map((label, idx) => ({
            taskId: created.id,
            label,
            isDone: false,
            positionIndex: idx,
          })),
        )
        .returning();

      createdSubtasks = inserted
        .sort((a, b) => a.positionIndex - b.positionIndex)
        .map((row) => ({
          id: row.id,
          taskId: row.taskId,
          label: row.label,
          isDone: row.isDone,
          positionIndex: row.positionIndex,
        }));
    }

    return {
      id: created.id,
      title: created.title,
      material: sanitizeMaterial(created.material),
      effortMinutes: sanitizeEffortMinutes(created.effortMinutes),
      damageLevel: Number(created.damageLevel ?? 0),
      status: created.status === 'completed' ? 'completed' : 'active',
      posX: created.posX ?? null,
      posY: created.posY ?? null,
      angle: Number(created.angle ?? 0),
      createdAt: created.createdAt.toISOString(),
      completedAt: created.completedAt ? created.completedAt.toISOString() : null,
      subtasks: createdSubtasks,
    };
  } catch (error) {
    console.error('Failed to create task:', error);
    throw new Error('Unable to save task right now.', { cause: error });
  }
}

export async function updateTaskForUser(
  userId: number,
  taskId: string,
  patch: {
    status?: 'active' | 'completed';
    damageLevel?: number;
    posX?: number | null;
    posY?: number | null;
    angle?: number;
  },
): Promise<boolean> {
  try {
    const updateValues: {
      status?: 'active' | 'completed';
      completedAt?: Date | null;
      damageLevel?: number;
      posX?: number | null;
      posY?: number | null;
      angle?: number;
    } = {};

    if (patch.status !== undefined) {
      updateValues.status = patch.status;
      updateValues.completedAt = patch.status === 'completed' ? new Date() : null;
    }

    if (typeof patch.damageLevel === 'number' && Number.isFinite(patch.damageLevel)) {
      updateValues.damageLevel = Math.max(0, Math.min(1, patch.damageLevel));
    }

    if (patch.posX === null || (typeof patch.posX === 'number' && Number.isFinite(patch.posX))) {
      updateValues.posX = patch.posX;
    }

    if (patch.posY === null || (typeof patch.posY === 'number' && Number.isFinite(patch.posY))) {
      updateValues.posY = patch.posY;
    }

    if (typeof patch.angle === 'number' && Number.isFinite(patch.angle)) {
      updateValues.angle = patch.angle;
    }

    if (Object.keys(updateValues).length === 0) {
      return true;
    }

    const updated = await db
      .update(tasks)
      .set(updateValues)
      .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
      .returning({ id: tasks.id });

    return updated.length > 0;
  } catch (error) {
    console.error('Failed to update task:', error);
    throw new Error('Unable to update task.', { cause: error });
  }
}

export async function updateTaskDetailsForUser(
  userId: number,
  taskId: string,
  input: {
    title: string;
    material: TaskMaterial;
    effortMinutes: number;
    subtasks: Array<{ id?: string; label: string; isDone?: boolean }>;
  },
): Promise<TaskItem | null> {
  try {
    const title = input.title.trim().slice(0, 140);
    const material = sanitizeMaterial(input.material);
    const effortMinutes = sanitizeEffortMinutes(input.effortMinutes);

    const [updated] = await db
      .update(tasks)
      .set({ title, material, effortMinutes })
      .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
      .returning();

    if (!updated) return null;

    await db.delete(subtasks).where(eq(subtasks.taskId, taskId));

    const cleanSubtasks = (input.subtasks ?? [])
      .map((s) => ({ label: s.label.trim().slice(0, 120), isDone: Boolean(s.isDone) }))
      .filter((s) => s.label.length > 0);

    let nextSubtasks: SubtaskItem[] = [];
    if (cleanSubtasks.length > 0) {
      const inserted = await db
        .insert(subtasks)
        .values(
          cleanSubtasks.map((st, idx) => ({
            taskId,
            label: st.label,
            isDone: st.isDone,
            positionIndex: idx,
          })),
        )
        .returning();

      nextSubtasks = inserted
        .sort((a, b) => a.positionIndex - b.positionIndex)
        .map((row) => ({
          id: row.id,
          taskId: row.taskId,
          label: row.label,
          isDone: row.isDone,
          positionIndex: row.positionIndex,
        }));
    }

    return {
      id: updated.id,
      title: updated.title,
      material: sanitizeMaterial(updated.material),
      effortMinutes: sanitizeEffortMinutes(updated.effortMinutes),
      damageLevel: Number(updated.damageLevel ?? 0),
      status: updated.status === 'completed' ? 'completed' : 'active',
      posX: typeof updated.posX === 'number' && Number.isFinite(updated.posX) ? updated.posX : null,
      posY: typeof updated.posY === 'number' && Number.isFinite(updated.posY) ? updated.posY : null,
      angle: typeof updated.angle === 'number' && Number.isFinite(updated.angle) ? updated.angle : 0,
      createdAt: updated.createdAt.toISOString(),
      completedAt: updated.completedAt ? updated.completedAt.toISOString() : null,
      subtasks: nextSubtasks,
    };
  } catch (error) {
    console.error('Failed to edit task details:', error);
    throw new Error('Unable to save task edits.', { cause: error });
  }
}

export async function addSubtaskForUser(
  userId: number,
  taskId: string,
  label: string,
): Promise<SubtaskItem | null> {
  try {
    const [owned] = await db
      .select({ id: tasks.id })
      .from(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)));

    if (!owned) return null;

    const existing = await db
      .select({ positionIndex: subtasks.positionIndex })
      .from(subtasks)
      .where(eq(subtasks.taskId, taskId));

    const nextIndex = existing.reduce((max, item) => Math.max(max, item.positionIndex + 1), 0);

    const [created] = await db
      .insert(subtasks)
      .values({
        taskId,
        label: label.trim(),
        isDone: false,
        positionIndex: nextIndex,
      })
      .returning();

    return {
      id: created.id,
      taskId: created.taskId,
      label: created.label,
      isDone: created.isDone,
      positionIndex: created.positionIndex,
    };
  } catch (error) {
    console.error('Failed to add subtask:', error);
    throw new Error('Unable to add subtask.', { cause: error });
  }
}

export async function toggleSubtaskForUser(
  userId: number,
  subtaskId: string,
  isDone: boolean,
): Promise<boolean> {
  try {
    const [row] = await db
      .select({
        subtaskId: subtasks.id,
        ownerId: tasks.userId,
      })
      .from(subtasks)
      .innerJoin(tasks, eq(subtasks.taskId, tasks.id))
      .where(eq(subtasks.id, subtaskId));

    if (!row || row.ownerId !== userId) {
      return false;
    }

    await db
      .update(subtasks)
      .set({ isDone })
      .where(eq(subtasks.id, subtaskId));

    return true;
  } catch (error) {
    console.error('Failed to toggle subtask:', error);
    throw new Error('Unable to update subtask.', { cause: error });
  }
}

export async function deleteTaskForUser(userId: number, taskId: string): Promise<boolean> {
  try {
    const deleted = await db
      .delete(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
      .returning({ id: tasks.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Failed to delete task:', error);
    throw new Error('Unable to delete task.', { cause: error });
  }
}
