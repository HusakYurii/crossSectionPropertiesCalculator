import { describe, expect, it, vi } from 'vitest';
import { Vector2, Vector3 } from 'three';
import { JointTool } from '@packages-diagram-loads/services/fbd';
import { makeStructureRig } from './structureRig';
import { VIEWPORT } from '../canvas/viewTestRig';

const setup = (options: Parameters<typeof makeStructureRig>[0] = {}) => {
	const t = makeStructureRig({ position: new Vector3(5, 5, 10), ...options });
	t.editor.initialize();
	t.editor.setTool(new JointTool());
	const screenOf = (x: number, y: number, z: number) => t.picker.toClient(new Vector3(x, y, z), new Vector2())!;
	const click = (x: number, y: number) => {
		t.wrapper.pointer('pointerdown', x, y, 0, { buttons: 1, target: t.element });
		t.wrapper.pointer('pointerup', x, y, 0, { buttons: 0, target: t.element });
	};
	const joints = () => Object.values(t.calc.store.joints);
	const countUndo = () => {
		let count = 0;
		while (t.calc.history.undo()) {
			count++;
		}
		return count;
	};
	return { ...t, screenOf, click, joints, countUndo };
};

describe('JointTool', () => {
	it('creates a snapped joint on the view plane through the orbit target, selects it and makes one undo step', () => {
		const t = setup();
		t.state.snap = 1;
		const s = t.screenOf(2.4, 0, -0.6);
		t.click(s.x, s.y);
		const expected = t.picker.pickOnViewPlane(s.x, s.y, t.orbit.controls.target, 1, new Vector3())!;
		expect(t.joints()).toEqual([{ x: expected.x, y: expected.y, z: expected.z }]);
		const id = Object.keys(t.calc.store.joints)[0];
		expect(t.calc.session.selection).toEqual({ kind: 'joint', id });
		expect(t.countUndo()).toBe(1);
	});

	it('places off the floor in the free view: above the screen centre is higher, the centre is the orbit target', () => {
		const t = setup();
		t.state.snap = null;
		t.click(VIEWPORT.width / 2, VIEWPORT.height / 2 - 150);
		t.click(VIEWPORT.width / 2, VIEWPORT.height / 2);
		const [above, center] = t.joints();
		expect(above.y).toBeGreaterThan(0.5);
		const target = t.orbit.controls.target;
		expect(center.x).toBeCloseTo(target.x, 3);
		expect(center.y).toBeCloseTo(target.y, 3);
		expect(center.z).toBeCloseTo(target.z, 3);
	});

	it('rounds to 1 mm with the magnet off', () => {
		const t = setup();
		t.state.snap = null;
		const exact = t.picker.pickOnViewPlaneExact(333, 377, t.orbit.controls.target, new Vector3())!;
		t.click(333, 377);
		const [joint] = t.joints();
		expect(Math.abs(joint.x - exact.x)).toBeLessThanOrEqual(0.0005 + 1e-12);
		expect(Math.abs(joint.y - exact.y)).toBeLessThanOrEqual(0.0005 + 1e-12);
		expect(Math.abs(joint.z - exact.z)).toBeLessThanOrEqual(0.0005 + 1e-12);
		expect(joint.x * 1000).toBeCloseTo(Math.round(joint.x * 1000), 9);
	});

	it('changes nothing when the ray misses the plane of a side view', () => {
		// a camera near the floor level: the top of the screen looks above the horizon
		const t = setup({ position: new Vector3(0, 1, 10) });
		t.state.free = false;
		t.state.snap = 1;
		t.click(400, 1);
		expect(t.joints()).toHaveLength(0);
		expect(t.calc.session.selection).toBeNull();
		expect(t.calc.history.canUndo.value).toBe(false);
	});

	it('shows the cursor preview with its X, Y, Z over empty space, and hides it over a joint and when switched off', () => {
		const t = setup();
		t.state.snap = 1;
		const hover = (x: number, y: number) => t.wrapper.pointer('pointermove', x, y, 0, { buttons: 0, target: t.element });
		hover(300, 200);
		const expected = t.picker.pickOnViewPlane(300, 200, t.orbit.controls.target, 1, new Vector3())!;
		expect(t.renderer.overlays.cursorPoint?.toArray()).toEqual(expected.toArray());
		t.calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		t.frame();
		const s = t.screenOf(0, 0, 0);
		hover(s.x, s.y);
		expect(t.renderer.overlays.cursorPoint).toBeNull();
		hover(300, 200);
		expect(t.renderer.overlays.cursorPoint).not.toBeNull();
		t.editor.setTool(t.editor.navigationTool);
		expect(t.renderer.overlays.cursorPoint).toBeNull();
	});

	it('selects the existing joint on a second click at the same snapped point', () => {
		const t = setup();
		t.state.snap = 1;
		const s = t.screenOf(0, 0, 0);
		t.click(s.x, s.y);
		const id = Object.keys(t.calc.store.joints)[0];
		t.calc.actions.select(null);
		const commit = vi.spyOn(t.calc.history, 'commit');
		// the joint is not drawn yet, so the press goes to the tool
		t.click(s.x + 3, s.y + 3);
		expect(commit).not.toHaveBeenCalled();
		expect(t.joints()).toHaveLength(1);
		expect(t.calc.session.selection).toEqual({ kind: 'joint', id });
		expect(t.countUndo()).toBe(1);
	});

	it('puts the joint on the plane of a side view', () => {
		const t = setup({ planeAxis: 'z' });
		t.state.free = false;
		t.state.snap = 1;
		const s = t.screenOf(2, 1, 0);
		t.click(s.x, s.y);
		expect(t.joints()).toHaveLength(1);
		expect(t.joints()[0].z).toBe(0);
	});

	it('selects a clicked joint instead of creating one', () => {
		const t = setup();
		t.state.snap = 1;
		const id = t.calc.actions.addJoint({ x: 3, y: 0, z: 0 });
		t.calc.history.commit();
		t.frame();
		const s = t.screenOf(3, 0, 0);
		t.click(s.x, s.y);
		expect(t.joints()).toHaveLength(1);
		expect(t.calc.session.selection).toEqual({ kind: 'joint', id });
	});

	it('undo removes the joint and prunes the selection', () => {
		const t = setup();
		t.state.snap = 1;
		const s = t.screenOf(1, 0, 1);
		t.click(s.x, s.y);
		expect(t.calc.history.undo()).toBe(true);
		expect(t.joints()).toHaveLength(0);
		expect(t.calc.session.selection).toBeNull();
	});
});
