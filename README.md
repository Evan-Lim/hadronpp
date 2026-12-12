# hadron++

A 2D physics-based task management workspace and particle-physics playground built with React, TypeScript, Matter.js, HTML5 Canvas, and PostgreSQL.

## Features

- **2D Rigid-Body Task Sandbox**: Tasks spawn as physical blocks scaled to their custom effort duration (in minutes/hours) and snap cleanly to an orthogonal grid while remaining draggable and stackable. Block labels stay upright regardless of rotation.
- **Irregular Polygon Subtasks (Quarks)**: Tasks with up to 32 subtasks are fractured into welded, irregular convex polygons labeled with quark flavors (`u`, `d`, `c`, `s`, `t`, `b`). Completing a subtask breaks off and shatters only that piece without removing the rest of the task.
- **Destructible Rubble & The Collider**: Drag tasks into the **Collider** drop zone (bottom-right) or mark them complete to fracture them into lighter, breakable rubble shards that can split further on impact. Right-click any task or shard cluster to edit, complete, restore, or clear it.
- **Baryon Category System**: Tasks are organized by six baryon-mapped categories with distinct physical properties (density, friction, and fracture thresholds):

  | Symbol | Baryon | Category |
  | :---: | :--- | :--- |
  | `p⁺` | Proton | Academic |
  | `n⁰` | Neutron | Personal |
  | `Δ⁺⁺` | Delta | Competitions |
  | `Λ⁰` | Lambda | Projects |
  | `Σ⁺` | Sigma | Admin |
  | `Ω⁻` | Omega | Research |

- **`++` Particle Platformer & Bubble Chamber**: Toggle `++` in the top-right corner to spawn an electron (`e⁻`) that climbs and leaps across your task blocks while cosmic particles (`π⁺`, `π⁻`, `π⁰`, `K⁺`, `K⁰`, `γ`, `e⁺`, `e⁻`, `μ⁻`) rain down with realistic bubble-chamber tracks.
  - True particle interactions transmute the playable character among charged states (`e⁻`, `μ⁻`, `π⁻`, `π⁺`, `K⁻`, `K⁺`, `e⁺`) while splitting off neutrinos (`νₑ`, `ν̄ₑ`, `ν_μ`, `ν̄_μ`) and secondary products along separate tracks.
  - A live minimalist **Feynman diagram HUD** updates with each reaction or decay, complete with score, combo, altitude multiplier, and a **Pause / Play** toggle.
- **Persistence & Sync**: Saves task positions, alignments, damage levels, subtasks, and archive state to PostgreSQL (via Drizzle ORM and Express) with optional Google Sign-In via Firebase Auth, and falls back seamlessly to browser `localStorage` when signed out or deployed statically.
- **Light / Dark Mode & Responsive Layout**: Supports light and dark themes, Web Audio tactile sound effects (with mute toggle), and touch controls on mobile viewports.

## `++` Platformer Controls

| Action | Keyboard | Mobile |
| :--- | :--- | :--- |
| Move Left / Right | `A` / `D` or `←` / `→` | On-screen arrow buttons |
| Jump | `Space`, `W`, or `↑` | Jump button |
| Emit Virtual Photon (`γ`) | `E`, `Shift`, or `J` | `γ` button |
| Pause / Resume | `P` | Pause / Play button in HUD |
| Exit `++` Mode | `Esc` | `×` button in HUD or `++` toggle |

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite, Lucide Icons
- **Physics & Rendering**: Matter.js (`Matter.Engine` + custom high-DPI HTML5 `<canvas>` renderer)
- **Backend & Persistence**: Express, PostgreSQL (`pg`), Drizzle ORM, Firebase Auth / Admin SDK
- **Testing**: Node built-in test runner (`node:test`) with `tsx`

## Getting Started

### Prerequisites

- Node.js 20+
- PostgreSQL database (optional if using local/static mode)

### Installation

```bash
npm install
```

### Environment Variables

Configure a `.env` file for full-stack database sync:

```env
PORT=3000
SQL_HOST=localhost
SQL_USER=postgres
SQL_PASSWORD=your_password
SQL_DB_NAME=hadron_db
```

Apply the SQL schema in `schema.sql` to initialize the `users`, `tasks`, and `subtasks` tables.

### Development

```bash
npm run dev
```

Starts the Express server with Vite middleware on `http://localhost:3000`.

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Run Express + Vite development server on port 3000 |
| `npm run build` | Build production client bundle to `dist/` |
| `npm run build:netlify` | Build standalone static site to `netlify-static/` (`localStorage` persistence) |
| `npm run lint` | Type-check the project with `tsc --noEmit` |
| `npm start` | Start the Express server |

### Running Unit Tests

```bash
npx tsx --test src/physics/math.test.ts src/physics/particleGame.test.ts
```

## Static Deployment (Netlify Drop)

To generate a self-contained static build with full client-side physics, particle platformer, and `localStorage` persistence:

```bash
npm run build:netlify
```

Drag and drop the generated `netlify-static/` directory directly onto [Netlify Drop](https://app.netlify.com/drop).

## Project Structure

```text
├── server.ts                  # Express API + Vite dev/static server
├── schema.sql                 # PostgreSQL schema (users, tasks, subtasks)
├── netlify-static/            # Standalone static build for Netlify Drop
└── src/
    ├── App.tsx                # Main workspace shell and canvas loop
    ├── components/            # TopBar, BottomDock, FeynmanHud, modals & menus
    ├── db/                    # Drizzle schema, pool, and task queries
    ├── lib/                   # Persistence client, Firebase Auth, Web Audio
    ├── middleware/            # Auth verification middleware
    ├── physics/               # Matter.js world, polygon fracture, renderer & particle game
    └── types/                 # Shared TypeScript interfaces
```
