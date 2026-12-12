import { Archive, Cloud, LogOut, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { formatWeightDuration } from '../physics/math.ts';
import { IS_STATIC_BUILD } from '../lib/db.ts';

interface TopBarProps {
  activeWeightMinutes: number;
  activeCount: number;
  completedCount: number;
  muted: boolean;
  isDark: boolean;
  userEmail: string | null;
  authBusy: boolean;
  onToggleMute: () => void;
  onToggleTheme: () => void;
  onOpenArchive: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function TopBar({
  activeWeightMinutes,
  activeCount,
  completedCount,
  muted,
  isDark,
  userEmail,
  authBusy,
  onToggleMute,
  onToggleTheme,
  onOpenArchive,
  onSignIn,
  onSignOut,
}: TopBarProps) {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-30 flex justify-center px-2.5 sm:px-4">
      <div className="pointer-events-auto flex max-w-full items-center gap-2 rounded-lg border border-[#DADCE0] bg-white/95 px-2.5 py-1.5 shadow-[0_2px_10px_rgba(32,33,36,0.08)] dark:border-[#3C4043] dark:bg-[#1E1F22]/95 dark:shadow-[0_4px_14px_rgba(0,0,0,0.4)] sm:gap-3 sm:px-3.5">
        {/* Brand + active effort total */}
        <div className="flex items-center gap-2.5">
          <h1 className="whitespace-nowrap text-sm font-bold tracking-[-0.025em] text-[#202124] dark:text-[#E8EAED]">
            hadron<span className="text-[#1A73E8] dark:text-[#8AB4F8]">++</span>
          </h1>
          <span
            aria-hidden="true"
            className="h-3.5 w-px bg-[#DADCE0] dark:bg-[#3C4043]"
          />
          <div
            data-testid="active-weight-summary"
            className="flex items-center gap-1 whitespace-nowrap text-xs text-[#5F6368] tabular-nums dark:text-[#9AA0A6]"
          >
            <span className="font-medium text-[#202124] dark:text-[#E8EAED]">
              {formatWeightDuration(activeWeightMinutes)}
            </span>
            <span aria-hidden="true" className="hidden sm:inline">
              ·
            </span>
            <span className="hidden sm:inline">
              {activeCount} {activeCount === 1 ? 'task' : 'tasks'}
            </span>
          </div>
        </div>

        <span
          aria-hidden="true"
          className="h-3.5 w-px shrink-0 bg-[#DADCE0] dark:bg-[#3C4043]"
        />

        {/* Compact controls */}
        <div className="flex items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            onClick={onOpenArchive}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-medium text-[#3C4043] transition-colors hover:bg-[#F1F3F4] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1A73E8] dark:text-[#BDC1C6] dark:hover:bg-[#2D2E32]"
          >
            <Archive className="h-3.5 w-3.5 shrink-0" />
            <span>Archive</span>
            {completedCount > 0 && (
              <span className="tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
                {completedCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute tactile sound effects' : 'Mute tactile sound effects'}
            aria-pressed={muted}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#5F6368] transition-colors hover:bg-[#F1F3F4] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1A73E8] dark:text-[#9AA0A6] dark:hover:bg-[#2D2E32]"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#5F6368] transition-colors hover:bg-[#F1F3F4] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1A73E8] dark:text-[#9AA0A6] dark:hover:bg-[#2D2E32]"
          >
            {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          {!IS_STATIC_BUILD &&
            (userEmail ? (
              <button
                type="button"
                onClick={onSignOut}
                disabled={authBusy}
                title={`Signed in as ${userEmail}. Click to sign out.`}
                aria-label={`Sign out of ${userEmail}`}
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#E8F0FE] px-2 text-xs font-medium text-[#174EA6] transition-colors hover:bg-[#D2E3FC] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1A73E8] dark:bg-[#1E314D] dark:text-[#8AB4F8] dark:hover:bg-[#253C5E]"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden max-w-[110px] truncate sm:inline">{userEmail}</span>
                <span className="sm:hidden">Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={authBusy}
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-medium text-[#3C4043] transition-colors hover:bg-[#F1F3F4] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1A73E8] dark:text-[#BDC1C6] dark:hover:bg-[#2D2E32]"
              >
                <Cloud className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">{authBusy ? 'Signing in…' : 'Sync'}</span>
              </button>
            ))}
        </div>
      </div>
    </header>
  );
}
