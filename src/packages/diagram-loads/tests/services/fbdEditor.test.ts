import { afterEach, describe, expect, it, vi } from 'vitest';
import { Vector2, Vector3 } from 'three';
import { AbstractToolStrategy, JointTool, BarTool, SupportTool } from '@packages-diagram-loads/services/fbd';
import { STRUCTURE_STYLE } from '@packages-diagram-loads/features/free-body-diagram-viewer/components';
import { followActiveTool } from '@packages-diagram-loads/features/free-body-diagram-viewer/quickActions/structureToolActions';
import { snapValue } from '@packages-diagram-loads/canvas/gridSnap';
import { makeStructureRig } from './structureRig';

const TOLERANCE = STRUCTURE_STYLE.CLICK_TOLERANCE_PX;

const setup = (options: Parameters<typeof makeStructureRig>[0] = {}) => {
	const t = makeStructureRig({ position: new Vector3(5, 5, 10), ...options });
	t.editor.initialize();
	const screenOf = (x: number, y: number, z: number) => t.picker.toClient(new Vector3(x, y, z), new Vector2())!;
	const canvas = t.element;
	const down = (x: number, y: number, button = 0, target: unknown = canvas) =>
		t.wrapper.pointer('pointerdown', x, y, button, { buttons: 1, target });
	const move = (x: number, y: number, buttons = 1) => t.wrapper.pointer('pointermove', x, y, 0, { buttons, target: canvas });
	const up = (x: number, y: number) => t.wrapper.pointer('pointerup', x, y, 0, { buttons: 0, target: canvas });
	const addJoint = (x: number, y: number, z: number) => t.calc.actions.addJoint({ x, y, z });
	/** the number of undo steps the history holds; undoes them all */
	const countUndo = () => {
		let count = 0;
		while (t.calc.history.undo()) {
			count++;
		}
		return count;
	};
	return { ...t, screenOf, down, move, up, addJoint, countUndo };
};

afterEach(() => {
	vi.restoreAllMocks();
});

describe('FBDEditorService routing', () => {
	it('stops a press on a joint, and leaves a press on empty space to the camera', () => {
		const t = setup();
		addJointAt(t);
		const s = t.screenOf(0, 0, 0);
		const onJoint = t.down(s.x, s.y);
		expect(onJoint.stopPropagation).toHaveBeenCalled();
		expect(onJoint.preventDefault).toHaveBeenCalled();
		t.up(s.x, s.y);
		const empty = t.down(700, 100);
		expect(empty.stopPropagation).not.toHaveBeenCalled();
	});

	it('ignores the right button and targets other than the canvas', () => {
		const t = setup();
		addJointAt(t);
		const s = t.screenOf(0, 0, 0);
		const right = t.down(s.x, s.y, 2);
		expect(right.stopPropagation).not.toHaveBeenCalled();
		t.up(s.x, s.y);
		expect(t.calc.session.selection).toBeNull();
		const other = t.down(s.x, s.y, 0, {});
		expect(other.stopPropagation).not.toHaveBeenCalled();
		t.up(s.x, s.y);
		expect(t.calc.session.selection).toBeNull();
	});

	it('stops listening when deactivated', () => {
		const t = setup();
		addJointAt(t);
		t.editor.deactivate();
		const s = t.screenOf(0, 0, 0);
		const event = t.down(s.x, s.y);
		expect(event.stopPropagation).not.toHaveBeenCalled();
	});
});

/**
 * where a free-view drag of a joint that started at `start`, pressed at its own screen point, puts it with the pointer
 * at `pointer`: start + (hit on the view plane through start - start), snapped
 */
function viewPlanePoint(t: ReturnType<typeof setup>, pointer: Vector2, start: Vector3, snap: number | null) {
	const hit = t.picker.pickOnViewPlaneExact(pointer.x, pointer.y, start, new Vector3())!;
	return {
		x: snapValue(hit.x, snap),
		y: snapValue(hit.y, snap),
		z: snapValue(hit.z, snap),
	};
}

/** one joint at the origin, drawn */
function addJointAt(t: ReturnType<typeof setup>) {
	const id = t.addJoint(0, 0, 0);
	t.frame();
	return id;
}

