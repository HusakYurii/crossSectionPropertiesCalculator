import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { getLookQuaternion } from '@packages-diagram-loads/canvas/cameraMath';

describe('getLookQuaternion', () => {
	it('looks along -direction with up on screen', () => {
		const q = getLookQuaternion({ x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, new Quaternion());
		const forward = new Vector3(0, 0, -1).applyQuaternion(q);
		const up = new Vector3(0, 1, 0).applyQuaternion(q);
		const right = new Vector3(1, 0, 0).applyQuaternion(q);
		expect(forward.distanceTo(new Vector3(0, 1, 0))).toBeCloseTo(0, 9);
		expect(up.distanceTo(new Vector3(0, 0, 1))).toBeCloseTo(0, 9);
		expect(right.distanceTo(new Vector3(1, 0, 0))).toBeCloseTo(0, 9);
	});

	it('agrees with Object3D.lookAt', () => {
		const camera = new PerspectiveCamera();
		camera.up.set(0, 0, 1);
		camera.position.set(5, -10, 5);
		camera.lookAt(0, 0, 0);
		const q = getLookQuaternion(new Vector3(5, -10, 5), { x: 0, y: 0, z: 1 }, new Quaternion());
		expect(Math.abs(q.dot(camera.quaternion))).toBeCloseTo(1, 9);
	});

	it('keeps X x Y = Z for the world axes', () => {
		expect(new Vector3(1, 0, 0).cross(new Vector3(0, 1, 0)).toArray()).toEqual([0, 0, 1]);
	});
});
