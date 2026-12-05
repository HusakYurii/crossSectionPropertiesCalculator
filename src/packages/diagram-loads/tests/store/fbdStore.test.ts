import { describe, expect, it } from 'vitest';
import type { SupportType } from '@packages-diagram-loads/store/fbdStore.types';
import { createFbdStore, createFbdStoreActions, findBar, findJointAt, getBarsAt, getSupportAt } from '@packages-diagram-loads/store/fbdStore';

const setup = () => {
	const store = createFbdStore();
	return { store, actions: createFbdStoreActions(store) };
};

describe('fbd store actions', () => {
	it('addJoint stores a copy and returns distinct uids', () => {
		const { store, actions } = setup();
		const input = { x: 1, y: 2, z: 3 };
		const a = actions.addJoint(input);
		const b = actions.addJoint(input);
		input.x = 99;
		expect(store.joints[a]).toEqual({ x: 1, y: 2, z: 3 });
		expect(a).not.toBe(b);
	});

	it('addJoint throws on non-finite coordinates', () => {
		const { store, actions } = setup();
		expect(() => actions.addJoint({ x: NaN, y: 0, z: 0 })).toThrow();
		expect(() => actions.addJoint({ x: 0, y: Infinity, z: 0 })).toThrow();
		expect(Object.keys(store.joints)).toHaveLength(0);
	});

	it('setJointPosition keeps the object identity and ignores a missing id', () => {
		const { store, actions } = setup();
		const a = actions.addJoint({ x: 0, y: 0, z: 0 });
		const before = store.joints[a];
		actions.setJointPosition(a, { x: 1, y: 2, z: 3 });
		expect(store.joints[a]).toBe(before);
		expect(before).toEqual({ x: 1, y: 2, z: 3 });
		actions.setJointPosition('missing', { x: 1, y: 1, z: 1 });
		expect(store.joints.missing).toBeUndefined();
	});

	it('moveJoints moves each distinct joint once', () => {
		const { store, actions } = setup();
		const a = actions.addJoint({ x: 0, y: 0, z: 0 });
		const b = actions.addJoint({ x: 1, y: 0, z: 0 });
		actions.moveJoints([a, a, b], { x: 1, y: 2, z: 3 });
		expect(store.joints[a]).toEqual({ x: 1, y: 2, z: 3 });
		expect(store.joints[b]).toEqual({ x: 2, y: 2, z: 3 });
	});

	it('addBar refuses the same joint, a missing joint and a duplicate pair in either order', () => {
		const { store, actions } = setup();
		const a = actions.addJoint({ x: 0, y: 0, z: 0 });
		const b = actions.addJoint({ x: 1, y: 0, z: 0 });
		expect(actions.addBar(a, a)).toBeNull();
		expect(actions.addBar(a, 'missing')).toBeNull();
		const bar = actions.addBar(a, b);
		expect(bar).not.toBeNull();
		expect(store.bars[bar as string]).toEqual([a, b]);
		expect(actions.addBar(a, b)).toBeNull();
		expect(actions.addBar(b, a)).toBeNull();
		expect(Object.keys(store.bars)).toHaveLength(1);
	});

	it('removeBar leaves the joints', () => {
		const { store, actions } = setup();
		const a = actions.addJoint({ x: 0, y: 0, z: 0 });
		const b = actions.addJoint({ x: 1, y: 0, z: 0 });
		actions.removeBar(actions.addBar(a, b) as string);
		expect(Object.keys(store.bars)).toHaveLength(0);
		expect(Object.keys(store.joints)).toHaveLength(2);
	});

	it('removeJoint removes its bars and support and leaves the others', () => {
		const { store, actions } = setup();
		const a = actions.addJoint({ x: 0, y: 0, z: 0 });
		const b = actions.addJoint({ x: 1, y: 0, z: 0 });
		const c = actions.addJoint({ x: 2, y: 0, z: 0 });
		const ab = actions.addBar(a, b) as string;
		const bc = actions.addBar(b, c) as string;
		const ca = actions.addBar(c, a) as string;
		actions.setSupport(a, 'pinned');
		const supportC = actions.setSupport(c, 'pinned') as string;
		actions.removeJoint(a);
		expect(a in store.joints).toBe(false);
		expect(ab in store.bars).toBe(false);
		expect(ca in store.bars).toBe(false);
		expect(bc in store.bars).toBe(true);
		expect(getSupportAt(store, a)).toBeNull();
		expect(supportC in store.supports).toBe(true);
	});

	it('setSupport is refused for a missing joint and keeps one support per joint', () => {
		const { store, actions } = setup();
		expect(actions.setSupport('missing', 'pinned')).toBeNull();
		const a = actions.addJoint({ x: 0, y: 0, z: 0 });
		const first = actions.setSupport(a, 'pinned');
		const second = actions.setSupport(a, 'other' as SupportType);
		expect(second).toBe(first);
		expect(store.supports[first as string].type).toBe('other');
		expect(Object.keys(store.supports)).toHaveLength(1);
	});

	it('removeSupportAt returns true, then false', () => {
		const { actions } = setup();
		const a = actions.addJoint({ x: 0, y: 0, z: 0 });
		actions.setSupport(a, 'pinned');
		expect(actions.removeSupportAt(a)).toBe(true);
		expect(actions.removeSupportAt(a)).toBe(false);
	});

	it('removeSupport removes one support', () => {
		const { store, actions } = setup();
		const a = actions.addJoint({ x: 0, y: 0, z: 0 });
		actions.removeSupport(actions.setSupport(a, 'pinned') as string);
		expect(Object.keys(store.supports)).toHaveLength(0);
	});

	it('clearAll empties the records in place', () => {
		const { store, actions } = setup();
		const joints = store.joints;
		const a = actions.addJoint({ x: 0, y: 0, z: 0 });
		const b = actions.addJoint({ x: 1, y: 0, z: 0 });
		actions.addBar(a, b);
		actions.setSupport(a, 'pinned');
		actions.clearAll();
		expect(store).toEqual({ joints: {}, bars: {}, supports: {} });
		expect(store.joints).toBe(joints);
	});
});

describe('fbd store read helpers', () => {
	it('getSupportAt, getBarsAt and findBar', () => {
		const { store, actions } = setup();
		const a = actions.addJoint({ x: 0, y: 0, z: 0 });
		const b = actions.addJoint({ x: 1, y: 0, z: 0 });
		const c = actions.addJoint({ x: 2, y: 0, z: 0 });
		const ab = actions.addBar(a, b) as string;
		const bc = actions.addBar(b, c) as string;
		const support = actions.setSupport(b, 'pinned') as string;
		expect(getSupportAt(store, b)?.[0]).toBe(support);
		expect(getSupportAt(store, a)).toBeNull();
		expect(getBarsAt(store, b).sort()).toEqual([ab, bc].sort());
		expect(getBarsAt(store, a)).toEqual([ab]);
		expect(findBar(store, a, b)).toBe(ab);
		expect(findBar(store, b, a)).toBe(ab);
		expect(findBar(store, a, c)).toBeNull();
	});
});

describe('findJointAt', () => {
	it('finds a joint at exactly the point, and null elsewhere', () => {
		const { store, actions } = setup();
		const a = actions.addJoint({ x: 1, y: 0, z: -2 });
		actions.addJoint({ x: 3, y: 0, z: 0 });
		expect(findJointAt(store, { x: 1, y: 0, z: -2 })).toBe(a);
		expect(findJointAt(store, { x: 1, y: 0.001, z: -2 })).toBeNull();
		expect(findJointAt(store, { x: 9, y: 9, z: 9 })).toBeNull();
	});
});