describe('FBDEditorService click and drag', () => {
	it('selects a joint on a click and leaves the store alone', () => {
		const t = setup();
		const id = addJointAt(t);
		const before = JSON.stringify(t.calc.store);
		const s = t.screenOf(0, 0, 0);
		t.down(s.x, s.y);
		t.move(s.x + 1, s.y);
		t.up(s.x + 1, s.y);
		expect(t.calc.session.selection).toEqual({ kind: 'joint', id });
		expect(JSON.stringify(t.calc.store)).toBe(before);
	});

	it('clears the selection on a click on empty space, but not after an orbit', () => {
		const t = setup();
		const id = addJointAt(t);
		t.calc.actions.select({ kind: 'joint', id });
		t.down(700, 100);
		t.move(700 + TOLERANCE + 20, 100);
		t.up(700 + TOLERANCE + 20, 100);
		expect(t.calc.session.selection).not.toBeNull();
		t.down(700, 100);
		t.up(700, 100);
		expect(t.calc.session.selection).toBeNull();
	});

	it('starts a drag past the tolerance and commits exactly one history step', () => {
		const t = setup();
		const id = addJointAt(t);
		t.calc.history.commit();
		const s = t.screenOf(0, 0, 0);
		const target = t.screenOf(1, 0, 0);
		t.down(s.x, s.y);
		t.move(s.x + TOLERANCE, s.y);
		expect(t.editor.isDragging).toBe(false);
		t.move(target.x, target.y);
		expect(t.editor.isDragging).toBe(true);
		t.up(target.x, target.y);
		expect(t.editor.isDragging).toBe(false);
		expect(t.calc.store.joints[id]).toEqual(viewPlanePoint(t, target, new Vector3(), null));
		expect(t.calc.session.selection).toEqual({ kind: 'joint', id });
		// the add and the drag
		expect(t.countUndo()).toBe(2);
	});

	it('moves a free-view drag on the view plane through the joint: x, y and z follow the pointer', () => {
		const t = setup();
		const id = t.addJoint(1, 0.5, -1);
		t.frame();
		const s = t.screenOf(1, 0.5, -1);
		t.down(s.x, s.y);
		for (const [dx, dy] of [[60, -20], [-40, -90], [25, 70]]) {
			const target = new Vector2(s.x + dx, s.y + dy);
			t.move(target.x, target.y);
			const joint = t.calc.store.joints[id];
			expect(joint).toEqual(viewPlanePoint(t, target, new Vector3(1, 0.5, -1), null));
			// the joint stays under the pointer, to 1 mm
			const client = t.screenOf(joint.x, joint.y, joint.z);
			expect(client.distanceTo(target)).toBeLessThan(0.5);
		}
		t.up(s.x + 25, s.y + 70);
		expect(t.calc.store.joints[id].y).not.toBe(0.5);
		expect(t.calc.store.joints[id].x).not.toBe(1);
	});

	it('weighs the axes by the camera: seen from above a screen-up drag moves X/Z, seen level it moves Y', () => {
		const dragUp = (position: Vector3) => {
			const t = setup({ position });
			const id = addJointAt(t);
			const s = t.screenOf(0, 0, 0);
			t.down(s.x, s.y);
			t.move(s.x, s.y - 100);
			t.up(s.x, s.y - 100);
			return t.calc.store.joints[id];
		};
		const fromAbove = dragUp(new Vector3(0, 20, 2));
		expect(Math.abs(fromAbove.z)).toBeGreaterThan(5 * Math.abs(fromAbove.y));
		const level = dragUp(new Vector3(0, 0.5, 15));
		expect(level.y).toBeGreaterThan(5 * (Math.abs(level.x) + Math.abs(level.z)));
	});

	it('snaps every coordinate of a free-view drag to the step', () => {
		const t = setup();
		t.state.snap = 0.5;
		const id = addJointAt(t);
		const s = t.screenOf(0, 0, 0);
		const target = t.screenOf(1.3, 0.8, -0.4);
		t.down(s.x, s.y);
		t.move(target.x, target.y);
		t.up(target.x, target.y);
		const joint = t.calc.store.joints[id];
		expect(joint).toEqual(viewPlanePoint(t, target, new Vector3(), 0.5));
		for (const value of [joint.x, joint.y, joint.z]) {
			expect(value / 0.5).toBeCloseTo(Math.round(value / 0.5), 9);
		}
	});

	it('draws no axis guide: the overlays hold only the rubber band during a drag', () => {
		const t = setup();
		addJointAt(t);
		const s = t.screenOf(0, 0, 0);
		t.down(s.x, s.y);
		t.move(s.x + 40, s.y - 30);
		expect(t.renderer.overlays.object.children).toHaveLength(1);
		t.up(s.x + 40, s.y - 30);
	});

	it('drags in the plane of a side view and keeps the depth', () => {
		const t = setup({ position: new Vector3(0, 0, 10), planeAxis: 'z' });
		t.state.free = false;
		const id = t.addJoint(1, 1, 0.5);
		t.frame();
		const s = t.screenOf(1, 1, 0.5);
		const target = t.screenOf(2, 3, 0.5);
		t.down(s.x, s.y);
		t.move(target.x, target.y);
		t.up(target.x, target.y);
		const joint = t.calc.store.joints[id];
		expect(joint.x).toBeCloseTo(2, 6);
		expect(joint.y).toBeCloseTo(3, 6);
		expect(joint.z).toBe(0.5);
	});

	it('moves both joints of a bar by the same delta and stretches the others', () => {
		const t = setup();
		const a = t.addJoint(0, 0, 0);
		const b = t.addJoint(2, 0, 0);
		const c = t.addJoint(0, 0, 2);
		const bar = t.calc.actions.addBar(a, b)!;
		t.calc.actions.addBar(a, c);
		t.frame();
		const press = t.screenOf(1, 0, 0);
		const target = t.screenOf(1, 1, 0);
		t.down(press.x, press.y);
		t.move(target.x, target.y);
		t.up(target.x, target.y);
		const { joints } = t.calc.store;
		expect(joints[a].y).toBeGreaterThan(0.5);
		// one delta for both ends
		expect(joints[b].x - joints[a].x).toBeCloseTo(2, 9);
		expect(joints[b].y).toBe(joints[a].y);
		expect(joints[b].z).toBe(joints[a].z);
		expect(joints[c]).toEqual({ x: 0, y: 0, z: 2 });
		expect(t.calc.session.selection).toEqual({ kind: 'bar', id: bar });
	});

	it('cancels a drag with Escape: exact start, no history step, the release does nothing', () => {
		const t = setup();
		const id = addJointAt(t);
		const s = t.screenOf(0, 0, 0);
		const target = t.screenOf(2, 0, 0);
		t.down(s.x, s.y);
		t.move(target.x, target.y);
		expect(t.calc.store.joints[id].x).not.toBe(0);
		expect(t.editor.handleEscape()).toBe(true);
		expect(t.calc.store.joints[id]).toEqual({ x: 0, y: 0, z: 0 });
		t.up(target.x, target.y);
		expect(t.calc.history.canUndo.value).toBe(false);
		expect(t.calc.session.selection).toBeNull();
	});

	it('cancels a drag when the view side changes', () => {
		const t = setup();
		const id = addJointAt(t);
		const s = t.screenOf(0, 0, 0);
		const target = t.screenOf(2, 0, 0);
		t.down(s.x, s.y);
		t.move(target.x, target.y);
		t.calc.actions.setView('top');
		expect(t.editor.isDragging).toBe(false);
		expect(t.calc.store.joints[id]).toEqual({ x: 0, y: 0, z: 0 });
	});

	it('blocks undo during a drag', () => {
		const t = setup();
		addJointAt(t);
		t.calc.history.commit();
		const s = t.screenOf(0, 0, 0);
		const target = t.screenOf(2, 0, 0);
		t.down(s.x, s.y);
		t.move(target.x, target.y);
		expect(t.calc.history.undo()).toBe(false);
		t.up(target.x, target.y);
		expect(t.calc.history.undo()).toBe(true);
	});
});

