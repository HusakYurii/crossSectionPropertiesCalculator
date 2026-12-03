import { describe, expect, it } from 'vitest';
import { Vector2, Vector3 } from 'three';
import { WorkPlanePicker } from '@packages-diagram-loads/canvas/services/WorkPlanePicker';
import type { GridAxis } from '@packages-diagram-loads/canvas/primitives/Grid3D.types';
import { VIEWPORT, makeRig } from './viewTestRig';

const setup = (axis: GridAxis, position: Vector3) => {
	const rig = makeRig({ position });
	const picker = new WorkPlanePicker({ getCamera: () => rig.orbit.camera, domElement: rig.element, getPlaneAxis: () => axis });
	return { ...rig, picker };
};

describe('WorkPlanePicker', () => {
	it('picks the floor under the pointer and gives its pixel back', () => {
		const t = setup('y', new Vector3(5, 5, 10));
		const point = t.picker.pickExact(250, 420, new Vector3())!;
		expect(point.y).toBe(0);
		const client = t.picker.toClient(point, new Vector2())!;
		expect(client.x).toBeCloseTo(250, 9);
		expect(client.y).toBeCloseTo(420, 9);
	});

	it('snaps to the step, in m, or rounds to 1 mm with the magnet off', () => {
		const t = setup('y', new Vector3(5, 5, 10));
		const exact = t.picker.pickExact(333, 377, new Vector3())!;
		const snapped = t.picker.pick(333, 377, 0.5, new Vector3())!;
		expect(snapped.x).toBe(Math.round(exact.x / 0.5) * 0.5 || 0);
		expect(snapped.z).toBe(Math.round(exact.z / 0.5) * 0.5 || 0);
		expect(snapped.y).toBe(0);
		const rounded = t.picker.pick(333, 377, null, new Vector3())!;
		expect(Math.abs(rounded.x - exact.x)).toBeLessThanOrEqual(0.0005 + 1e-12);
	});

	it('picks in the plane of a side view with the orthographic camera', () => {
		const t = setup('z', new Vector3(0, 0, 10));
		t.orbit.setProjection('orthographic');
		t.orbit.zoomTo(50);
		const center = t.picker.pickExact(VIEWPORT.width / 2, VIEWPORT.height / 2, new Vector3())!;
		const right = t.picker.pickExact(VIEWPORT.width / 2 + 50, VIEWPORT.height / 2, new Vector3())!;
		expect(center.z).toBe(0);
		// 50 px at 50 px per m is 1 m
		expect(right.x - center.x).toBeCloseTo(1, 9);
		expect(right.y - center.y).toBeCloseTo(0, 9);
	});

	it('gives null where the pointer misses the plane: above the horizon', () => {
		const t = setup('y', new Vector3(0, 1, 10));
		expect(t.picker.pickExact(VIEWPORT.width / 2, 0, new Vector3())).toBeNull();
	});
});
