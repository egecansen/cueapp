import { getT } from '../i18n';
import { useStore } from '../store/store';
import type { ID } from '../types';
import { success, thud, tick } from './haptics';
import { showToast } from './toast';

/**
 * Things the user does to their data from more than one place (the list, a
 * place's sheet, a task's sheet). Each one says what happened and, where it
 * removes or completes something, offers Undo for a few seconds.
 */

export function toggleTask(taskId: ID): void {
  const store = useStore.getState();
  const task = store.tasks.find((item) => item.id === taskId);
  if (!task) return;
  if (task.done) {
    tick();
    store.setTaskDone(taskId, false);
    return;
  }
  success();
  store.setTaskDone(taskId, true);
  const t = getT();
  showToast(t.toast.done(task.title), { label: t.common.undo, run: () => useStore.getState().setTaskDone(taskId, false) });
}

export function removeTask(taskId: ID): void {
  const task = useStore.getState().deleteTask(taskId);
  if (!task) return;
  thud();
  const t = getT();
  showToast(t.toast.deleted(task.title), { label: t.common.undo, run: () => useStore.getState().restoreTask(task) });
}

export function removePlace(placeId: ID): void {
  const removed = useStore.getState().deletePlace(placeId);
  if (!removed) return;
  thud();
  const t = getT();
  showToast(t.toast.deleted(removed.place.name), {
    label: t.common.undo,
    run: () => useStore.getState().restorePlace(removed.place, removed.taskIds),
  });
}

export function removeNudge(nudgeId: ID): void {
  const nudge = useStore.getState().deleteNudge(nudgeId);
  if (!nudge) return;
  thud();
  const t = getT();
  showToast(t.toast.nudgeDeleted, { label: t.common.undo, run: () => useStore.getState().restoreNudge(nudge) });
}

export function clearCompleted(): void {
  const store = useStore.getState();
  const done = store.tasks.filter((task) => task.done);
  if (done.length === 0) return;
  store.clearCompleted();
  thud();
  const t = getT();
  showToast(t.toast.cleared(done.length), { label: t.common.undo, run: () => done.forEach((task) => useStore.getState().restoreTask(task)) });
}
