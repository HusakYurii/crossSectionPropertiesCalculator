import { describe, expect, it } from 'vitest';
import { VIEW_CAMERA, ViewCameras } from '@packages-diagram-loads/canvas/core/ViewCameras';

describe('ViewCameras', () => {
	it('starts in perspective, at the 45 degree field of view', () => {
		const cameras = new ViewCameras();
		expect(cameras.projection).toBe('perspective');
		expect(cameras.camera).toBe(cameras.perspective);
		expect(cameras.perspective.fov).toBe(45);
	});

	it('follows the canvas: the perspective aspect, the orthographic frustum in CSS px', () => {
		const cameras = new ViewCameras();
		cameras.setViewport(800, 600, 50);
		expect(cameras.perspective.aspect).toBeCloseTo(800 / 600, 12);
		expect(cameras.perspective.fov).toBe(50);
		const { left, right, top, bottom } = cameras.orthographic;
		expect([left, right, top, bottom]).toEqual([-400, 400, 300, -300]);
		expect([cameras.viewportWidth, cameras.viewportHeight]).toEqual([800, 600]);
	});

	it('ignores a canvas without size', () => {
		const cameras = new ViewCameras();
		cameras.setViewport(800, 600);
		cameras.setViewport(0, 0);
		expect(cameras.viewportHeight).toBe(600);
	});

	it('switches the projection in the pose of the camera it leaves', () => {
		const cameras = new ViewCameras();
		cameras.perspective.position.set(1, 2, 3);
		cameras.perspective.lookAt(0, 0, 0);
		const ortho = cameras.setProjection('orthographic');
		expect(ortho).toBe(cameras.orthographic);
		expect(cameras.camera).toBe(cameras.orthographic);
		expect(ortho.position.toArray()).toEqual([1, 2, 3]);
		expect(ortho.quaternion.equals(cameras.perspective.quaternion)).toBe(true);
	});

	it('fits the perspective near and far planes to the distance, never closer than MIN_NEAR', () => {
		const cameras = new ViewCameras();
		for (const distance of [0.05, 1, 12, 480]) {
			cameras.updateClipPlanes(distance, distance + 400);
			const { near, far } = cameras.perspective;
			expect(near).toBe(Math.max(distance * VIEW_CAMERA.NEAR_FRACTION, VIEW_CAMERA.MIN_NEAR));
			expect(near).toBeLessThan(distance);
			expect(far).toBe(distance + 400);
		}
		// the orthographic planes are fixed around the standoff
		expect(cameras.orthographic.far).toBe(2 * VIEW_CAMERA.ORTHO_STANDOFF);
	});
});
