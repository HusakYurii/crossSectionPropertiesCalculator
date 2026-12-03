import { describe, expect, it, vi } from 'vitest';
import { MathUtils, PerspectiveCamera, Vector3, type Vector2, type WebGLRenderer } from 'three';
import { CanvasTransformService, getGridSpacing } from '@packages-diagram-loads/canvas/services/CanvasTransformService';
import {
	getCssPxPerUnitAt,
	getCssPxPerUnitForGridStep,
	getDistanceForCssPxPerUnit,
	getScalePoint,
} from '@packages-diagram-loads/canvas/viewportMath';
import type { CanvasTransformState } from '@packages-diagram-loads/canvas/services/CanvasTransformService.types';
import { getHorPlusFov } from '@packages-diagram-loads/canvas/core/ThreeScene';
import { getScaleBarWidthPx } from '@packages-diagram-loads/canvas/primitives/ScaleBar';
import { GRID } from '@packages-diagram-loads/canvas/primitives/Grid3D';
import { SCALE_BAR_STYLE } from '@packages-diagram-loads/canvas/primitives/ScaleBar';
import type { UpdateCallback } from '@packages-diagram-loads/canvas/core/ThreeScene.types';

const FOV = 75;

const makeCamera = (position: Vector3, target: Vector3, fov = FOV): PerspectiveCamera => {
	const camera = new PerspectiveCamera(fov, 1, 0.01, 5000);
	camera.position.copy(position);
	camera.lookAt(target);
	return camera;
};

/** the CSS px per world unit of a point straight ahead, `depth` away */
const expectedPxPerUnit = (viewportHeight: number, depth: number, fov = FOV, zoom = 1): number =>
	(viewportHeight * zoom) / (2 * depth * Math.tan(MathUtils.degToRad(fov) / 2));

/** P from 1e-3 to 1e7, 200 samples per decade */
const sweep = (): number[] => {
	const values: number[] = [];
	for (let exponent = -3; exponent <= 7; exponent += 1 / 200) {
		values.push(10 ** exponent);
	}
	return values;
};

describe('getGridSpacing', () => {
	it('never grows as the zoom grows, and keeps the cell between MIN_CELL_PX and 2.5 times it', () => {
		let previousStep = Infinity;
		for (const cssPxPerUnit of sweep()) {
			const { step } = getGridSpacing(cssPxPerUnit);
			expect(step).toBeLessThanOrEqual(previousStep);
			previousStep = step;

			const cellPx = step * cssPxPerUnit;
			if (step > GRID.MIN_STEP) {
				expect(cellPx).toBeGreaterThanOrEqual(GRID.MIN_CELL_PX * (1 - 1e-6));
				expect(cellPx).toBeLessThan(GRID.MIN_CELL_PX * 2.5);
			} else {
				// zoomed in past the finest step, the cells only get wider
				expect(cellPx).toBeGreaterThanOrEqual(GRID.MIN_CELL_PX * (1 - 1e-6));
			}
		}
	});

	it('climbs the 1-2-5 ladder with exact labels and skips no rung', () => {
		const labels = new Set<string>();
		for (const cssPxPerUnit of sweep()) {
			labels.add(String(getGridSpacing(cssPxPerUnit).step));
		}
		const ladder = [
			'0.01', '0.02', '0.05', '0.1', '0.2', '0.5', '1', '2', '5',
			'10', '20', '50', '100', '200', '500', '1000', '2000', '5000', '10000',
		];
		expect([...labels].sort((a, b) => Number(a) - Number(b))).toEqual(ladder);
	});

	it('keeps a step whose cell is exactly MIN_CELL_PX, and takes the next one just below', () => {
		for (const [step, next] of [
			[0.05, 0.1],
			[0.1, 0.2],
			[0.2, 0.5],
			[1, 2],
			[5, 10],
		]) {
			const exact = GRID.MIN_CELL_PX / step;
			expect(getGridSpacing(exact).step).toBe(step);
			// inside the tolerance it still keeps the step: no flicker from rounding
			expect(getGridSpacing(exact * (1 - 5e-7)).step).toBe(step);
			expect(getGridSpacing(exact * (1 - 2e-6)).step).toBe(next);
		}
	});

	it('puts the major lines on round numbers: 1 or 5 times a power of ten', () => {
		for (const cssPxPerUnit of sweep()) {
			const { step, majorEvery } = getGridSpacing(cssPxPerUnit);
			const major = step * majorEvery;
			const mantissa = major / 10 ** Math.floor(Math.log10(major) + 1e-9);
			expect([1, 5].some((m) => Math.abs(mantissa - m) < 1e-9)).toBe(true);
			expect(majorEvery).toBe(String(step).replace(/[0.]/g, '').startsWith('2') ? 5 : 10);
		}
	});

	it('falls back to the finest step on a zoom that cannot be measured', () => {
		for (const cssPxPerUnit of [NaN, 0, -1, Infinity, -Infinity]) {
			expect(getGridSpacing(cssPxPerUnit)).toEqual({ step: GRID.MIN_STEP, majorEvery: 10 });
		}
	});
});

