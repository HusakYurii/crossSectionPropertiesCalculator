import { describe, expect, it } from 'vitest';
import { Ray, Vector2, Vector3, type OrthographicCamera } from 'three';
import { ViewCameras } from '@packages-diagram-loads/canvas/core/ViewCameras';
import {
	clientToNdc,
	getCssPxPerUnitAt,
	getOrthoZoomForCssPxPerUnit,
	getPointerRay,
	intersectAxisPlane,
	ndcToClient,
	worldToClient,
} from '@packages-diagram-loads/canvas/viewportMath';
import type { GridAxis } from '@packages-diagram-loads/canvas/primitives/Grid3D.types';
import type { ViewCamera } from '@packages-diagram-loads/canvas/viewportMath.types';
import { RECT, VIEWPORT } from './viewTestRig';

const AXES: GridAxis[] = ['x', 'y', 'z'];

/** the unit vector along an axis, times `length` */
const along = (axis: GridAxis, length = 1) => new Vector3().setComponent(AXES.indexOf(axis), length);

/** two unit vectors lying in the plane perpendicular to `axis` */
const inPlane = (axis: GridAxis): [Vector3, Vector3] => {
	const [a, b] = AXES.filter((other) => other !== axis);
	return [along(a), along(b)];
};

/** the cameras, the active one looking at `target` from `from` (a world direction, scaled to the distance) */
const makeCameras = (projection: 'perspective' | 'orthographic', from: Vector3, target = new Vector3(), zoom = 37) => {
	const cameras = new ViewCameras();
	cameras.setViewport(VIEWPORT.width, VIEWPORT.height);
	cameras.setProjection(projection);
	const camera = cameras.camera;
	camera.position.copy(target).add(from);
	// a camera looking along Y needs another up to know its roll
	if (Math.abs(from.clone().normalize().y) > 0.99) {
		camera.up.set(0, 0, -1);
	}
	camera.lookAt(target);
	if (projection === 'orthographic') {
		camera.zoom = zoom;
		camera.updateProjectionMatrix();
	}
	camera.updateMatrixWorld();
	return camera;
};

const pick = (camera: ViewCamera, client: Vector2, axis: GridAxis, offset = 0) => {
	const ray = getPointerRay(camera, clientToNdc(RECT, client.x, client.y, new Vector2())!, new Ray());
	return intersectAxisPlane(ray, axis, offset, new Vector3());
};

describe('getCssPxPerUnitAt with the orthographic camera', () => {
	it('is the zoom: the frustum is the canvas in CSS px, so zoom is CSS px per m', () => {
		const camera = makeCameras('orthographic', new Vector3(0, 0, 1000), new Vector3(), 37);
		expect(getCssPxPerUnitAt(camera, new Vector3(), VIEWPORT.height)).toBeCloseTo(37, 12);
	});

	it('is the same at every depth and every place', () => {
		const camera = makeCameras('orthographic', new Vector3(3, 4, 1000), new Vector3(), 12.5);
		for (const point of [new Vector3(), new Vector3(50, -20, 300), new Vector3(-7, 1, -400)]) {
			expect(getCssPxPerUnitAt(camera, point, VIEWPORT.height)).toBeCloseTo(12.5, 12);
		}
	});

	it('getOrthoZoomForCssPxPerUnit is its inverse, and NaN without a canvas', () => {
		const camera = makeCameras('orthographic', new Vector3(0, 0, 1000)) as OrthographicCamera;
		camera.zoom = getOrthoZoomForCssPxPerUnit(camera, 81, VIEWPORT.height);
		camera.updateProjectionMatrix();
		expect(getCssPxPerUnitAt(camera, new Vector3(), VIEWPORT.height)).toBeCloseTo(81, 12);
		expect(getOrthoZoomForCssPxPerUnit(camera, 81, 0)).toBeNaN();
		expect(getOrthoZoomForCssPxPerUnit(camera, 0, VIEWPORT.height)).toBeNaN();
	});
});

describe('clientToNdc / ndcToClient', () => {
	it('are each other\'s inverse', () => {
		const rect = { left: 10, top: 20, width: 300, height: 200 };
		const ndc = clientToNdc(rect, 85, 170, new Vector2())!;
		expect(ndc.toArray()).toEqual([-0.5, -0.5]);
		expect(ndcToClient(rect, ndc.x, ndc.y, new Vector2()).toArray()).toEqual([85, 170]);
		expect(clientToNdc({ ...rect, width: 0 }, 1, 1, new Vector2())).toBeNull();
	});
});

