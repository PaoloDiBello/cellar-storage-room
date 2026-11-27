import { describe, expect, it } from 'vitest';
import { createStore } from '../../src/core/store';

describe('createStore', () => {
  it('returns the current state', () => {
    const store = createStore({ count: 0, label: 'a' });
    expect(store.get()).toEqual({ count: 0, label: 'a' });
  });

  it('notifies subscribers with next and previous state', () => {
    const store = createStore({ count: 0 });
    const seen: Array<[number, number]> = [];
    store.subscribe((next, prev) => seen.push([next.count, prev.count]));
    store.set({ count: 1 });
    store.set({ count: 2 });
    expect(seen).toEqual([
      [1, 0],
      [2, 1],
    ]);
  });

  it('stops notifying after unsubscribe', () => {
    const store = createStore({ count: 0 });
    let calls = 0;
    const unsubscribe = store.subscribe(() => calls++);
    store.set({ count: 1 });
    unsubscribe();
    store.set({ count: 2 });
    expect(calls).toBe(1);
    expect(store.get().count).toBe(2);
  });

  it('patches immutably and keeps untouched fields', () => {
    const store = createStore({ count: 0, label: 'a' });
    const before = store.get();
    store.set({ label: 'b' });
    expect(store.get()).not.toBe(before);
    expect(before.label).toBe('a');
    expect(store.get()).toEqual({ count: 0, label: 'b' });
  });

  it('lets a subscriber unsubscribe during notification', () => {
    const store = createStore({ count: 0 });
    const calls: string[] = [];
    const unsubscribe = store.subscribe(() => {
      calls.push('first');
      unsubscribe();
    });
    store.subscribe(() => calls.push('second'));
    store.set({ count: 1 });
    store.set({ count: 2 });
    expect(calls).toEqual(['first', 'second', 'second']);
  });
});
