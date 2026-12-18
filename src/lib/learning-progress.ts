import type { LessonProgressItem } from '../types';

export function completedPercentage(count: number, total: number) {
  if (!total) return 0;
  return count >= total ? 100 : Math.min(99, Math.round(count * 100 / total));
}

// The input is in curriculum order. An unfinished visit takes priority over a new lesson.
export function programProgress<T extends { id: string }>(lessons: T[], progress: LessonProgressItem[]) {
  const byLesson = new Map(progress.map(item => [item.lessonId, item]));
  let completedCount = 0;
  let lastVisit = -Infinity;
  let next: T | undefined;
  for (const lesson of lessons) {
    const item = byLesson.get(lesson.id);
    if (item?.isCompleted) {
      completedCount++;
      continue;
    }
    next ??= lesson;
    const visited = item ? Date.parse(item.updatedAt) : NaN;
    if (visited > lastVisit) {
      lastVisit = visited;
      next = lesson;
    }
  }
  const totalCount = lessons.length;
  return {
    completedCount, totalCount, next,
    started: completedCount > 0 || lastVisit > -Infinity,
    finished: totalCount > 0 && completedCount === totalCount,
    percentage: completedPercentage(completedCount, totalCount),
  };
}

export const confirmUnfollow = (title: string) =>
  window.confirm('Berhenti mengikuti “' + title + '”? Progres dan catatan Anda tetap tersimpan.');
