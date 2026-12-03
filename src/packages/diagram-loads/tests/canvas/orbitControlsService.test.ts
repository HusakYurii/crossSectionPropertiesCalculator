import { describe, expect, it } from 'vitest';
import { Ray, Vector2, Vector3 } from 'three';
import { ZOOM_SCALE } from '@packages-diagram-loads/canvas/services/OrbitControlsService';
import { VIEW_CAMERA } from '@packages-diagram-loads/canvas/core/ViewCameras';
import { GRID } from '@packages-diagram-loads/canvas/primitives/Grid3D';
import {
	clientToNdc,
	getCssPxPerUnitAt,
	getCssPxPerUnitForGridStep,
	getPointerRay,
	getScalePoint,
	intersectAxisPlane,
	worldToClient,
} from '@packages-diagram-loads/canvas/viewportMath';
import { ALIGNED_FRAMES } from '@packages-diagram-loads/features/services/camera-controls/viewFrames';
import { RECT, VIEWPORT, makeRig } from './viewTestRig';

const DURATION_MS = 300;
const START = new Vector3(5, 5, 10);

const top = ALIGNED_FRAMES.top[0];
const front = ALIGNED_FRAMES.front[0];
const CLOSE = 1e-3;

/** the client px of a world point in the rig's current camera */
const clientOf = (rig: ReturnType<typeof makeRig>, point: Vector3) => {
	rig.orbit.camera.updateMatrixWorld();
	return worldToClient(rig.orbit.camera, point, RECT, new Vector2())!;
};

/** the point of the plane perpendicular to `axis` under client (x, y) */
const pickOn = (rig: ReturnType<typeof makeRig>, x: number, y: number, axis: 'x' | 'y' | 'z') => {
	const camera = rig.orbit.camera;
	camera.updateMatrixWorld();
	const ray = getPointerRay(camera, clientToNdc(RECT, x, y, new Vector2())!, new Ray());
	return intersectAxisPlane(ray, axis, 0, new Vector3())!;
};

describe('OrbitControlsService.lookFrom', () => {
	it('with no duration lands at once, keeps the distance and leaves the controls on', () => {
		const t = makeRig();
		t.orbit.lookFrom(front.direction, front.screenUp, 0);
		expect(t.viewDirection().distanceTo(front.direction)).toBeLessThan(CLOSE);
		expect(t.orbit.camera.position.length()).toBeCloseTo(START.length(), 6);
		expect(t.orbit.controls.enabled).toBe(true);
	});

	it('turns the controls off during the turn and back on at its end, and the pose survives later updates', () => {
		const t = makeRig();
		t.orbit.lookFrom(top.direction, top.screenUp, DURATION_MS);
		t.frames(5);
		expect(t.orbit.controls.enabled).toBe(false);
		t.frames(30);
		expect(t.orbit.controls.enabled).toBe(true);
		t.frames(100);
		expect(t.viewDirection().distanceTo(top.direction)).toBeLessThan(CLOSE);
		// the top view has the front (+Z) at the bottom of the screen
		const screenUp = new Vector3(0, 1, 0).applyQuaternion(t.orbit.camera.quaternion);
		expect(screenUp.distanceTo(new Vector3(0, 0, -1))).toBeLessThan(CLOSE);
	});

	it('keeps looking at the target in the middle of the turn', () => {
		const t = makeRig();
		t.orbit.lookFrom(top.direction, top.screenUp, DURATION_MS);
		t.frames(9);
		const forward = new Vector3(0, 0, -1).applyQuaternion(t.orbit.camera.quaternion);
		expect(forward.distanceTo(t.viewDirection().negate())).toBeLessThan(1e-6);
	});

	it('calls onTurn on every frame of the turn and onArrive once, in the end pose', () => {
		const t = makeRig();
		const turns: Vector3[] = [];
		let arrivals = 0;
		t.orbit.lookFrom(top.direction, top.screenUp, DURATION_MS, {
			onTurn: (direction) => turns.push(direction.clone()),
			onArrive: () => {
				arrivals++;
				expect(t.viewDirection().distanceTo(top.direction)).toBeLessThan(CLOSE);
			},
		});
		t.frames(5);
		expect(turns.length).toBe(5);
		expect(arrivals).toBe(0);
		t.frames(40);
		expect(arrivals).toBe(1);
		expect(turns.at(-1)!.distanceTo(top.direction)).toBeLessThan(CLOSE);
	});

	it('a second call during a turn does not leave the controls off, and drops the hooks of the first', () => {
		const t = makeRig();
		let firstArrived = false;
		t.orbit.lookFrom(top.direction, top.screenUp, DURATION_MS, { onArrive: () => (firstArrived = true) });
		t.frames(5);
		t.orbit.lookFrom(front.direction, front.screenUp, DURATION_MS);
		t.frames(40);
		expect(t.orbit.controls.enabled).toBe(true);
		expect(t.viewDirection().distanceTo(front.direction)).toBeLessThan(CLOSE);
		expect(firstArrived).toBe(false);
	});

	it('reset zoom during a turn is kept', () => {
		const t = makeRig({ getResetScale: () => 20 });
		t.orbit.fitToBounds({ isEmpty: () => false, getBoundingSphere: (s: { center: Vector3; radius: number }) => Object.assign(s, { center: new Vector3(), radius: 50 }) } as never);
		t.orbit.lookFrom(top.direction, top.screenUp, DURATION_MS);
		t.frames(5);
		t.orbit.resetZoom();
		t.frames(40);
		expect(t.orbit.scale).toBeCloseTo(20, 6);
	});

	it('disable() during a turn is not undone when the turn ends', () => {
		const t = makeRig();
		t.orbit.lookFrom(top.direction, top.screenUp, DURATION_MS);
		t.orbit.disable();
		t.frames(40);
		expect(t.orbit.controls.enabled).toBe(false);
	});

	it('a drag held through the turn keeps the controls off until it ends, so it cannot jump', () => {
		const t = makeRig();
		t.orbit.controls.dispatchEvent({ type: 'start' });
		t.orbit.lookFrom(top.direction, top.screenUp, DURATION_MS);
		t.frames(40);
		expect(t.orbit.controls.enabled).toBe(false);
		t.orbit.controls.dispatchEvent({ type: 'end' });
		expect(t.orbit.controls.enabled).toBe(true);
	});

	it('a drag that ended during the turn gives the controls back at its end', () => {
		const t = makeRig();
		t.orbit.controls.dispatchEvent({ type: 'start' });
		t.orbit.lookFrom(top.direction, top.screenUp, DURATION_MS);
		t.frames(5);
		t.orbit.controls.dispatchEvent({ type: 'end' });
		t.frames(40);
		expect(t.orbit.controls.enabled).toBe(true);
	});
});