describe('getCssPxPerUnitForGridStep', () => {
	it('is a scale at which the grid picks that step, for every step of the ladder', () => {
		for (const step of [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50]) {
			expect(getGridSpacing(getCssPxPerUnitForGridStep(step)).step).toBeCloseTo(step, 12);
		}
	});
});

describe('getDistanceForCssPxPerUnit', () => {
	it('is the inverse of getCssPxPerUnitAt straight ahead', () => {
		for (const zoom of [1, 2]) {
			const camera = makeCamera(new Vector3(0, 0, 10), new Vector3());
			camera.zoom = zoom;
			const distance = getDistanceForCssPxPerUnit(camera, 14, 600);
			camera.position.set(0, 0, distance);
			camera.updateMatrixWorld();
			expect(getCssPxPerUnitAt(camera, new Vector3(), 600)).toBeCloseTo(14, 9);
		}
	});

	it('shows a 1 m scale bar at the distance for a 1 m step', () => {
		const camera = makeCamera(new Vector3(0, 0, 10), new Vector3());
		const distance = getDistanceForCssPxPerUnit(camera, getCssPxPerUnitForGridStep(1), 720);
		camera.position.set(0, 0, distance);
		camera.updateMatrixWorld();
		expect(getGridSpacing(getCssPxPerUnitAt(camera, new Vector3(), 720)).step).toBe(1);
	});

	it('is NaN without a canvas height', () => {
		expect(getDistanceForCssPxPerUnit(makeCamera(new Vector3(0, 0, 10), new Vector3()), 14, 0)).toBeNaN();
	});
});

describe('getCssPxPerUnitAt', () => {
	it('is H / (2 d tan(fov / 2)) straight ahead', () => {
		const camera = makeCamera(new Vector3(0, 0, 10), new Vector3());
		expect(getCssPxPerUnitAt(camera, new Vector3(), 600)).toBeCloseTo(39.1, 2);
		expect(getCssPxPerUnitAt(camera, new Vector3(), 600)).toBeCloseTo(expectedPxPerUnit(600, 10), 10);
	});

	it('doubles with camera.zoom 2', () => {
		const camera = makeCamera(new Vector3(0, 0, 10), new Vector3());
		camera.zoom = 2;
		expect(getCssPxPerUnitAt(camera, new Vector3(), 600)).toBeCloseTo(expectedPxPerUnit(600, 10, FOV, 2), 10);
	});

	it('measures depth, not distance: a point off to the side at the same depth has the same scale', () => {
		const camera = makeCamera(new Vector3(3, 5, 10), new Vector3(0, 0, 0));
		const ahead = new Vector3(0, 0, 0);
		const forward = camera.getWorldDirection(new Vector3());
		// sideways and up in the camera's own frame, so the depth stays the same
		const right = new Vector3().crossVectors(forward, camera.up).normalize();
		const up = new Vector3().crossVectors(right, forward).normalize();
		const offAxis = ahead.clone().addScaledVector(right, 4).addScaledVector(up, -3);

		expect(getCssPxPerUnitAt(camera, offAxis, 600)).toBeCloseTo(getCssPxPerUnitAt(camera, ahead, 600), 10);
	});

	it('is NaN on and behind the camera plane', () => {
		const camera = makeCamera(new Vector3(0, 0, 10), new Vector3());
		expect(getCssPxPerUnitAt(camera, new Vector3(0, 0, 20), 600)).toBeNaN();
		expect(getCssPxPerUnitAt(camera, new Vector3(5, 0, 10), 600)).toBeNaN();
	});
});

