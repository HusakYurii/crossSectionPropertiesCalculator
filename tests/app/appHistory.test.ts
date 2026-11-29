import { describe, expect, it } from 'vitest';
import { ref } from 'vue';
import { AppHistory } from '@/app/history/AppHistory';
import type { HistoryScope } from '@/shared/types/historyScope';

/** a scope that records its calls; undo/redo succeed while the flags are on */
const makeScope = (options: { blocked?: boolean } = {}) => {
	const calls: string[] = [];
	const scope: HistoryScope & { calls: string[]; canUndo: ReturnType<typeof ref<boolean>>; canRedo: ReturnType<typeof ref<boolean>> } = {
		calls,
		canUndo: ref(true),
		canRedo: ref(false),
		undo: () => { calls.push('undo'); return true; },
		redo: () => { calls.push('redo'); return true; },
		isBlocked: () => options.blocked ?? false,
	};
	return scope;
};

describe('AppHistory', () => {
	it('routes undo and redo to the active tab only', () => {
		const history = new AppHistory();
		const a = makeScope();
		const b = makeScope();
		history.register('cs:a', a);
		history.register('cs:b', b);
		history.setActiveTab('cs:a');
		expect(history.undo()).toBe(true);
		expect(history.redo()).toBe(true);
		expect(a.calls).toEqual(['undo', 'redo']);
		expect(b.calls).toEqual([]);
	});

	it('does nothing on a tab without a scope, and both flags are false', () => {
		const history = new AppHistory();
		history.register('cs:a', makeScope());
		history.setActiveTab('diagram');
		expect(history.undo()).toBe(false);
		expect(history.redo()).toBe(false);
		expect(history.canUndo.value).toBe(false);
		expect(history.canRedo.value).toBe(false);
	});

	it('has the flags of the tab that is active after a switch', () => {
		const history = new AppHistory();
		const a = makeScope();
		const b = makeScope();
		b.canUndo.value = false;
		b.canRedo.value = true;
		history.register('cs:a', a);
		history.register('cs:b', b);
		history.setActiveTab('cs:a');
		expect([history.canUndo.value, history.canRedo.value]).toEqual([true, false]);
		history.setActiveTab('cs:b');
		expect([history.canUndo.value, history.canRedo.value]).toEqual([false, true]);
		// a flag changing inside the scope shows up
		b.canUndo.value = true;
		expect(history.canUndo.value).toBe(true);
		history.setActiveTab('diagram');
		expect(history.canUndo.value).toBe(false);
	});

	it('does not call a blocked scope', () => {
		const history = new AppHistory();
		const scope = makeScope({ blocked: true });
		history.register('cs:a', scope);
		history.setActiveTab('cs:a');
		expect(history.undo()).toBe(false);
		expect(scope.calls).toEqual([]);
	});

	it('forgets a scope when it is unregistered', () => {
		const history = new AppHistory();
		const scope = makeScope();
		const unregister = history.register('cs:a', scope);
		history.setActiveTab('cs:a');
		expect(history.canUndo.value).toBe(true);
		unregister();
		expect(history.canUndo.value).toBe(false);
		expect(history.undo()).toBe(false);
		expect(scope.calls).toEqual([]);
	});

	it('keeps a newer scope when an older registration is unregistered late', () => {
		const history = new AppHistory();
		const first = makeScope();
		const second = makeScope();
		const unregisterFirst = history.register('cs:a', first);
		history.register('cs:a', second);
		unregisterFirst();
		history.setActiveTab('cs:a');
		history.undo();
		expect(second.calls).toEqual(['undo']);
	});
});
