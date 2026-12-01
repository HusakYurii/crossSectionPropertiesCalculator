import type { Vector3 } from 'three';
import { GRID_SNAP } from './constants/canvasInteraction';
import type { GridSnapSetting } from './gridSnap.types';

/** rounds to the given number of decimal places; `|| 0` turns -0 into 0, so a point never shows up as "-0" */
function roundTo(value: number, decimals: number): number {
	const factor = 10 ** decimals;
	const scaled = value * factor;
	if (!Number.isFinite(scaled)) {
		return value || 0;
	}
	// toPrecision(15) removes float noise, so 0.5005 * 1000 = 500.49999999999994 still rounds up
	return Math.round(Number(scaled.toPrecision(15))) / factor || 0;
}

/** the step of the snap control, in m, or null while the magnet is off */
export function getActiveSnapStep(setting: GridSnapSetting): number | null {
	return setting.enabled ? setting.step : null;
}

/**
 * Snaps a world coordinate (m) to the nearest multiple of `step`, or with `step` null only rounds it to
 * GRID_SNAP.FREE_DECIMALS.
 */
export function snapValue(value: number, step: number | null): number {
	if (step === null || !(step > 0)) {
		return roundTo(value, GRID_SNAP.FREE_DECIMALS);
	}
	// the inner roundTo fixes ties like 0.35 / 0.1 = 3.4999999999999996, the outer one cleans 0.15000000000000002
	return roundTo(Math.round(roundTo(value / step, 9)) * step, GRID_SNAP.FREE_DECIMALS);
}

/** snaps every coordinate of `point` (see snapValue) into `out`, which may be `point` itself */
export function snapVector3(point: Vector3, step: number | null, out: Vector3): Vector3 {
	return out.set(snapValue(point.x, step), snapValue(point.y, step), snapValue(point.z, step));
}