describe('intersectAxisPlane', () => {
	it('meets the plane from either side, exactly on it', () => {
		const down = new Ray(new Vector3(0.1, 7, 0.3), new Vector3(0.2, -1, 0.1).normalize());
		const hit = intersectAxisPlane(down, 'y', 0, new Vector3())!;
		expect(hit.y).toBe(0);
		expect(hit.x).toBeCloseTo(0.1 + 0.2 * 7, 12);
		const up = new Ray(new Vector3(0, -3, 0), new Vector3(0, 1, 0));
		expect(intersectAxisPlane(up, 'y', 0, new Vector3())!.toArray()).toEqual([0, 0, 0]);
		expect(intersectAxisPlane(up, 'y', 2.5, new Vector3())!.y).toBe(2.5);
	});

	it('is null along the plane and away from it', () => {
		expect(intersectAxisPlane(new Ray(new Vector3(0, 1, 0), new Vector3(1, 0, 0)), 'y', 0, new Vector3())).toBeNull();
		expect(intersectAxisPlane(new Ray(new Vector3(0, 1, 0), new Vector3(0, 1, 0)), 'y', 0, new Vector3())).toBeNull();
	});
});

describe('screen <-> world on the grid planes', () => {
	const cases = (['perspective', 'orthographic'] as const).flatMap((projection) =>
		AXES.map((axis) => ({ projection, axis })),
	);

	for (const { projection, axis } of cases) {
		describe(`${projection}, plane perpendicular to ${axis}`, () => {
			// a slanted view for the round trip, a straight one for the lengths
			const [u, v] = inPlane(axis);
			const slanted = along(axis, 9).add(u.clone().multiplyScalar(4)).add(v.clone().multiplyScalar(-3));
			const straight = along(axis, projection === 'orthographic' ? 1000 : 12);
			const target = u.clone().multiplyScalar(1.5).add(v.clone().multiplyScalar(-0.5));
			const points = [new Vector3(), u.clone().multiplyScalar(2.3), v.clone().multiplyScalar(-1.7), u.clone().add(v).multiplyScalar(0.01)].map((p) => p.add(target));

			it('a point of the plane goes to the screen and back to itself', () => {
				const camera = makeCameras(projection, slanted, target);
				for (const point of points) {
					const client = worldToClient(camera, point, RECT, new Vector2())!;
					const back = pick(camera, client, axis)!;
					expect(back.distanceTo(point)).toBeLessThan(1e-9);
					expect(back[axis]).toBe(0);
				}
			});

			it('looking straight at the plane, 1 m on it is the measured scale in px, anywhere on it', () => {
				const camera = makeCameras(projection, straight, target);
				const scale = getCssPxPerUnitAt(camera, target, VIEWPORT.height);
				for (const point of points) {
					for (const step of [u, v]) {
						const a = worldToClient(camera, point, RECT, new Vector2())!;
						const b = worldToClient(camera, point.clone().add(step), RECT, new Vector2())!;
						expect(a.distanceTo(b)).toBeCloseTo(scale, 9);
					}
				}
			});
		});
	}

	it('the orthographic picture of 1 m does not depend on how far it is from the plane', () => {
		const camera = makeCameras('orthographic', new Vector3(0, 0, 1000), new Vector3(), 20);
		const near = [new Vector3(0, 0, 300), new Vector3(1, 0, 300)].map((p) => worldToClient(camera, p, RECT, new Vector2())!);
		const far = [new Vector3(0, 0, -300), new Vector3(1, 0, -300)].map((p) => worldToClient(camera, p, RECT, new Vector2())!);
		expect(near[0].distanceTo(near[1])).toBeCloseTo(20, 9);
		expect(far[0].distanceTo(far[1])).toBeCloseTo(20, 9);
	});

	it('a point behind the perspective camera has no place on screen', () => {
		const camera = makeCameras('perspective', new Vector3(0, 0, 10));
		expect(worldToClient(camera, new Vector3(0, 0, 20), RECT, new Vector2())).toBeNull();
	});
});
