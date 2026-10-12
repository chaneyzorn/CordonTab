import type { TimeWindow } from '../db/types';

// Timing shape shared by backend sessions and the status payloads sent to
// popup/options pages.
export interface SessionTiming {
  startedAt: number;
  flushedAt: number;
  suspendedAt?: number;
}

// Continuous viewing time from session start; frozen while suspended.
export function sessionElapsedSeconds(s: SessionTiming, now: number): number {
  return Math.max(0, Math.floor(((s.suspendedAt ?? now) - s.startedAt) / 1000));
}

// Time not yet flushed to the DB; add this to a stored total for a live
// ticking display without double counting.
export function sessionUnflushedSeconds(s: SessionTiming, now: number): number {
  return Math.max(0, Math.floor(((s.suspendedAt ?? now) - s.flushedAt) / 1000));
}

export function dateString(timestamp?: number): string {
  const d = timestamp ? new Date(timestamp) : new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// "YYYY-MM-DD HH" — bucket key for hourly totals, local time.
export function hourString(timestamp: number): string {
  const hour = String(new Date(timestamp).getHours()).padStart(2, '0');
  return `${dateString(timestamp)} ${hour}`;
}

export function formatDuration(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0s';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0 && hours === 0) parts.push(`${seconds}s`);
  return parts.join(' ') || '0s';
}

export function formatDurationShort(totalSeconds: number): string {
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}`;
  return `${minutes}m`;
}

export function formatCountdown(totalSeconds: number): string {
  if (totalSeconds <= 0) return '00:00';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function parseTime(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function isInTimeWindow(window: TimeWindow, now: Date = new Date()): boolean {
  const day = now.getDay();
  if (!window.days.includes(day)) return false;
  const minutes = now.getHours() * 60 + now.getMinutes();
  const start = parseTime(window.start);
  const end = parseTime(window.end);
  if (end <= start) {
    // Crosses midnight
    return minutes >= start || minutes < end;
  }
  return minutes >= start && minutes < end;
}

export function hasActiveSchedule(windows: TimeWindow[] | undefined, now: Date = new Date()): boolean {
  if (!windows || windows.length === 0) return true;
  return windows.some((w) => isInTimeWindow(w, now));
}

export function getStartOfDay(dateStr: string): number {
  return new Date(`${dateStr}T00:00:00`).getTime();
}
