import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Plus, X } from 'lucide-react';
import { auth, logOut, signInWithGoogle } from './lib/firebase.ts';
import { audioEngine } from './lib/audio.ts';
import {
  IS_STATIC_BUILD,
  addSubtaskRecord,
  createTaskRecord,
  deleteTaskRecord,
  fetchAllTasks,
  getDismissedShardIds,
  markShardDismissed,
  setTaskStatusRecord,
  toggleSubtaskRecord,
  unmarkShardDismissed,
  updateDamageRecord,
  updateTaskDetailsRecord,
  updateTaskLayoutRecord,
} from './lib/db.ts';
import { KineticPhysicsWorld, type CanvasContextTarget } from './physics/engine.ts';
import { renderPhysicsScene } from './physics/renderer.ts';
import {
  IDLE_REACTION,
  ParticleGameController,
  renderParticleGame,
  type ParticleGameHudState,
} from './physics/particleGame.ts';
import {
  MATERIAL_SPECS,
  filterActiveTasks,
  formatWeightDuration,
  getActiveWeightMinutes,
} from './physics/math.ts';
import type { CreateTaskInput, TaskFilter, TaskItem, UpdateTaskInput } from './types/task.ts';
import { TopBar } from './components/TopBar.tsx';
import { BottomDock } from './components/BottomDock.tsx';
import { IncineratorZone } from './components/IncineratorZone.tsx';
import { CreateTaskModal } from './components/CreateTaskModal.tsx';
import { TaskInspector } from './components/TaskInspector.tsx';
import { ArchiveDrawer } from './components/ArchiveDrawer.tsx';
import { ContextMenu } from './components/ContextMenu.tsx';
import { FeynmanHud } from './components/FeynmanHud.tsx';

const THEME_STORAGE_KEY = 'kinetic_theme_mode';