describe('OrbitControlsService zoom', () => {
	it('reset zoom goes to the scale getResetScale gives, else to the opening distance', () => {
		let reset = 30;
		const t = makeRig({ getResetScale: () => reset });
		t.orbit.resetZoom();
		expect(t.orbit.scale).toBeCloseTo(30, 9);
		reset = NaN;
		t.orbit.resetZoom();
		expect(t.orbit.camera.position.length()).toBeCloseTo(START.length(), 6);
	});

	it('reset zoom with a raised target lands the scale bar on the reset step, measured where it measures', () => {
		const reset = getCssPxPerUnitForGridStep(1);
		const pivot = new Vector3();
		const t = makeRig({
			target: new Vector3(0, 2, 0),
			getResetScale: () => reset,
			getZoomPivot: () => getScalePoint(t.orbit.camera.position, t.orbit.controls.target, pivot, 'y'),
		});
		t.orbit.resetZoom();
		const scalePoint = getScalePoint(t.orbit.camera.position, t.orbit.controls.target, new Vector3(), 'y');
		expect(getCssPxPerUnitAt(t.orbit.camera, scalePoint, VIEWPORT.height)).toBeCloseTo(reset, 9);
		// the target went down to the floor along the view: the middle of the screen is still the middle
		expect(t.orbit.controls.target.y).toBeCloseTo(0, 12);
		expect(clientOf(t, scalePoint).distanceTo(new Vector2(VIEWPORT.width / 2, VIEWPORT.height / 2))).toBeLessThan(1e-6);
	});

	it('limits the zoom as a scale: the perspective distances follow from ZOOM_SCALE and the canvas height', () => {
		const t = makeRig();
		t.frames(1);
		t.orbit.zoomTo(1e9);
		expect(t.orbit.scale).toBeCloseTo(ZOOM_SCALE.MAX, 6);
		t.orbit.zoomTo(1e-9);
		expect(t.orbit.scale).toBeCloseTo(ZOOM_SCALE.MIN, 6);

		t.orbit.setProjection('orthographic');
		t.orbit.zoomTo(1e9);
		expect(t.orbit.scale).toBeCloseTo(ZOOM_SCALE.MAX, 6);
	});

	it('the wheel stops at the zoom limits, in perspective and orthographic', () => {
		const t = makeRig();
		const center = [VIEWPORT.width / 2, VIEWPORT.height / 2] as const;
		const spin = (deltaY: number) => {
			for (let i = 0; i < 300; i++) {
				t.wheel(...center, deltaY);
				t.frames(1);
			}
		};
		spin(-500);
		expect(t.orbit.scale / ZOOM_SCALE.MAX).toBeCloseTo(1, 6);
		spin(500);
		expect(t.orbit.scale / ZOOM_SCALE.MIN).toBeCloseTo(1, 6);

		t.orbit.lookFrom(front.direction, front.screenUp, 0);
		t.orbit.setProjection('orthographic');
		spin(-500);
		expect(t.orbit.scale / ZOOM_SCALE.MAX).toBeCloseTo(1, 6);
		spin(500);
		expect(t.orbit.scale / ZOOM_SCALE.MIN).toBeCloseTo(1, 6);
	});

	it('reset zoom during a turn measures at the pivot of the landed pose', () => {
		const reset = getCssPxPerUnitForGridStep(1);
		const pivot = new Vector3();
		const t = makeRig({
			target: new Vector3(1, 2, 3),
			getResetScale: () => reset,
			getZoomPivot: () => getScalePoint(t.orbit.camera.position, t.orbit.controls.target, pivot, 'y'),
		});
		t.orbit.lookFrom(top.direction, top.screenUp, DURATION_MS);
		t.frames(5);
		t.orbit.resetZoom();
		// the view landed looking from the top, the target went down to the floor along that view
		expect(t.viewDirection().distanceTo(top.direction)).toBeLessThan(CLOSE);
		expect(t.orbit.controls.target.y).toBeCloseTo(0, 9);
		expect(t.orbit.controls.target.x).toBeCloseTo(1, 3);
		expect(t.orbit.scale).toBeCloseTo(reset, 9);
	});

	it('fit during a turn that lands in a side view fits with the orthographic camera', () => {
		const t = makeRig();
		t.orbit.lookFrom(front.direction, front.screenUp, DURATION_MS, { onArrive: () => t.orbit.setProjection('orthographic') });
		t.frames(5);
		t.orbit.fitToBounds({ isEmpty: () => false, getBoundingSphere: (s: { center: Vector3; radius: number }) => Object.assign(s, { center: new Vector3(), radius: 5 }) } as never);
		expect(t.orbit.projection).toBe('orthographic');
		expect(t.orbit.scale).toBeCloseTo(VIEWPORT.height / (2 * 5 * 1.2), 9);
	});

	it('the perspective clip planes follow the distance to the target', () => {
		const t = makeRig();
		for (const scale of [9000, 300, 14, 3]) {
			t.orbit.zoomTo(scale);
			t.frames(1);
			const distance = t.orbit.camera.position.distanceTo(t.orbit.controls.target);
			expect(t.cameras.perspective.near).toBeCloseTo(Math.max(distance * VIEW_CAMERA.NEAR_FRACTION, VIEW_CAMERA.MIN_NEAR), 12);
			expect(t.cameras.perspective.far).toBeGreaterThanOrEqual(distance + GRID.SIZE);
		}
	});

	it('fits a box with the orthographic camera by its zoom', () => {
		const t = makeRig();
		t.orbit.lookFrom(front.direction, front.screenUp, 0);
		t.orbit.setProjection('orthographic');
		t.orbit.fitToBounds({ isEmpty: () => false, getBoundingSphere: (s: { center: Vector3; radius: number }) => Object.assign(s, { center: new Vector3(1, 2, 0), radius: 5 }) } as never);
		// the 10 m sphere and its margin fill the canvas height
		expect(t.orbit.scale).toBeCloseTo(VIEWPORT.height / (2 * 5 * 1.2), 9);
		expect(clientOf(t, new Vector3(1, 2, 0)).distanceTo(new Vector2(VIEWPORT.width / 2, VIEWPORT.height / 2))).toBeLessThan(1e-6);
	});
});