describe('FBDEditorService stale empty press', () => {
	it('lets a new press replace an empty one whose release was lost', () => {
		const t = setup();
		const id = addJointAt(t);
		const s = t.screenOf(0, 0, 0);
		t.down(700, 100);
		const event = t.down(s.x, s.y);
		expect(event.stopPropagation).toHaveBeenCalled();
		t.up(s.x, s.y);
		expect(t.calc.session.selection).toEqual({ kind: 'joint', id });
	});

	it('drops an empty press when a move shows no button is down, and hovers again', () => {
		const t = setup();
		const id = addJointAt(t);
		const s = t.screenOf(0, 0, 0);
		t.down(700, 100);
		t.move(s.x, s.y, 0);
		expect(t.calc.session.hover).toEqual({ kind: 'joint', id });
		t.calc.actions.select({ kind: 'joint', id });
		expect(t.editor.deleteSelection()).toBe(true);
	});
});

describe('FBDEditorService hover', () => {
	it('hovers the element under the pointer and clears on leave', () => {
		const t = setup();
		const id = addJointAt(t);
		const s = t.screenOf(0, 0, 0);
		t.move(s.x, s.y, 0);
		expect(t.calc.session.hover).toEqual({ kind: 'joint', id });
		expect(t.element.style.cursor).toBe('grab');
		t.move(700, 100, 0);
		expect(t.calc.session.hover).toBeNull();
		expect(t.element.style.cursor).toBe('');
		t.move(s.x, s.y, 0);
		t.pointer('pointerleave', 0, 0, 0);
		expect(t.calc.session.hover).toBeNull();
	});

	it('does not hover while a button that began elsewhere is down', () => {
		const t = setup();
		addJointAt(t);
		const s = t.screenOf(0, 0, 0);
		t.move(s.x, s.y, 1);
		expect(t.calc.session.hover).toBeNull();
	});
});

