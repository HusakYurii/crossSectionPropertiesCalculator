import { describe, expect, it } from 'vitest';
import { Vector2, Vector3 } from 'three';
import { ndcToClient } from '@packages-diagram-loads/canvas/viewportMath';
import { STRUCTURE_STYLE } from '@packages-diagram-loads/features/free-body-diagram-viewer/components';
import { makeStructureRig } from './structureRig';

const R = STRUCTURE_STYLE.JOINT_HIT_RADIUS_PX;

const setup = (position = new Vector3(5, 5, 10)) => {
	const t = makeStructureRig({ position });
	const screenOf = (x: number, y: number, z: number) => t.picker.toClient(new Vector3(x, y, z), new Vector2())!;
	return { ...t, screenOf };
};

describe('FBDStructureHitTester', () => {
	it('hits a joint within the radius and not beyond it', () => {
		const t = setup();
		const id = t.calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		const s = t.screenOf(0, 0, 0);
		expect(t.hitTester.hitAt(s.x + R - 1, s.y)).toEqual({ kind: 'joint', id });
		expect(t.hitTester.hitAt(s.x, s.y - (R - 1))).toEqual({ kind: 'joint', id });
		expect(t.hitTester.hitAt(s.x + R + 1, s.y)).toBeNull();
	});

	it('picks the nearer joint on screen', () => {
		const t = setup();
		const a = t.calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		const b = t.calc.actions.addJoint({ x: 0.05, y: 0, z: 0 });
		const sb = t.screenOf(0.05, 0, 0);
		expect(t.hitTester.hitAt(sb.x, sb.y)).toEqual({ kind: 'joint', id: b });
		const sa = t.screenOf(0, 0, 0);
		expect(t.hitTester.hitAt(sa.x, sa.y)).toEqual({ kind: 'joint', id: a });
	});

	it('lets a joint win over a bar under it, and hits a bar by its middle', () => {
		const t = setup();
		const a = t.calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		const b = t.calc.actions.addJoint({ x: 3, y: 0, z: 0 });
		const bar = t.calc.actions.addBar(a, b)!;
		const end = t.screenOf(0, 0, 0);
		expect(t.hitTester.hitAt(end.x, end.y)).toEqual({ kind: 'joint', id: a });
		const middle = t.screenOf(1.5, 0, 0);
		expect(t.hitTester.hitAt(middle.x, middle.y)).toEqual({ kind: 'bar', id: bar });
		expect(t.hitTester.hitAt(middle.x, middle.y + STRUCTURE_STYLE.BAR_HIT_RADIUS_PX + 3)).toBeNull();
	});

	it('resolves the centre of a support glyph to its joint', () => {
		const t = setup();
		const id = t.calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		const supportId = t.calc.actions.setSupport(id, 'pinned')!;
		t.frame();
		const center = t.renderer.getSupportHitCenter(supportId, new Vector3())!;
		const c = t.picker.toClient(center, new Vector2())!;
		const j = t.screenOf(0, 0, 0);
		// the glyph's middle is outside the joint's own radius, so only the support can have been hit
		expect(Math.hypot(c.x - j.x, c.y - j.y)).toBeGreaterThan(R);
		expect(t.hitTester.hitAt(c.x, c.y)).toEqual({ kind: 'joint', id });
	});

	it('never hits an element behind the camera', () => {
		const t = setup();
		const behind = t.calc.actions.addJoint({ x: 5, y: 5, z: 20 });
		const other = t.calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		t.calc.actions.addBar(behind, other);
		expect(t.picker.toClient(new Vector3(5, 5, 20), new Vector2())).toBeNull();
		// where the joint behind the camera would show if it were mirrored through the eye
		const mirrored = new Vector3(5, 5, 20).project(t.getCamera());
		const rect = { left: 0, top: 0, width: 800, height: 600 };
		const client = ndcToClient(rect, mirrored.x, mirrored.y, new Vector2());
		expect(t.hitTester.hitAt(client.x, client.y)).toBeNull();
		// the bar has an end behind the camera, so it is skipped, wherever the cursor is
		for (const x of [100, 400, 700]) {
			for (const y of [100, 300, 500]) {
				const hit = t.hitTester.hitAt(x, y);
				expect(hit === null || (hit.kind === 'joint' && hit.id === other)).toBe(true);
			}
		}
	});

	it('uses the same px radius at every zoom', () => {
		for (const position of [new Vector3(5, 5, 10), new Vector3(2, 2, 4), new Vector3(20, 20, 40)]) {
			const t = setup(position);
			const id = t.calc.actions.addJoint({ x: 0, y: 0, z: 0 });
			const s = t.screenOf(0, 0, 0);
			expect(t.hitTester.hitAt(s.x + R - 1, s.y)).toEqual({ kind: 'joint', id });
			expect(t.hitTester.hitAt(s.x + R + 1, s.y)).toBeNull();
		}
	});
});