describe('OrbitControlsService.setProjection', () => {
	const planePoints = [new Vector3(0, 0, 0), new Vector3(3, -2, 0), new Vector3(-7.5, 4.25, 0), new Vector3(0.01, 0.02, 0)];

	it('perspective to orthographic, looking straight at a plane: every point of the plane stays at its pixel', () => {
		const t = makeRig({ position: new Vector3(1, 1, 12), target: new Vector3(1, 1, 0) });
		t.orbit.lookFrom(front.direction, front.screenUp, 0);
		const before = planePoints.map((point) => clientOf(t, point));
		t.orbit.setProjection('orthographic');
		expect(t.orbit.projection).toBe('orthographic');
		planePoints.forEach((point, i) => expect(clientOf(t, point).distanceTo(before[i])).toBeLessThan(1e-6));
		// the camera stands back, the target stays
		expect(t.orbit.camera.position.distanceTo(t.orbit.controls.target)).toBeCloseTo(VIEW_CAMERA.ORTHO_STANDOFF, 6);
	});

	it('orthographic to perspective keeps them too', () => {
		const t = makeRig({ position: new Vector3(1, 1, 12), target: new Vector3(1, 1, 0) });
		t.orbit.lookFrom(front.direction, front.screenUp, 0);
		t.orbit.setProjection('orthographic');
		t.orbit.zoomTo(73);
		const before = planePoints.map((point) => clientOf(t, point));
		t.orbit.setProjection('perspective');
		expect(t.orbit.projection).toBe('perspective');
		planePoints.forEach((point, i) => expect(clientOf(t, point).distanceTo(before[i])).toBeLessThan(1e-6));
		expect(t.orbit.scale).toBeCloseTo(73, 9);
	});

	it('takes the scale at the pivot and moves the target there', () => {
		// the target is 4 m in front of the plane; the pivot is where the view meets the plane
		const t = makeRig({ position: new Vector3(0, 0, 14), target: new Vector3(0, 0, 4) });
		t.orbit.lookFrom(front.direction, front.screenUp, 0);
		const pivot = getScalePoint(t.orbit.camera.position, t.orbit.controls.target, new Vector3(), 'z');
		const scaleOnPlane = getCssPxPerUnitAt(t.orbit.camera, pivot, VIEWPORT.height);
		t.orbit.setProjection('orthographic', pivot);
		expect(t.orbit.controls.target.length()).toBeLessThan(1e-12);
		expect(t.orbit.scale).toBeCloseTo(scaleOnPlane, 9);
	});
});

