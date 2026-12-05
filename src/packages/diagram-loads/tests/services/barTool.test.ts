import { describe, expect, it, vi } from 'vitest';
import { Vector2, Vector3 } from 'three';
import { BarTool } from '@packages-diagram-loads/services/fbd';
import { makeStructureRig } from './structureRig';

const setup = (position = new Vector3(5, 5, 10)) => {
	const t = makeStructureRig({ position });
	t.editor.initialize();
	t.state.snap = 1;
	const a = t.calc.actions.addJoint({ x: -2, y: 0, z: 0 });
	const b = t.calc.actions.addJoint({ x: 2, y: 0, z: 0 });
	t.calc.history.commit();
	t.editor.setTool(new BarTool());
	t.frame();
	const band = vi.spyOn(t.renderer.overlays, 'setRubberBand');
	const screenOf = (x: number, y: number, z: number) => t.picker.toClient(new Vector3(x, y, z), new Vector2())!;
	const click = (x: number, y: number) => {
		t.wrapper.pointer('pointerdown', x, y, 0, { buttons: 1, target: t.element });
		t.wrapper.pointer('pointerup', x, y, 0, { buttons: 0, target: t.element });
	};
	const hoverAt = (x: number, y: number) => t.wrapper.pointer('pointermove', x, y, 0, { buttons: 0, target: t.element });
	const sA = screenOf(-2, 0, 0);
	const sB = screenOf(2, 0, 0);
	const clickA = () => click(sA.x, sA.y);
	const clickB = () => click(sB.x, sB.y);
	const bars = () => Object.entries(t.calc.store.bars);
	const countUndo = () => {
		let count = 0;
		while (t.calc.history.undo()) {
			count++;
		}
		return count;
	};
	const lastBand = () => band.mock.calls[band.mock.calls.length - 1];
	return { ...t, a, b, band, sA, sB, clickA, clickB, click, hoverAt, bars, countUndo, lastBand, screenOf };
};

describe('BarTool', () => {
	it('connects A then B: one bar, selected, one undo step, pending cleared', () => {
		const t = setup();
		t.clickA();
		expect(t.calc.session.pendingBarStart).toBe(t.a);
		t.clickB();
		expect(t.bars()).toHaveLength(1);
		const [[id, ends]] = t.bars();
		expect(ends).toEqual([t.a, t.b]);
		expect(t.calc.session.selection).toEqual({ kind: 'bar', id });
		expect(t.calc.session.pendingBarStart).toBeNull();
		// the two joints were committed before, so only the bar is one step
		expect(t.countUndo()).toBe(2);
	});

	it('undo removes only the bar', () => {
		const t = setup();
		t.clickA();
		t.clickB();
		t.calc.history.undo();
		expect(t.bars()).toHaveLength(0);
		expect(Object.keys(t.calc.store.joints)).toHaveLength(2);
	});

	it('cancels on A then A: no bar, no commit', () => {
		const t = setup();
		t.clickA();
		const commit = vi.spyOn(t.calc.history, 'commit');
		t.clickA();
		expect(commit).not.toHaveBeenCalled();
		expect(t.calc.session.pendingBarStart).toBeNull();
		expect(t.bars()).toHaveLength(0);
		expect(t.countUndo()).toBe(1);
		expect(t.lastBand()).toEqual([null]);
	});

	it.each([['A-B'], ['B-A']])('selects the existing bar for a duplicate pair (%s)', (order) => {
		const t = setup();
		const existing = t.calc.actions.addBar(order === 'A-B' ? t.a : t.b, order === 'A-B' ? t.b : t.a) as string;
		t.calc.history.commit();
		t.clickA();
		const commit = vi.spyOn(t.calc.history, 'commit');
		t.clickB();
		expect(commit).not.toHaveBeenCalled();
		expect(t.bars()).toHaveLength(1);
		expect(t.calc.session.selection).toEqual({ kind: 'bar', id: existing });
		expect(t.calc.session.pendingBarStart).toBeNull();
		expect(t.countUndo()).toBe(2);
	});

	it('an empty click clears the pending start and keeps the selection on A', () => {
		const t = setup();
		t.clickA();
		t.click(700, 100);
		expect(t.calc.session.pendingBarStart).toBeNull();
		expect(t.bars()).toHaveLength(0);
		expect(t.calc.session.selection).toEqual({ kind: 'joint', id: t.a });
	});

	it('Escape clears the pending start, then the selection', () => {
		const t = setup();
		t.clickA();
		expect(t.editor.handleEscape()).toBe(true);
		expect(t.calc.session.pendingBarStart).toBeNull();
		expect(t.calc.session.selection).toEqual({ kind: 'joint', id: t.a });
		expect(t.editor.handleEscape()).toBe(true);
		expect(t.calc.session.selection).toBeNull();
	});

	it('after A, the band follows the work plane, snaps to a hovered joint and hides after B', () => {
		const t = setup();
		// B is off the grid, so only the hover snap can put the band end exactly on it
		t.calc.actions.setJointPosition(t.b, { x: 2.37, y: 0.5, z: 0 });
		t.frame();
		const sB = t.screenOf(2.37, 0.5, 0);
		t.clickA();
		const mid = t.screenOf(0, 0, 1);
		t.hoverAt(mid.x, mid.y);
		const [from, to] = t.lastBand() as [Vector3, Vector3];
		expect(from.toArray()).toEqual([-2, 0, 0]);
		// the free view: the snapped point of the view plane through the orbit target
		const expected = t.picker.pickOnViewPlane(mid.x, mid.y, t.orbit.controls.target, 1, new Vector3())!;
		expect(to.toArray()).toEqual(expected.toArray());
		t.hoverAt(sB.x, sB.y);
		expect((t.lastBand() as [Vector3, Vector3])[1].toArray()).toEqual([2.37, 0.5, 0]);
		t.click(sB.x, sB.y);
		expect(t.lastBand()).toEqual([null]);
	});

	it('hides the band when the cursor ray misses the plane of a side view', () => {
		const t = setup(new Vector3(0, 1, 10));
		t.state.free = false;
		t.clickA();
		t.hoverAt(400, 1);
		expect(t.lastBand()).toEqual([null]);
	});

	it('hides the band on the next move once the start joint is undone', () => {
		const t = setup();
		const c = t.calc.actions.addJoint({ x: 0, y: 0, z: 3 });
		t.calc.history.commit();
		t.frame();
		const sC = t.screenOf(0, 0, 3);
		t.click(sC.x, sC.y);
		expect(t.calc.session.pendingBarStart).toBe(c);
		t.hoverAt(400, 300);
		expect(t.lastBand()?.[0]).toBeInstanceOf(Vector3);
		t.calc.history.undo();
		expect(t.calc.session.pendingBarStart).toBeNull();
		t.hoverAt(400, 310);
		expect(t.lastBand()).toEqual([null]);
	});

	it('deactivating the tool clears the pending start', () => {
		const t = setup();
		t.clickA();
		t.editor.setTool(t.editor.navigationTool);
		expect(t.calc.session.pendingBarStart).toBeNull();
		expect(t.lastBand()).toEqual([null]);
	});
});
