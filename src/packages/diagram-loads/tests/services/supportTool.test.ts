import { describe, expect, it, vi } from 'vitest';
import { Vector2, Vector3 } from 'three';
import { SupportTool } from '@packages-diagram-loads/services/fbd';
import { getSupportAt } from '@packages-diagram-loads/store/fbdStore';
import { makeStructureRig } from './structureRig';

const setup = () => {
	const t = makeStructureRig({ position: new Vector3(5, 5, 10) });
	t.editor.initialize();
	t.state.snap = 1;
	const a = t.calc.actions.addJoint({ x: -2, y: 0, z: 0 });
	const b = t.calc.actions.addJoint({ x: 2, y: 0, z: 0 });
	const bar = t.calc.actions.addBar(a, b) as string;
	t.calc.history.commit();
	t.editor.setTool(new SupportTool());
	t.frame();
	const screenOf = (x: number, y: number, z: number) => t.picker.toClient(new Vector3(x, y, z), new Vector2())!;
	const click = (x: number, y: number) => {
		t.wrapper.pointer('pointerdown', x, y, 0, { buttons: 1, target: t.element });
		t.wrapper.pointer('pointerup', x, y, 0, { buttons: 0, target: t.element });
	};
	const clickA = () => {
		const s = screenOf(-2, 0, 0);
		click(s.x, s.y);
	};
	const supports = () => Object.values(t.calc.store.supports);
	return { ...t, a, b, bar, screenOf, click, clickA, supports };
};

describe('SupportTool', () => {
	it('attaches a pinned support, keeps the joint selected, one undo step', () => {
		const t = setup();
		t.clickA();
		expect(t.supports()).toEqual([{ point: t.a, type: 'pinned' }]);
		expect(t.calc.session.selection).toEqual({ kind: 'joint', id: t.a });
		expect(t.calc.history.undo()).toBe(true);
		expect(t.supports()).toHaveLength(0);
		// back at the committed state: the joints and the bar are one step further
		expect(t.calc.store.joints[t.a]).toBeDefined();
	});

	it('a second click changes nothing and commits nothing', () => {
		const t = setup();
		t.clickA();
		const commit = vi.spyOn(t.calc.history, 'commit');
		t.clickA();
		expect(commit).not.toHaveBeenCalled();
		expect(t.supports()).toHaveLength(1);
		// one undo removes the support, so the second click added no step
		t.calc.history.undo();
		expect(t.supports()).toHaveLength(0);
	});

	it('replaces another type and keeps the support id', () => {
		const t = setup();
		const id = t.calc.actions.setSupport(t.a, 'fake' as never) as string;
		t.calc.history.commit();
		t.clickA();
		expect(getSupportAt(t.calc.store, t.a)).toEqual([id, { point: t.a, type: 'pinned' }]);
		expect(t.supports()).toHaveLength(1);
		t.calc.history.undo();
		expect(t.calc.store.supports[id].type).toBe('fake');
	});

	it('a click on the glyph acts like a click on its joint', () => {
		const t = setup();
		t.calc.actions.setSupport(t.b, 'pinned');
		t.calc.history.commit();
		t.frame();
		// just under the joint: on the glyph, not the joint
		const s = t.screenOf(2, 0, 0);
		t.click(s.x, s.y + 12);
		expect(t.supports()).toHaveLength(1);
		expect(t.calc.session.selection).toEqual({ kind: 'joint', id: t.b });
	});

	it('Delete removes the support, then the joint and its bars, each on its own step', () => {
		const t = setup();
		t.clickA();
		expect(t.editor.deleteSelection()).toBe(true);
		expect(t.supports()).toHaveLength(0);
		expect(t.calc.store.joints[t.a]).toBeDefined();
		expect(t.editor.deleteSelection()).toBe(true);
		expect(t.calc.store.joints[t.a]).toBeUndefined();
		expect(t.calc.store.bars[t.bar]).toBeUndefined();
		t.calc.history.undo();
		expect(t.calc.store.joints[t.a]).toBeDefined();
		expect(t.calc.store.bars[t.bar]).toBeDefined();
		expect(t.supports()).toHaveLength(0);
		t.calc.history.undo();
		expect(t.supports()).toHaveLength(1);
	});

	it('never creates a support from a click on a bar or on empty space', () => {
		const t = setup();
		const s = t.screenOf(0, 0, 0);
		t.click(s.x, s.y);
		expect(t.calc.session.selection).toEqual({ kind: 'bar', id: t.bar });
		t.click(700, 100);
		expect(t.supports()).toHaveLength(0);
		expect(t.calc.session.selection).toBeNull();
	});
});