describe('getScalePoint', () => {
	// the default axis is y: the XZ floor of the Y-up world
	const scalePoint = (camera: Vector3, target: Vector3) => getScalePoint(camera, target, new Vector3());

	it('is the target when the target lies on the floor', () => {
		const target = new Vector3(2, 0, -3);
		expect(scalePoint(new Vector3(0, 5, 10), target)).toEqual(target);
	});

	it('follows the view ray through a raised target down to the floor', () => {
		const point = scalePoint(new Vector3(0, 5, 10), new Vector3(0, 1, 2));
		expect(point.x).toBeCloseTo(0, 12);
		expect(point.y).toBe(0);
		expect(point.z).toBeCloseTo(0, 12);
	});

	it('finds the floor from below it too', () => {
		const point = scalePoint(new Vector3(0, -2, 0), new Vector3(0, 2, 4));
		expect(point.toArray()).toEqual([0, 0, 2]);
	});

	it('falls back to the target when the ray misses the floor or meets it too far off', () => {
		// level with the floor-parallel ray
		expect(scalePoint(new Vector3(0, 5, 0), new Vector3(0, 5, 10)).toArray()).toEqual([0, 5, 10]);
		// looking up, away from the floor
		expect(scalePoint(new Vector3(0, 5, 0), new Vector3(0, 6, 1)).toArray()).toEqual([0, 6, 1]);
		// grazing: the floor is 100 times the target's distance away
		expect(scalePoint(new Vector3(0, 1, 0), new Vector3(0, 0.99, 10)).toArray()).toEqual([0, 0.99, 10]);
	});
});

describe('getScalePoint on the XY plane (the Front view grid)', () => {
	const scalePoint = (camera: Vector3, target: Vector3) => getScalePoint(camera, target, new Vector3(), 'z');

	it('is the target when the target lies on the floor', () => {
		const target = new Vector3(2, -3, 0);
		expect(scalePoint(new Vector3(0, 10, 5), target)).toEqual(target);
	});

	it('follows the view ray through a raised target down to the floor', () => {
		const point = scalePoint(new Vector3(0, 10, 5), new Vector3(0, 2, 1));
		expect(point.x).toBeCloseTo(0, 12);
		expect(point.y).toBeCloseTo(0, 12);
		expect(point.z).toBe(0);
	});

	it('finds the floor from below it too', () => {
		const point = scalePoint(new Vector3(0, 0, -2), new Vector3(0, 4, 2));
		expect(point.toArray()).toEqual([0, 2, 0]);
	});

	it('falls back to the target when the ray misses the floor or meets it too far off', () => {
		expect(scalePoint(new Vector3(0, 0, 5), new Vector3(0, 10, 5)).toArray()).toEqual([0, 10, 5]);
		expect(scalePoint(new Vector3(0, 0, 5), new Vector3(0, 1, 6)).toArray()).toEqual([0, 1, 6]);
		expect(scalePoint(new Vector3(0, 0, 1), new Vector3(0, 10, 0.99)).toArray()).toEqual([0, 10, 0.99]);
	});

	it('measures on the plane perpendicular to the given axis', () => {
		const point = getScalePoint(new Vector3(5, 0, 0), new Vector3(1, 0, 0), new Vector3(), 'x');
		expect(point.toArray()).toEqual([0, 0, 0]);
	});
});

describe('getHorPlusFov', () => {
	it('keeps the field of view on square and landscape canvases', () => {
		expect(getHorPlusFov(FOV, 1)).toBe(FOV);
		expect(getHorPlusFov(FOV, 1.5)).toBe(FOV);
	});

	it('keeps the horizontal field of view of a square canvas on a portrait one', () => {
		for (const aspect of [0.9, 0.6, 0.4, 0.2]) {
			const vertical = MathUtils.degToRad(getHorPlusFov(FOV, aspect));
			const horizontal = MathUtils.radToDeg(2 * Math.atan(Math.tan(vertical / 2) * aspect));
			expect(horizontal).toBeCloseTo(FOV, 10);
		}
		expect(getHorPlusFov(FOV, 0.4)).toBeCloseTo(124.9, 1);
	});

	it('stays under 180 degrees however narrow the canvas', () => {
		expect(getHorPlusFov(FOV, 0.001)).toBeLessThan(180);
	});

	it('ignores an aspect that cannot be measured', () => {
		expect(getHorPlusFov(FOV, 0)).toBe(FOV);
		expect(getHorPlusFov(FOV, NaN)).toBe(FOV);
	});
});

describe('getScaleBarWidthPx', () => {
	it('is one tick wider than the cell, so the tick centers are a cell apart', () => {
		const width = getScaleBarWidthPx(10);
		const tickCenterDistance = width - SCALE_BAR_STYLE.LINE_WIDTH;
		expect(tickCenterDistance).toBe(10);
	});
});

