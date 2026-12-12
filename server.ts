import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  addSubtaskForUser,
  createTaskForUser,
  deleteTaskForUser,
  getOrCreateUser,
  listTasksForUser,
  toggleSubtaskForUser,
  updateTaskDetailsForUser,
  updateTaskForUser,
} from './src/db/tasks.ts';
import type { TaskMaterial } from './src/types/task.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT'] ?? 3000);
const isProd = process.env['NODE_ENV'] === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/tasks', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const items = await listTasksForUser(user.id);
      res.json({ tasks: items });
    } catch (error: unknown) {
      console.error('GET /api/tasks failed:', error);
      const message = error instanceof Error ? error.message : 'Unable to load tasks.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/tasks', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { title, material, effortMinutes, subtasks } = req.body ?? {};
      if (typeof title !== 'string' || title.trim().length === 0) {
        res.status(400).json({ error: 'Task title is required.' });
        return;
      }

      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const created = await createTaskForUser(user.id, {
        title: title.trim().slice(0, 140),
        material: (material as TaskMaterial) ?? 'wood',
        effortMinutes: Number(effortMinutes) || 60,
        subtasks: Array.isArray(subtasks)
          ? subtasks.filter((s): s is string => typeof s === 'string').slice(0, 32)
          : [],
      });

      res.status(201).json({ task: created });
    } catch (error: unknown) {
      console.error('POST /api/tasks failed:', error);
      const message = error instanceof Error ? error.message : 'Unable to create task.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const taskId = String(req.params['id'] ?? '');
      const { status, damageLevel, posX, posY, angle } = req.body ?? {};
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');

      const ok = await updateTaskForUser(user.id, taskId, {
        status: status === 'active' || status === 'completed' ? status : undefined,
        damageLevel: typeof damageLevel === 'number' ? damageLevel : undefined,
        posX: posX === null || typeof posX === 'number' ? posX : undefined,
        posY: posY === null || typeof posY === 'number' ? posY : undefined,
        angle: typeof angle === 'number' ? angle : undefined,
      });

      if (!ok) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }

      res.json({ ok: true });
    } catch (error: unknown) {
      console.error('PATCH /api/tasks/:id failed:', error);
      const message = error instanceof Error ? error.message : 'Unable to update task.';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const taskId = String(req.params['id'] ?? '');
      const { title, material, effortMinutes, subtasks } = req.body ?? {};
      if (typeof title !== 'string' || title.trim().length === 0) {
        res.status(400).json({ error: 'Task title is required.' });
        return;
      }

      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const updated = await updateTaskDetailsForUser(user.id, taskId, {
        title: title.trim().slice(0, 140),
        material: (material as TaskMaterial) ?? 'wood',
        effortMinutes: Number(effortMinutes) || 60,
        subtasks: Array.isArray(subtasks)
          ? subtasks
              .filter(
                (s): s is { id?: string; label: string; isDone?: boolean } =>
                  Boolean(s && typeof s.label === 'string'),
              )
              .slice(0, 32)
          : [],
      });

      if (!updated) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }

      res.json({ task: updated });
    } catch (error: unknown) {
      console.error('PUT /api/tasks/:id failed:', error);
      const message = error instanceof Error ? error.message : 'Unable to save task changes.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const taskId = String(req.params['id'] ?? '');
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const ok = await deleteTaskForUser(user.id, taskId);
      if (!ok) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error: unknown) {
      console.error('DELETE /api/tasks/:id failed:', error);
      const message = error instanceof Error ? error.message : 'Unable to delete task.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/tasks/:id/subtasks', requireAuth, async (req: AuthRequest, res) => {
    try {
      const taskId = String(req.params['id'] ?? '');
      const { label } = req.body ?? {};
      if (typeof label !== 'string' || label.trim().length === 0) {
        res.status(400).json({ error: 'Subtask label is required.' });
        return;
      }

      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const created = await addSubtaskForUser(user.id, taskId, label.trim().slice(0, 120));
      if (!created) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }
      res.status(201).json({ subtask: created });
    } catch (error: unknown) {
      console.error('POST /api/tasks/:id/subtasks failed:', error);
      const message = error instanceof Error ? error.message : 'Unable to add subtask.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/subtasks/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const subtaskId = String(req.params['id'] ?? '');
      const { isDone } = req.body ?? {};
      if (typeof isDone !== 'boolean') {
        res.status(400).json({ error: 'isDone boolean is required.' });
        return;
      }

      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const ok = await toggleSubtaskForUser(user.id, subtaskId, isDone);
      if (!ok) {
        res.status(404).json({ error: 'Subtask not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error: unknown) {
      console.error('PATCH /api/subtasks/:id failed:', error);
      const message = error instanceof Error ? error.message : 'Unable to update subtask.';
      res.status(500).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kinetic server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Kinetic server:', err);
  process.exit(1);
});
