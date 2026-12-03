import type { GRID_SNAP } from './gridSnap';

/** a step of the snap control, in m */
export type GridSnapStep = (typeof GRID_SNAP.STEPS)[number];

/** the snap setting of a 3D view */
export type GridSnapSetting = {
	/** the magnet is on */
	enabled: boolean;
	step: GridSnapStep;
};
