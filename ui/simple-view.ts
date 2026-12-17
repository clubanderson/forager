// Simple View: while a task runs, its hive, repository, issue or pull
// request, elapsed time and progress, and the mode in words and marks.

import { reasonText } from "./relay-status.js";
import type { RelayState } from "./relay-status.js";
import { invoke, listen } from "./tauri.js";

interface ForagerState extends RelayState {
  hive: { hub_url: string; hive_name: string } | null;
  task: { repository: string; issue_or_pr: string; elapsed_seconds: number; progress: string | null } | null;
}

const MODE_TEXT: Record<RelayState["mode"], string> = {
  Working: "Working",
  Paused: "Paused",
  Draining: "Finishing the current task",
  Idle: "Idle",
  NeedsAttention: "Needs attention",
};

const byId = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element: ${id}`);
  return el as T;
};

function elapsedText(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h > 0 ? `${h} h ${m} min ${s} s` : m > 0 ? `${m} min ${s} s` : `${s} s`;
}

let state: ForagerState | null = null;
let receivedAt = 0;
let lastAnnounced = "";

function elapsedNow(): number {
  if (!state?.task) return 0;
  return state.task.elapsed_seconds + Math.floor((Date.now() - receivedAt) / 1000);
}

function renderElapsed(): void {
  if (state?.task) byId("task-elapsed").textContent = elapsedText(elapsedNow());
}

function render(): void {
  if (!state) return;
  const label = MODE_TEXT[state.mode] ?? state.mode;
  const mode = byId("mode");
  mode.dataset.mode = state.mode;
  byId("mode-label").textContent = label;
  byId("mode-reason").textContent = state.reason ? reasonText(state.reason) : "";

  const task = byId("task");
  task.hidden = !state.task;
  if (state.task) {
    byId("task-hive").textContent = state.hive?.hive_name ?? "Unknown";
    byId("task-repository").textContent = state.task.repository;
    byId("task-item").textContent = state.task.issue_or_pr;
    byId("task-progress").textContent = state.task.progress ?? "Not reported yet";
    renderElapsed();
  }

  // The live region speaks only when the mode changes, not on every tick.
  if (label !== lastAnnounced) {
    lastAnnounced = label;
    byId("announce").textContent = `Forager is now: ${label}.`;
  }
}

function accept(next: ForagerState): void {
  state = next;
  receivedAt = Date.now();
  render();
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    accept(await invoke<ForagerState>("get_state"));
  } catch (err) {
    byId("mode-reason").textContent = `Forager's background service is not answering: ${err}`;
  }
  void listen<ForagerState>("forager://state", accept);
  setInterval(renderElapsed, 1000);
});
