import { isReactive, toRaw } from 'vue';
import { describe, expect, it } from 'vitest';
import type { FbdStore } from '@packages-diagram-loads/store/fbdStore.types';
import { createCalculator } from '@packages-diagram-loads/store/createCalculator';

const setup = () => createCalculator({ id: 'a' });

describe('diagram history', () => {
	it('a commit without a change returns false', () => {
		const { history } = setup();
		expect(history.commit()).toBe(false);
		expect(history.canUndo.value).toBe(false);
	});

	it('undoes and redoes an added joint with the same uid and coordinates', () => {
		const { store, actions, history } = setup();
		const id = actions.addJoint({ x: 1, y: 2, z: 3 });
		expect(history.commit()).toBe(true);
		expect(history.canUndo.value).toBe(true);
		expect(history.undo()).toBe(true);
		expect(Object.keys(store.joints)).toHaveLength(0);
		expect(history.canRedo.value).toBe(true);
		expect(history.redo()).toBe(true);
		expect(store.joints[id]).toEqual({ x: 1, y: 2, z: 3 });
	});

	it('a whole drag with one commit is one undo step', () => {
		const { store, actions, history } = setup();
		const id = actions.addJoint({ x: 0, y: 0, z: 0 });
		history.commit();
		for (let i = 1; i <= 10; i++) {
			actions.setJointPosition(id, { x: i, y: 0, z: 0 });
		}
		history.commit();
		history.undo();
		expect(store.joints[id]).toEqual({ x: 0, y: 0, z: 0 });
		history.undo();
		expect(id in store.joints).toBe(false);
	});

	it('removeJoint with bars and a support is restored by one undo', () => {
		const { store, actions, history } = setup();
		const a = actions.addJoint({ x: 0, y: 0, z: 0 });
		const b = actions.addJoint({ x: 1, y: 0, z: 0 });
		const bar = actions.addBar(a, b) as string;
		const support = actions.setSupport(a, 'pinned') as string;
		history.commit();
		actions.removeJoint(a);
		history.commit();
		history.undo();
		expect(a in store.joints).toBe(true);
		expect(store.bars[bar]).toEqual([a, b]);
		expect(store.supports[support]).toEqual({ point: a, type: 'pinned' });
	});

	it('clears the session refs an undo makes stale', () => {
		const { actions, session, history } = setup();
		const a = actions.addJoint({ x: 0, y: 0, z: 0 });
		const b = actions.addJoint({ x: 1, y: 0, z: 0 });
		history.commit();
		const c = actions.addJoint({ x: 2, y: 0, z: 0 });
		const bar = actions.addBar(a, c) as string;
		history.commit();
		actions.select({ kind: 'bar', id: bar });
		actions.setHover({ kind: 'joint', id: c });
		actions.setPendingBarStart(c);
		history.undo();
		expect(session.selection).toBeNull();
		expect(session.hover).toBeNull();
		expect(session.pendingBarStart).toBeNull();
		actions.select({ kind: 'joint', id: b });
		actions.setPendingBarStart(a);
		history.redo();
		expect(session.selection).toEqual({ kind: 'joint', id: b });
		expect(session.pendingBarStart).toBe(a);
	});

	it('a new commit clears the redo stack', () => {
		const { actions, history } = setup();
		actions.addJoint({ x: 0, y: 0, z: 0 });
		history.commit();
		history.undo();
		expect(history.canRedo.value).toBe(true);
		actions.addJoint({ x: 5, y: 0, z: 0 });
		history.commit();
		expect(history.canRedo.value).toBe(false);
		expect(history.redo()).toBe(false);
	});

	it('keeps only the last 100 steps', () => {
		const { store, actions, history } = setup();
		for (let i = 0; i < 105; i++) {
			actions.addJoint({ x: i, y: 0, z: 0 });
			history.commit();
		}
		let undone = 0;
		while (history.undo()) undone++;
		expect(undone).toBe(100);
		expect(Object.keys(store.joints)).toHaveLength(5);
	});

	it('a blocker makes undo and redo do nothing', () => {
		const { store, actions, history } = setup();
		actions.addJoint({ x: 0, y: 0, z: 0 });
		history.commit();
		let blocked = true;
		const remove = history.addBlocker(() => blocked);
		expect(history.isBlocked()).toBe(true);
		expect(history.undo()).toBe(false);
		expect(Object.keys(store.joints)).toHaveLength(1);
		blocked = false;
		expect(history.undo()).toBe(true);
		blocked = true;
		expect(history.redo()).toBe(false);
		expect(Object.keys(store.joints)).toHaveLength(0);
		remove();
		expect(history.isBlocked()).toBe(false);
		expect(history.redo()).toBe(true);
	});

	it('onBeforeCommit edits are part of what undo takes back', () => {
		const { store, actions, history } = setup();
		actions.addJoint({ x: 0, y: 0, z: 0 });
		history.commit();
		const remove = history.onBeforeCommit(() => { actions.addJoint({ x: 9, y: 9, z: 9 }); });
		expect(history.undo()).toBe(true);
		remove();
		expect(Object.keys(store.joints)).toHaveLength(1);
		expect(Object.values(store.joints)[0]).toEqual({ x: 0, y: 0, z: 0 });
	});

	it('keeps the identity of a joint that exists before and after a restore', () => {
		const { store, actions, history } = setup();
		const a = actions.addJoint({ x: 0, y: 0, z: 0 });
		history.commit();
		const object = store.joints[a];
		actions.setJointPosition(a, { x: 5, y: 0, z: 0 });
		history.commit();
		history.undo();
		expect(store.joints[a]).toBe(object);
		expect(object.x).toBe(0);
	});

	it('keeps the identity of an untouched bar across an undo', () => {
		const { store, actions, history } = setup();
		const a = actions.addJoint({ x: 0, y: 0, z: 0 });
		const b = actions.addJoint({ x: 1, y: 0, z: 0 });
		const bar = actions.addBar(a, b) as string;
		history.commit();
		const before = store.bars[bar];
		actions.setJointPosition(a, { x: 5, y: 0, z: 0 });
		history.commit();
		history.undo();
		expect(store.bars[bar]).toBe(before);
	});

	it('snapshots are not reactive and not changed by later edits', () => {
		const { store, actions, history } = setup();
		const a = actions.addJoint({ x: 0, y: 0, z: 0 });
		history.commit();
		actions.setJointPosition(a, { x: 1, y: 0, z: 0 });
		history.commit();
		actions.setJointPosition(a, { x: 2, y: 0, z: 0 });
		history.commit();
		history.undo();
		expect(store.joints[a].x).toBe(1);
		history.undo();
		expect(store.joints[a].x).toBe(0);
		history.redo();
		expect(store.joints[a].x).toBe(1);
		history.redo();
		expect(store.joints[a].x).toBe(2);
		const entry = (history as unknown as { _undoStack: { after: FbdStore }[] })._undoStack.at(-1)!;
		expect(isReactive(entry.after.joints)).toBe(false);
		expect(entry.after.joints[a]).not.toBe(toRaw(store.joints[a]));
	});

	it('reset forgets every step', () => {
		const { actions, history } = setup();
		actions.addJoint({ x: 0, y: 0, z: 0 });
		history.commit();
		history.reset();
		expect(history.canUndo.value).toBe(false);
		expect(history.undo()).toBe(false);
	});
});