describe('CanvasTransformService', () => {
	const VIEWPORT = { width: 800, height: 600 };

	const setup = (cameraPosition: Vector3, target: Vector3) => {
		const camera = makeCamera(cameraPosition, target);
		const renderer = {
			getSize: (out: Vector2) => out.set(VIEWPORT.width, VIEWPORT.height),
			getPixelRatio: () => 2,
		} as unknown as WebGLRenderer;
		const frameListeners = new Set<UpdateCallback>();
		const service = new CanvasTransformService({
			getCamera: () => camera,
			renderer,
			getTarget: () => target,
			onUpdate: (callback) => {
				frameListeners.add(callback);
				return () => frameListeners.delete(callback);
			},
		});
		const frame = () => frameListeners.forEach((callback) => callback(16));
		return { camera, service, frame, frameListeners };
	};

	it('is not valid before the first frame', () => {
		const { service } = setup(new Vector3(0, 5, 10), new Vector3());
		expect(service.state.isValid).toBe(false);
	});

	it('measures the scale, the spacing and the unit on every frame, all from one zoom', () => {
		const { service, frame } = setup(new Vector3(0, 5, 10), new Vector3());
		service.initialize();
		frame();

		const state: Readonly<CanvasTransformState> = service.state;
		expect(state.isValid).toBe(true);
		expect(state.unit).toBe('m');
		expect(state.viewportWidth).toBe(VIEWPORT.width);
		expect(state.viewportHeight).toBe(VIEWPORT.height);
		expect(state.pixelRatio).toBe(2);
		expect(state.cssPxPerUnit).toBeCloseTo(expectedPxPerUnit(VIEWPORT.height, Math.hypot(5, 10)), 10);

		const spacing = getGridSpacing(state.cssPxPerUnit);
		expect(state.gridStep).toBe(spacing.step);
		expect(state.gridMajorEvery).toBe(spacing.majorEvery);
		// the scale bar length is exactly the grid cell the grid draws
		expect(state.gridStepPx).toBe(state.gridStep * state.cssPxPerUnit);
		expect(state.gridStepPx).toBeGreaterThanOrEqual(GRID.MIN_CELL_PX);
	});

	it('measures where the view meets the floor when the target was raised', () => {
		// the ray from (0, 5, 10) through (0, 1, 2) meets the floor at the origin
		const { service, frame } = setup(new Vector3(0, 5, 10), new Vector3(0, 1, 2));
		service.initialize();
		frame();

		expect(service.scalePoint.toArray().map((v) => Math.abs(v) < 1e-12 ? 0 : v)).toEqual([0, 0, 0]);
		expect(service.state.cssPxPerUnit).toBeCloseTo(expectedPxPerUnit(VIEWPORT.height, Math.hypot(5, 10)), 10);
	});

	it('tells its listeners on subscribe and on every frame, until they unsubscribe', () => {
		const { service, frame } = setup(new Vector3(0, 5, 10), new Vector3());
		service.initialize();
		const listener = vi.fn();

		const unsubscribe = service.onViewChange(listener);
		expect(listener).toHaveBeenCalledTimes(1);
		frame();
		expect(listener).toHaveBeenCalledTimes(2);

		unsubscribe();
		frame();
		expect(listener).toHaveBeenCalledTimes(2);
	});

	it('stops measuring once deactivated, and starts only once', () => {
		const { service, frameListeners } = setup(new Vector3(0, 5, 10), new Vector3());
		service.initialize();
		service.initialize();
		expect(frameListeners.size).toBe(1);
		service.deactivate();
		expect(frameListeners.size).toBe(0);
	});

	it('keeps the last good values but turns invalid when the camera sits on the target', () => {
		const target = new Vector3();
		const { camera, service, frame } = setup(new Vector3(0, 5, 10), target);
		service.initialize();
		frame();
		const { gridStep } = service.state;

		camera.position.set(0, 0, 0);
		frame();
		expect(service.state.isValid).toBe(false);
		expect(service.state.gridStep).toBe(gridStep);
	});

	it('gives the scale at any point by depth, for objects that keep their size away from the target', () => {
		const { camera, service, frame } = setup(new Vector3(0, 5, 10), new Vector3());
		service.initialize();
		frame();
		const point = new Vector3(3, 0, 0);
		expect(service.getCssPxPerUnitAt(point)).toBe(getCssPxPerUnitAt(camera, point, VIEWPORT.height));
	});
});
