-- Kinetic — PostgreSQL / Supabase Ready Schema
-- Run this directly in Supabase SQL Editor or any PostgreSQL 14+ database.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  material TEXT CHECK (material IN ('steel', 'stone', 'wood', 'ceramic', 'glass', 'terracotta')) DEFAULT 'wood' NOT NULL,
  effort_minutes INT CHECK (effort_minutes >= 5 AND effort_minutes <= 1440) DEFAULT 60 NOT NULL,
  damage_level DOUBLE PRECISION DEFAULT 0.0 NOT NULL,
  status TEXT CHECK (status IN ('active', 'completed')) DEFAULT 'active' NOT NULL,
  pos_x DOUBLE PRECISION,
  pos_y DOUBLE PRECISION,
  angle DOUBLE PRECISION DEFAULT 0.0 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS subtasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  is_done BOOLEAN DEFAULT false NOT NULL,
  position_index INT DEFAULT 0 NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tasks_user_status ON tasks(user_id, status);
CREATE INDEX IF NOT EXISTS idx_subtasks_task_pos ON subtasks(task_id, position_index);
