import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { getActiveSnapStep, snapValue, snapVector3 } from '@packages-diagram-loads/canvas/gridSnap';
import { getGridSpacing } from '@packages-diagram-loads/canvas/services/CanvasTransformService';
import { GRID_SNAP } from '@packages-diagram-loads/canvas/gridSnap';
import { GRID } from '@packages-diagram-loads/canvas/primitives/Grid3D';
import { ZOOM_SCALE } from '@packages-diagram-loads/canvas/services/OrbitControlsService';
import { useGridSnapControl } from '@packages-diagram-loads/features/free-body-diagram-viewer/useGridSnapControl';

/** every step of the grid ladder, from P = 1e-3 to 1e7 CSS px per m */
const gridLadder = (): number[] => {
	const steps = new Set<number>();
	for (let exponent = -3; exponent <= 7; exponent += 1 / 50) {
		steps.add(getGridSpacing(10 ** exponent).step);
	}
	return [...steps];
};

describe('GRID_SNAP.STEPS', () => {
	it('are all steps the grid can show', () => {
		const ladder = gridLadder();
		for (const step of GRID_SNAP.STEPS) {
			expect(ladder).toContain(step);
		}
	});

	it('go from the finest grid step to the coarsest the view zooms out to, so every step can be seen on the grid', () => {
		const steps: number[] = [...GRID_SNAP.STEPS];
		expect(Math.max(...steps)).toBe(getGridSpacing(ZOOM_SCALE.MIN).step);
		expect(Math.min(...steps)).toBe(GRID.MIN_STEP);
	});
});

describe('snapValue', () => {
	it('snaps to the nearest multiple of the step, in m', () => {
		expect(snapValue(1.234, 0.1)).toBe(1.2);
		expect(snapValue(1.26, 0.1)).toBe(1.3);
		expect(snapValue(0.37, 0.05)).toBe(0.35);
		expect(snapValue(7.4, 5)).toBe(5);
		expect(snapValue(-0.026, 0.01)).toBe(-0.03);
	});

	it('lands exactly on a grid line, without float noise', () => {
		// 0.35 / 0.1 is 3.4999999999999996, and 3 * 0.1 is 0.30000000000000004
		expect(snapValue(0.35, 0.1)).toBe(0.4);
		expect(snapValue(0.3, 0.1)).toBe(0.3);
		expect(snapValue(0.15, 0.05)).toBe(0.15);
		for (const step of gridLadder()) {
			for (let k = -20; k <= 20; k++) {
				const line = Number((k * step).toPrecision(12));
				expect(snapValue(line + step * 0.3, step)).toBe(line);
			}
		}
	});

	it('only rounds to 1 mm while the magnet is off', () => {
		expect(snapValue(1.23456, null)).toBe(1.235);
		expect(snapValue(-0.0004, null)).toBe(0);
		expect(Object.is(snapValue(-0.0004, null), -0)).toBe(false);
	});

	it('treats a step that is not positive as off', () => {
		expect(snapValue(1.23456, 0)).toBe(1.235);
		expect(snapValue(1.23456, NaN)).toBe(1.235);
	});
});

describe('snapVector3', () => {
	it('snaps every coordinate, in place too', () => {
		const point = new Vector3(1.04, -0.26, 2.51);
		expect(snapVector3(point, 0.5, new Vector3()).toArray()).toEqual([1, -0.5, 2.5]);
		snapVector3(point, 0.1, point);
		expect(point.toArray()).toEqual([1, -0.3, 2.5]);
	});
});

describe('getActiveSnapStep', () => {
	it('is the step while the magnet is on, null while it is off', () => {
		expect(getActiveSnapStep({ enabled: true, step: 0.5 })).toBe(0.5);
		expect(getActiveSnapStep({ enabled: false, step: 0.5 })).toBeNull();
	});
});

describe('useGridSnapControl', () => {
	it('starts on, at the default step', () => {
		const control = useGridSnapControl();
		expect(control.enabled.value).toBe(true);
		expect(control.step.value).toBe(GRID_SNAP.DEFAULT_STEP);
		expect(control.activeStep.value).toBe(GRID_SNAP.DEFAULT_STEP);
	});

	it('lists the steps in m', () => {
		expect(useGridSnapControl().options.map((option) => option.label)).toEqual([
			'5 m', '1 m', '0.5 m', '0.1 m', '0.05 m', '0.01 m',
		]);
	});

	it('follows the picked step and the magnet', () => {
		const control = useGridSnapControl();
		control.step.value = 0.5;
		expect(control.activeStep.value).toBe(0.5);
		control.toggle();
		expect(control.enabled.value).toBe(false);
		expect(control.activeStep.value).toBeNull();
	});
});