describe('FBDEditorService delete', () => {
	it('removes the support first, keeps the joint selected, then the joint with its bars; one step each', () => {
		const t = setup();
		const a = t.addJoint(0, 0, 0);
		const b = t.addJoint(2, 0, 0);
		t.calc.actions.addBar(a, b);
		t.calc.actions.setSupport(a, 'pinned');
		t.calc.history.commit();
		t.calc.actions.select({ kind: 'joint', id: a });
		expect(t.editor.deleteSelection()).toBe(true);
		expect(Object.keys(t.calc.store.supports)).toHaveLength(0);
		expect(t.calc.store.joints[a]).toBeDefined();
		expect(t.calc.session.selection).toEqual({ kind: 'joint', id: a });
		expect(t.editor.deleteSelection()).toBe(true);
		expect(t.calc.store.joints[a]).toBeUndefined();
		expect(Object.keys(t.calc.store.bars)).toHaveLength(0);
		expect(t.calc.session.selection).toBeNull();
		// step by step: the joint, then the support
		expect(t.calc.history.undo()).toBe(true);
		expect(t.calc.store.joints[a]).toBeDefined();
		expect(Object.keys(t.calc.store.bars)).toHaveLength(1);
		expect(Object.keys(t.calc.store.supports)).toHaveLength(0);
		expect(t.calc.history.undo()).toBe(true);
		expect(Object.keys(t.calc.store.supports)).toHaveLength(1);
	});

	it('removes only the bar of a selected bar, and clears a pending start of a deleted joint', () => {
		const t = setup();
		const a = t.addJoint(0, 0, 0);
		const b = t.addJoint(2, 0, 0);
		const bar = t.calc.actions.addBar(a, b)!;
		t.calc.actions.select({ kind: 'bar', id: bar });
		expect(t.editor.deleteSelection()).toBe(true);
		expect(Object.keys(t.calc.store.bars)).toHaveLength(0);
		expect(Object.keys(t.calc.store.joints)).toHaveLength(2);
		t.calc.actions.setPendingBarStart(a);
		t.calc.actions.select({ kind: 'joint', id: a });
		t.editor.deleteSelection();
		expect(t.calc.session.pendingBarStart).toBeNull();
	});

	it('does nothing with no selection or during a press', () => {
		const t = setup();
		const id = addJointAt(t);
		expect(t.editor.deleteSelection()).toBe(false);
		t.calc.actions.select({ kind: 'joint', id });
		const s = t.screenOf(0, 0, 0);
		t.down(s.x, s.y);
		expect(t.editor.deleteSelection()).toBe(false);
	});
});

describe('FBDEditorService Escape chain and tools', () => {
	it('goes selection, then active tool, then nothing', () => {
		const t = setup();
		// the viewer's watch: turning the tool off in the session puts the editor back on the navigation behaviour
		followActiveTool(t.calc.session, t.editor, { joint: new JointTool(), bar: new BarTool(), support: new SupportTool() }, t.editor.navigationTool);
		const id = addJointAt(t);
		t.calc.actions.select({ kind: 'joint', id });
		t.calc.actions.setActiveTool('bar');
		expect(t.editor.tool.id).toBe('bar');
		expect(t.editor.handleEscape()).toBe(true);
		expect(t.calc.session.selection).toBeNull();
		expect(t.calc.session.activeTool).toBe('bar');
		expect(t.editor.handleEscape()).toBe(true);
		expect(t.calc.session.activeTool).toBeNull();
		expect(t.editor.tool).toBe(t.editor.navigationTool);
		expect(t.editor.handleEscape()).toBe(false);
	});

	it('asks the tool before the selection, and routes clicks to it', () => {
		class FakeTool extends AbstractToolStrategy {
			readonly id = 'joint';
			readonly cursor = 'crosshair';
			activate = vi.fn();
			deactivate = vi.fn();
			onEscape = vi.fn(() => true);
			onEmptyClick = vi.fn();
			onPointerMove = vi.fn();
		}
		const t = setup();
		const id = addJointAt(t);
		const tool = new FakeTool();
		t.editor.setTool(tool);
		expect(tool.activate).toHaveBeenCalledTimes(1);
		t.calc.actions.select({ kind: 'joint', id });
		expect(t.editor.handleEscape()).toBe(true);
		expect(t.calc.session.selection).not.toBeNull();
		t.down(700, 100);
		t.up(700, 100);
		expect(tool.onEmptyClick).toHaveBeenCalledWith(expect.anything(), 700, 100);
		t.move(650, 100, 0);
		expect(tool.onPointerMove).toHaveBeenCalled();
		expect(t.element.style.cursor).toBe('crosshair');
		t.editor.setTool(t.editor.navigationTool);
		expect(tool.deactivate).toHaveBeenCalledTimes(1);
	});
});
