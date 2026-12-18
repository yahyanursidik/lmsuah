import { expect, it } from 'vitest';
import { programProgress, completedPercentage } from '../src/lib/learning-progress';

it('resumes the most recent unfinished lesson within this curriculum', () => {
  const lessons = ['new', 'early', 'later', 'done'].map(id => ({ id }));
  const progress = ['early', 'later', 'done', 'other'].map((lessonId, i) => ({
    lessonId, id: String(i), userId: 'u', isCompleted: lessonId === 'done',
    updatedAt: new Date(i * 1000).toISOString(), lastPositionSeconds: 30,
  }));
  expect(programProgress(lessons, progress)).toMatchObject({ completedCount: 1, percentage: 25, next: { id: 'later' } });
  expect(programProgress(lessons, [])).toMatchObject({ started: false, next: { id: 'new' } });
});

it('requires exact completion and never completes an empty curriculum', () => {
  expect(completedPercentage(199, 200)).toBe(99);
  expect(completedPercentage(200, 200)).toBe(100);
  expect(programProgress([], [])).toMatchObject({ percentage: 0, finished: false });
});