export default function App() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [contextTarget, setContextTarget] = useState<CanvasContextTarget | null>(null);
  const [shardGroupCount, setShardGroupCount] = useState(0);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
  });
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(IS_STATIC_BUILD);
  const [authBusy, setAuthBusy] = useState(false);
  const [incineratorState, setIncineratorState] = useState<{ active: boolean; inside: boolean }>({
    active: false,
    inside: false,
  });
  const [particleHud, setParticleHud] = useState<ParticleGameHudState>({
    active: false,
    paused: false,
    playerSpecies: 'e-',
    playerSymbol: 'e⁻',
    playerName: 'Electron',
    score: 0,
    highScore: 0,
    combo: 0,
    altitudeMultiplier: 1,
    photonCharge: 1,
    decayProgress: null,
    lastReaction: IDLE_REACTION,
    reactionCount: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<KineticPhysicsWorld | null>(null);
  const particleGameRef = useRef<ParticleGameController | null>(null);
  const isDarkRef = useRef(isDark);
  const spawnTimersRef = useRef<number[]>([]);
  const incineratorPrevRef = useRef({ active: false, inside: false });

  useEffect(() => {
    isDarkRef.current = isDark;
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  useEffect(() => {
    if (IS_STATIC_BUILD) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const clearPendingSpawns = useCallback(() => {
    for (const id of spawnTimersRef.current) {
      window.clearTimeout(id);
    }
    spawnTimersRef.current = [];
  }, []);

  const syncWorldWithTasks = useCallback(
    (items: TaskItem[]) => {
      const world = worldRef.current;
      if (!world) return;
      clearPendingSpawns();

      for (const existingId of Array.from(world.clusters.keys())) {
        world.removeTask(existingId);
      }
      for (const existingShardId of Array.from(world.completedShards.keys())) {
        world.removeCompletedShardsSilently(existingShardId);
      }

      const activeItems = items.filter((t) => t.status === 'active');
      activeItems.forEach((task, idx) => {
        if (task.posX !== null && task.posY !== null) {
          worldRef.current?.spawnTask(task, idx);
        } else {
          const timer = window.setTimeout(() => {
            worldRef.current?.spawnTask(task, idx);
          }, idx * 100);
          spawnTimersRef.current.push(timer);
        }
      });

      // Restore persistent completed rubble pieces for completed tasks not dismissed via right-click
      const dismissed = getDismissedShardIds();
      const visibleCompleted = items.filter((t) => t.status === 'completed' && !dismissed.has(t.id));
      visibleCompleted.forEach((task, idx) => {
        world.spawnRestoredCompletedShards(task, idx);
      });
      setShardGroupCount(world.completedShards.size);
    },
    [clearPendingSpawns],
  );

  const handleTaskCompletedFromPhysics = useCallback((taskId: string) => {
    unmarkShardDismissed(taskId);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, status: 'completed', completedAt: new Date().toISOString() }
          : t,
      ),
    );
    setSelectedTaskId((curr) => (curr === taskId ? null : curr));
    setShardGroupCount(worldRef.current?.completedShards.size ?? 0);
    void setTaskStatusRecord(taskId, 'completed').catch((err) => {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to save completion.');
    });
  }, []);

  const handleDamageFromPhysics = useCallback((taskId: string, damageLevel: number) => {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, damageLevel } : t)));
    void updateDamageRecord(taskId, damageLevel).catch(() => {});
  }, []);

  const handleLayoutFromPhysics = useCallback(
    (taskId: string, posX: number, posY: number, angle: number) => {
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, posX, posY, angle } : t)),
      );
      void updateTaskLayoutRecord(taskId, posX, posY, angle).catch(() => {});
    },
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const world = new KineticPhysicsWorld(window.innerWidth, window.innerHeight, {
      onTaskClick: (taskId) => {
        setContextTarget(null);
        setSelectedTaskId(taskId);
        setListOpen(false);
        setPopoverOpen(false);
        setEditingTaskId(null);
      },
      onContextMenu: (target) => {
        setContextTarget(target);
        setPopoverOpen(false);
        setEditingTaskId(null);
        setListOpen(false);
      },
      onTaskIncinerated: (taskId) => {
        handleTaskCompletedFromPhysics(taskId);
      },
      onShardCountChange: (groupCount) => {
        setShardGroupCount(groupCount);
      },
      onDamageChange: (taskId, damageLevel) => {
        handleDamageFromPhysics(taskId, damageLevel);
      },
      onLayoutChange: (taskId, posX, posY, angle) => {
        handleLayoutFromPhysics(taskId, posX, posY, angle);
      },
      onIncineratorProximity: (proximity, inside, isDragging) => {
        const active = isDragging && proximity > 0.15;
        const prev = incineratorPrevRef.current;
        if (prev.active !== active || prev.inside !== inside) {
          incineratorPrevRef.current = { active, inside };
          setIncineratorState({ active, inside });
        }
      },
      onHoverChange: (hovered) => {
        if (canvasRef.current) {
          canvasRef.current.style.cursor = hovered ? 'grab' : 'default';
        }
      },
    });

    world.attachCanvas(canvas);
    worldRef.current = world;

    const particleGame = new ParticleGameController((nextHud) => {
      setParticleHud(nextHud);
    });
    particleGameRef.current = particleGame;

    const updateCanvasSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      world.resize(w, h);
    };

    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = now - lastTime;
      lastTime = now;
      world.step(dt);
      if (particleGame.active) {
        particleGame.step(dt, world);
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        renderPhysicsScene(ctx, world, isDarkRef.current);
        if (particleGame.active) {
          renderParticleGame(ctx, particleGame, isDarkRef.current);
        }
      }
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      clearPendingSpawns();
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateCanvasSize);
      particleGame.stop();
      particleGameRef.current = null;
      world.destroy();
      worldRef.current = null;
    };
  }, [
    clearPendingSpawns,
    handleDamageFromPhysics,
    handleLayoutFromPhysics,
    handleTaskCompletedFromPhysics,
  ]);

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setErrorBanner(null);
      try {
        const { tasks: loaded } = await fetchAllTasks();
        if (cancelled) return;
        setTasks(loaded);
        syncWorldWithTasks(loaded);
      } catch (err) {
        if (cancelled) return;
        setErrorBanner(err instanceof Error ? err.message : 'Unable to load workspace tasks.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [authReady, user?.uid, syncWorldWithTasks]);

  useEffect(() => {
    if (worldRef.current) {
      worldRef.current.activeFilter = filter;
    }
  }, [filter]);

  useEffect(() => {
    if (worldRef.current) {
      worldRef.current.selectedTaskId = selectedTaskId;
    }
  }, [selectedTaskId]);

  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPopoverOpen(false);
        setEditingTaskId(null);
        setContextTarget(null);
        setArchiveOpen(false);
        setSelectedTaskId(null);
        setListOpen(false);
        if (particleGameRef.current?.active) {
          particleGameRef.current.stop();
        }
        return;
      }

      const game = particleGameRef.current;
      if (!game || !game.active || isTypingTarget(e.target)) return;

      if (e.code === 'KeyP') {
        e.preventDefault();
        if (!e.repeat) game.togglePause();
        return;
      }

      if (game.paused) return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        game.input.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        game.input.right = true;
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!e.repeat) game.input.jumpPressed = true;
        game.input.jumpHeld = true;
      } else if (
        e.code === 'KeyE' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight' ||
        e.code === 'KeyJ'
      ) {
        e.preventDefault();
        if (!e.repeat) game.input.emitPressed = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const game = particleGameRef.current;
      if (!game) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        game.input.left = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        game.input.right = false;
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        game.input.jumpHeld = false;
      }
    };

    const clearHeld = () => {
      particleGameRef.current?.clearInputs();
    };

    const onVisibility = () => {
      if (document.hidden) clearHeld();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeld);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeld);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      audioEngine.setMuted(next);
      return next;
    });
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    setErrorBanner(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setErrorBanner('Google sign-in did not complete. Continuing with local workspace.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await logOut();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCreateTask = async (input: CreateTaskInput) => {
    const created = await createTaskRecord(input);
    setTasks((prev) => [created, ...prev]);
    worldRef.current?.spawnTask(created, 0);
  };

  const handleUpdateTask = async (taskId: string, input: UpdateTaskInput) => {
    const updated = await updateTaskDetailsRecord(taskId, input);
    setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    if (updated.status === 'active') {
      worldRef.current?.respawnTask(updated);
    }
  };

  const handleStartEditTask = (taskId: string) => {
    setEditingTaskId(taskId);
    setPopoverOpen(true);
    setSelectedTaskId(null);
    setListOpen(false);
    setContextTarget(null);
  };

  const handleToggleSubtask = (taskId: string, subtaskId: string, nextDone: boolean) => {
    let updatedTask: TaskItem | null = null;
    setTasks((prev) =>
      prev.map((task) => {
        if (task.id !== taskId) return task;
        const nextTask: TaskItem = {
          ...task,
          subtasks: task.subtasks.map((s) => (s.id === subtaskId ? { ...s, isDone: nextDone } : s)),
        };
        updatedTask = nextTask;
        return nextTask;
      }),
    );

    if (nextDone) {
      worldRef.current?.snapSubtask(taskId, subtaskId);
    } else if (updatedTask) {
      worldRef.current?.removeCompletedShardsSilently(`${taskId}:sub:${subtaskId}`);
      setShardGroupCount(worldRef.current?.completedShards.size ?? 0);
      worldRef.current?.respawnTask(updatedTask);
    }

    void toggleSubtaskRecord(taskId, subtaskId, nextDone).catch((err) => {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to update subtask.');
    });
  };

  const handleAddSubtask = async (taskId: string, label: string) => {
    const created = await addSubtaskRecord(taskId, label);
    let updatedTask: TaskItem | null = null;
    setTasks((prev) =>
      prev.map((task) => {
        if (task.id !== taskId) return task;
        const nextTask: TaskItem = {
          ...task,
          subtasks: [...task.subtasks, created],
        };
        updatedTask = nextTask;
        return nextTask;
      }),
    );
    if (updatedTask) {
      worldRef.current?.respawnTask(updatedTask);
    }
  };

  const handleCompleteTask = (taskId: string) => {
    if (worldRef.current?.clusters.has(taskId)) {
      worldRef.current.completeAndShatterTask(taskId);
    } else {
      handleTaskCompletedFromPhysics(taskId);
    }
  };

  const handleDismissShards = (groupId: string) => {
    if (!groupId.includes(':sub:')) {
      markShardDismissed(groupId);
    }
    worldRef.current?.dissolveCompletedShards(groupId);
    setShardGroupCount(worldRef.current?.completedShards.size ?? 0);
  };

  const handleDismissAllShards = () => {
    const ids = worldRef.current?.dissolveAllCompletedShards() ?? [];
    for (const id of ids) {
      markShardDismissed(id);
    }
    setShardGroupCount(0);
  };

  const handleRestoreTask = async (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;
    unmarkShardDismissed(taskId);
    worldRef.current?.removeAllShardsForTask(taskId);
    setShardGroupCount(worldRef.current?.completedShards.size ?? 0);

    const restored: TaskItem = { ...target, status: 'active', completedAt: null, damageLevel: 0 };
    setTasks((prev) => prev.map((t) => (t.id === taskId ? restored : t)));
    worldRef.current?.spawnTask(restored, 0);
    try {
      await setTaskStatusRecord(taskId, 'active');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to restore task.');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    worldRef.current?.removeTask(taskId);
    worldRef.current?.removeAllShardsForTask(taskId);
    markShardDismissed(taskId);
    setShardGroupCount(worldRef.current?.completedShards.size ?? 0);

    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    setSelectedTaskId((curr) => (curr === taskId ? null : curr));
    setEditingTaskId((curr) => (curr === taskId ? null : curr));
    try {
      await deleteTaskRecord(taskId);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to delete task.');
    }
  };

  const handleToggleParticleMode = () => {
    const game = particleGameRef.current;
    const world = worldRef.current;
    if (!game || !world) return;
    audioEngine.unlock();
    if (game.active) {
      game.stop();
    } else {
      setPopoverOpen(false);
      setEditingTaskId(null);
      setSelectedTaskId(null);
      setListOpen(false);
      setContextTarget(null);
      setArchiveOpen(false);
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      game.start(world);
    }
  };

  const activeTasks = useMemo(() => tasks.filter((t) => t.status === 'active'), [tasks]);
  const filteredActiveTasks = useMemo(() => filterActiveTasks(tasks, filter), [tasks, filter]);
  const completedTasks = useMemo(() => tasks.filter((t) => t.status === 'completed'), [tasks]);
  const activeWeightMinutes = useMemo(() => getActiveWeightMinutes(tasks), [tasks]);
  const selectedTask = useMemo(
    () => activeTasks.find((t) => t.id === selectedTaskId) ?? null,
    [activeTasks, selectedTaskId],
  );
  const editingTask = useMemo(
    () => tasks.find((t) => t.id === editingTaskId) ?? null,
    [tasks, editingTaskId],
  );

  return (
    <main
      className="relative h-screen w-screen overflow-hidden select-none"
      data-active-count={activeTasks.length}
      data-completed-count={completedTasks.length}
      data-shard-groups={shardGroupCount}
      data-filter={filter}
      data-particle-mode={particleHud.active ? 'on' : 'off'}
      data-particle-paused={particleHud.paused ? 'true' : 'false'}
      data-particle-score={particleHud.score}
    >
      {/* Full-Viewport Physics Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="physics-canvas"
        aria-label="hadron++ 2D physics task playground"
        className="block h-full w-full touch-none"
      />

      {/* Compact Top Bar */}
      <TopBar
        activeWeightMinutes={activeWeightMinutes}
        activeCount={activeTasks.length}
        completedCount={completedTasks.length}
        muted={muted}
        isDark={isDark}
        userEmail={user?.email ?? null}
        authBusy={authBusy}
        onToggleMute={handleToggleMute}
        onToggleTheme={() => setIsDark((d) => !d)}
        onOpenArchive={() => {
          setArchiveOpen(true);
          setSelectedTaskId(null);
          setPopoverOpen(false);
          setEditingTaskId(null);
          setListOpen(false);
          setContextTarget(null);
        }}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      {/* Corner ++ Button — Launches Electron (e⁻) Particle Platformer & Feynman Mode */}
      <button
        type="button"
        data-testid="particle-mode-toggle"
        aria-pressed={particleHud.active}
        aria-label={
          particleHud.active
            ? 'Exit ++ electron particle platformer'
            : 'Launch ++ electron particle platformer'
        }
        title="Toggle ++ Electron (e⁻) Particle Platformer"
        onClick={handleToggleParticleMode}
        className={`fixed top-[62px] right-2.5 z-30 inline-flex h-9 min-w-[44px] items-center justify-center rounded-lg border px-2.5 text-sm font-bold tracking-[-0.03em] shadow-[0_2px_10px_rgba(32,33,36,0.12)] transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1A73E8] sm:top-3 sm:right-3 ${
          particleHud.active
            ? 'border-[#1A73E8] bg-[#1A73E8] text-white shadow-[0_0_0_3px_rgba(26,115,232,0.22)] hover:bg-[#1557B0]'
            : 'border-[#DADCE0] bg-white text-[#1A73E8] hover:border-[#1A73E8] hover:bg-[#E8F0FE] dark:border-[#3C4043] dark:bg-[#1E1F22] dark:text-[#8AB4F8] dark:hover:border-[#8AB4F8] dark:hover:bg-[#1E314D]'
        }`}
      >
        ++
      </button>

      {/* Live Feynman Diagram & Electron Platformer HUD */}
      <FeynmanHud
        hud={particleHud}
        onExit={() => particleGameRef.current?.stop()}
        onTogglePause={() => particleGameRef.current?.togglePause()}
        onTouchMoveLeft={(down) => {
          if (particleGameRef.current && !particleGameRef.current.paused) {
            particleGameRef.current.input.left = down;
          }
        }}
        onTouchMoveRight={(down) => {
          if (particleGameRef.current && !particleGameRef.current.paused) {
            particleGameRef.current.input.right = down;
          }
        }}
        onTouchJump={(down) => {
          if (!particleGameRef.current || particleGameRef.current.paused) return;
          if (down) particleGameRef.current.input.jumpPressed = true;
          particleGameRef.current.input.jumpHeld = down;
        }}
        onTouchEmit={() => {
          if (particleGameRef.current && !particleGameRef.current.paused) {
            particleGameRef.current.input.emitPressed = true;
          }
        }}
      />

      {/* Error Banner */}
      {errorBanner && (
        <div
          role="alert"
          className="fixed top-16 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2.5 rounded-md border border-[#F6AEA9] bg-white px-3 py-2 text-xs text-[#A50E0E] shadow-md dark:border-[#662622] dark:bg-[#1E1F22] dark:text-[#F6AEA9]"
        >
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            aria-label="Dismiss error message"
            className="rounded-md p-0.5 hover:bg-[#F1F3F4] dark:hover:bg-[#2D2E32]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Clean Empty Canvas State (zero example tasks) */}
      {!loading &&
        activeTasks.length === 0 &&
        shardGroupCount === 0 &&
        !popoverOpen &&
        !particleHud.active && (
          <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center px-4">
            <div className="pointer-events-auto max-w-xs text-center">
              <h2 className="text-base font-semibold tracking-[-0.02em] text-[#202124] dark:text-[#E8EAED]">
                Empty hadron++ workspace
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#5F6368] dark:text-[#9AA0A6]">
                Press Δ⁺⁺ to create your first task, or tap ++ in the corner to spawn e⁻.
              </p>
              <button
                type="button"
                data-create-trigger="true"
                onClick={() => {
                  setEditingTaskId(null);
                  setPopoverOpen(true);
                }}
                className="mt-3.5 inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1A73E8] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#1557B0]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add first task (Δ⁺⁺)</span>
              </button>
            </div>
          </div>
        )}

      {/* Compact Active Tasks Quick List */}
      {listOpen && (
        <aside
          aria-label="Active tasks quick picker"
          className="fixed bottom-16 left-1/2 z-30 w-[calc(100vw-1.5rem)] max-w-sm -translate-x-1/2 rounded-lg border border-[#DADCE0] bg-white p-3 shadow-[0_12px_32px_rgba(32,33,36,0.14)] dark:border-[#3C4043] dark:bg-[#1E1F22] dark:shadow-[0_12px_32px_rgba(0,0,0,0.48)]"
        >
          <div className="flex items-center justify-between px-1 pb-1.5">
            <h2 className="text-xs font-semibold text-[#5F6368] dark:text-[#9AA0A6]">
              Active tasks ({filteredActiveTasks.length})
            </h2>
            <button
              type="button"
              onClick={() => setListOpen(false)}
              aria-label="Close active tasks list"
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#5F6368] hover:bg-[#F1F3F4] dark:text-[#9AA0A6] dark:hover:bg-[#2D2E32]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {filteredActiveTasks.length === 0 ? (
            <p className="px-1 py-3 text-center text-xs text-[#5F6368] dark:text-[#9AA0A6]">
              No active tasks match this filter.
            </p>
          ) : (
            <ul className="kinetic-scroll max-h-56 divide-y divide-[#E8EAED] overflow-y-auto dark:divide-[#2D2E32]">
              {filteredActiveTasks.map((task) => {
                const remaining = task.subtasks.filter((s) => !s.isDone).length;
                return (
                  <li key={task.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTaskId(task.id);
                        setListOpen(false);
                      }}
                      className="flex w-full items-center justify-between gap-2.5 rounded-md px-2 py-2 text-left transition-colors hover:bg-[#F1F3F4] dark:hover:bg-[#2D2E32]"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-[2px]"
                          style={{ backgroundColor: MATERIAL_SPECS[task.material].accentHex }}
                        />
                        <span className="truncate text-xs font-medium text-[#202124] dark:text-[#E8EAED]">
                          {task.title}
                        </span>
                      </span>
                      <span className="shrink-0 text-[11px] text-[#5F6368] tabular-nums dark:text-[#9AA0A6]">
                        {MATERIAL_SPECS[task.material].label} ·{' '}
                        {formatWeightDuration(task.effortMinutes)}
                        {task.subtasks.length > 0 ? ` · ${remaining}/${task.subtasks.length}` : ''}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      )}

      {/* Recessed Bottom-Right Completion Drop Zone */}
      <IncineratorZone active={incineratorState.active} inside={incineratorState.inside} />

      {/* Compact Bottom Dock */}
      <BottomDock
        filter={filter}
        isListOpen={listOpen}
        onFilterChange={setFilter}
        onOpenCreate={() => {
          setContextTarget(null);
          setSelectedTaskId(null);
          setListOpen(false);
          if (popoverOpen && !editingTaskId) {
            setPopoverOpen(false);
          } else {
            setEditingTaskId(null);
            setPopoverOpen(true);
          }
        }}
        onToggleList={() => {
          setListOpen((v) => !v);
          setSelectedTaskId(null);
          setPopoverOpen(false);
          setEditingTaskId(null);
          setContextTarget(null);
        }}
      />

      {/* Minimal Anchored Popover (Create + Right-Click Edit) */}
      <CreateTaskModal
        open={popoverOpen}
        editingTask={editingTask}
        onClose={() => {
          setPopoverOpen(false);
          setEditingTaskId(null);
        }}
        onCreate={handleCreateTask}
        onUpdate={handleUpdateTask}
      />

      {/* Right-Click Context Menu */}
      <ContextMenu
        target={contextTarget}
        totalShardGroups={shardGroupCount}
        onClose={() => setContextTarget(null)}
        onEditTask={handleStartEditTask}
        onInspectTask={(taskId) => {
          setSelectedTaskId(taskId);
          setPopoverOpen(false);
          setEditingTaskId(null);
        }}
        onCompleteTask={handleCompleteTask}
        onDeleteTask={handleDeleteTask}
        onDismissShards={handleDismissShards}
        onDismissAllShards={handleDismissAllShards}
        onRestoreTask={handleRestoreTask}
      />

      {/* Task Inspector Sheet */}
      <TaskInspector
        task={selectedTask}
        onClose={() => setSelectedTaskId(null)}
        onEditTask={handleStartEditTask}
        onToggleSubtask={handleToggleSubtask}
        onAddSubtask={handleAddSubtask}
        onCompleteTask={handleCompleteTask}
        onDeleteTask={handleDeleteTask}
      />

      {/* Completed Archive Drawer */}
      <ArchiveDrawer
        open={archiveOpen}
        completedTasks={completedTasks}
        onClose={() => setArchiveOpen(false)}
        onRestore={handleRestoreTask}
        onDelete={handleDeleteTask}
      />
    </main>
  );
}