describe('OrbitControlsService in a side view (orthographic, target on the plane)', () => {
	const sideRig = () => {
		const t = makeRig({ position: new Vector3(2, 1, 10), target: new Vector3(2, 1, 0) });
		t.orbit.controls.zoomToCursor = true;
		t.orbit.lookFrom(front.direction, front.screenUp, 0);
		t.orbit.setProjection('orthographic');
		t.orbit.setTargetPlane('z');
		t.frames(1);
		return t;
	};

	it('wheel zoom keeps the world point under the cursor exactly there', () => {
		const t = sideRig();
		const cursor = { x: 640, y: 110 };
		const under = pickOn(t, cursor.x, cursor.y, 'z');
		const scale = t.orbit.scale;
		t.wheel(cursor.x, cursor.y, -100);
		t.frames(1);
		expect(t.orbit.scale).toBeGreaterThan(scale);
		expect(pickOn(t, cursor.x, cursor.y, 'z').distanceTo(under)).toBeLessThan(1e-9);
	});

	it('the target never leaves the plane through many off-center zooms in and out', () => {
		const t = sideRig();
		const spots = [
			[700, 50],
			[20, 580],
			[400, 300],
			[123, 456],
		];
		for (let i = 0; i < 50; i++) {
			const [x, y] = spots[i % spots.length];
			t.wheel(x, y, i % 3 === 0 ? 100 : -100);
			t.frames(2);
			expect(t.orbit.controls.target.z).toBe(0);
		}
		expect(t.orbit.scale).toBeLessThanOrEqual(ZOOM_SCALE.MAX * (1 + 1e-9));
		expect(t.orbit.scale).toBeGreaterThanOrEqual(ZOOM_SCALE.MIN * (1 - 1e-9));
		expect(t.orbit.camera.position.distanceTo(t.orbit.controls.target)).toBeCloseTo(VIEW_CAMERA.ORTHO_STANDOFF, 6);
	});

	it('the orthographic zoom to cursor itself does not move the target off the plane (no constraint needed)', () => {
		const t = sideRig();
		t.orbit.setTargetPlane(null);
		const spots = [
			[700, 50],
			[20, 580],
			[123, 456],
		];
		for (let i = 0; i < 60; i++) {
			const [x, y] = spots[i % spots.length];
			t.wheel(x, y, i % 2 === 0 ? -300 : 200);
			t.frames(2);
			expect(Math.abs(t.orbit.controls.target.z)).toBeLessThan(1e-9);
		}
	});

	it('a target moved off the plane is put back on it along the view, and stays in the middle of the screen', () => {
		const t = sideRig();
		const center = new Vector3(3, 2, 6);
		t.orbit.fitToBounds({ isEmpty: () => false, getBoundingSphere: (s: { center: Vector3; radius: number }) => Object.assign(s, { center, radius: 1 }) } as never);
		const target = t.orbit.controls.target;
		expect(target.z).toBe(0);
		expect(target.x).toBeCloseTo(3, 9);
		expect(target.y).toBeCloseTo(2, 9);
		expect(clientOf(t, center).distanceTo(new Vector2(VIEWPORT.width / 2, VIEWPORT.height / 2))).toBeLessThan(1e-6);
	});
});
