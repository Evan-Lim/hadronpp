export type TaskMaterial =
  | 'steel'
  | 'stone'
  | 'wood'
  | 'ceramic'
  | 'glass'
  | 'terracotta';

export type TaskStatus = 'active' | 'completed';
export type TaskFilter = 'all' | TaskMaterial;

export interface SubtaskItem {
  id: string;
  taskId: string;
  label: string;
  isDone: boolean;
  positionIndex: number;
}

export interface TaskItem {
  id: string;
  title: string;
  material: TaskMaterial;
  effortMinutes: number;
  damageLevel: number;
  status: TaskStatus;
  posX: number | null;
  posY: number | null;
  angle: number;
  createdAt: string;
  completedAt: string | null;
  subtasks: SubtaskItem[];
}

export interface CreateTaskInput {
  title: string;
  material: TaskMaterial;
  effortMinutes: number;
  subtasks: string[];
}

export interface UpdateTaskInput {
  title: string;
  material: TaskMaterial;
  effortMinutes: number;
  subtasks: Array<{ id?: string; label: string; isDone?: boolean }>;
}
