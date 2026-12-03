import { describe, expect, it } from 'vitest';
import { MOUSE, Vector3, type Vector2, type WebGLRenderer } from 'three';
import { CanvasTransformService } from '@packages-diagram-loads/canvas/services/CanvasTransformService';
import { WorkPlanePicker } from '@packages-diagram-loads/canvas/services/WorkPlanePicker';
import { ZOOM_SCALE } from '@packages-diagram-loads/canvas/services/OrbitControlsService';
import { getCssPxPerUnitAt, getScalePoint } from '@packages-diagram-loads/canvas/viewportMath';
import type { UpdateCallback } from '@packages-diagram-loads/canvas/core/ThreeScene.types';
import { VIEWPORT, makeRig } from './viewTestRig';

/** the free view: right-drag pans by the floor */
const setup = () => {
	const t = makeRig();
	t.orbit.controls.mouseButtons = { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: null };
	t.orbit.setPanPlane('y');
	const picker = new WorkPlanePicker({ getCamera: () => t.orbit.camera, domElement: t.element, getPlaneAxis: () => 'y' });
	/** the scale bar's scale: measured where the middle of the screen meets the floor */
	const barScale = () => {
		const point = getScalePoint(t.orbit.camera.position, t.orbit.controls.target, new Vector3(), 'y');
		return getCssPxPerUnitAt(t.orbit.camera, point, VIEWPORT.height);
	};
	/** a right-drag along the points, a frame after every move */
	const drag = (points: [number, number][], button = 2) => {
		t.pointer('pointerdown', ...points[0], button);
		for (const point of points.slice(1)) {
			t.pointer('pointermove', ...point, button);
			t.frames(1);
		}
		t.pointer('pointerup', ...points.at(-1)!, button);
	};
	/** the points of a straight line from a to b in `steps` steps */
	const line = (a: [number, number], b: [number, number], steps = 30): [number, number][] =>
		Array.from({ length: steps + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps]);
	t.frames(1);
	return { ...t, picker, barScale, drag, line };
};

describe('PlanePanService', () => {
	it('keeps the floor point under the cursor, the heights and the scale', () => {
		const t = setup();
		const anchor = t.picker.pickExact(400, 350, new Vector3())!;
		const scale = t.barScale();
		const cameraHeight = t.orbit.camera.position.y;

		t.drag(t.line([400, 350], [700, 120]));

		expect(t.picker.pickExact(700, 120, new Vector3())!.distanceTo(anchor)).toBeLessThan(1e-9);
		expect(t.orbit.controls.target.y).toBe(0);
		expect(t.orbit.camera.position.y).toBeCloseTo(cameraHeight, 12);
		expect(t.barScale() / scale).toBeCloseTo(1, 9);
		// the target is on the floor, so the scale bar measures right at it
		const scalePoint = getScalePoint(t.orbit.camera.position, t.orbit.controls.target, new Vector3(), 'y');
		expect(scalePoint.distanceTo(t.orbit.controls.target)).toBeLessThan(1e-9);
	});

	it('past the horizon it moves parallel to the floor, keeping the heights and the scale', () => {
		const t = setup();
		const scale = t.barScale();
		const target = t.orbit.controls.target.clone();
		t.drag(t.line([400, 350], [400, -300], 60));
		const moved = t.orbit.controls.target;
		expect(Number.isFinite(moved.x) && Number.isFinite(moved.z)).toBe(true);
		expect(moved.distanceTo(target)).toBeGreaterThan(1);
		expect(moved.y).toBe(0);
		expect(t.barScale() / scale).toBeCloseTo(1, 9);
	});

	it('past the horizon the world still follows the cursor: dragging right moves the camera the other way', () => {
		const t = setup();
		// above the horizon from the start: the fallback pans the whole drag
		const right = new Vector3().setFromMatrixColumn(t.orbit.camera.matrixWorld, 0).setY(0).normalize();
		const before = t.orbit.controls.target.clone();
		t.drag(t.line([300, -200], [500, -200], 10));
		const moved = t.orbit.controls.target.clone().sub(before);
		expect(moved.dot(right)).toBeLessThan(0);
		expect(moved.y).toBe(0);
	});

	it('takes the floor up again when the cursor comes back onto it', () => {
		const t = setup();
		t.pointer('pointerdown', 400, 350);
		for (const point of t.line([400, 350], [400, -200], 20).slice(1)) {
			t.pointer('pointermove', ...point);
		}
		t.pointer('pointermove', 400, 400);
		const anchor = t.picker.pickExact(400, 400, new Vector3())!;
		for (const point of t.line([400, 400], [250, 500], 10).slice(1)) {
			t.pointer('pointermove', ...point);
		}
		t.pointer('pointerup', 250, 500);
		expect(t.picker.pickExact(250, 500, new Vector3())!.distanceTo(anchor)).toBeLessThan(1e-9);
	});

	it('does nothing with another button, while the controls are off, or without a plane', () => {
		const t = setup();
		const start = t.orbit.controls.target.clone();
		t.drag(t.line([400, 350], [600, 200]), 0);
		expect(t.orbit.controls.target.distanceTo(start)).toBe(0);

		t.orbit.disable();
		t.drag(t.line([400, 350], [600, 200]));
		expect(t.orbit.controls.target.distanceTo(start)).toBe(0);
		t.orbit.enable();

		t.orbit.setPanPlane(null);
		t.drag(t.line([400, 350], [600, 200]));
		expect(t.orbit.controls.target.distanceTo(start)).toBe(0);
	});

	it('zoomed out and panned far in every direction, the scale bar and the grid do not change (the reported bug)', () => {
		const t = setup();
		t.orbit.zoomTo(ZOOM_SCALE.MIN * 2);
		t.frames(1);
		let measure: UpdateCallback = () => {};
		const renderer = { getSize: (out: Vector2) => out.set(VIEWPORT.width, VIEWPORT.height), getPixelRatio: () => 1 } as unknown as WebGLRenderer;
		const transform = new CanvasTransformService({
			getCamera: () => t.orbit.camera,
			renderer,
			getTarget: () => t.orbit.controls.target,
			onUpdate: (callback) => {
				measure = callback;
				return () => {};
			},
		});
		transform.initialize();
		measure(16);
		const { gridStep, cssPxPerUnit } = transform.state;

		const center: [number, number] = [400, 300];
		for (const end of [
			[400, 300 + 2000],
			[400, 300 - 2000],
			[400 + 2000, 300],
			[400 - 2000, 300],
		] as [number, number][]) {
			t.pointer('pointerdown', ...center);
			for (const point of t.line(center, end, 100).slice(1)) {
				t.pointer('pointermove', ...point);
				t.frames(1);
				measure(16);
				expect(transform.state.gridStep).toBe(gridStep);
				expect(transform.state.cssPxPerUnit / cssPxPerUnit).toBeCloseTo(1, 9);
			}
			t.pointer('pointerup', ...end);
		}
	});
});
