import { GRID } from '../constants/canvasInteraction';

export type GridSpacing = {
	/** distance between two grid lines, in world units (m) */
	step: number;
	/** every this-many-th line is a major one */
	majorEvery: number;
};

/**
 * Grid spacing that follows the zoom: the smallest value of the 1-2-5 ladder (0.01, 0.02, 0.05, 0.1 ... 1, 2, 5, 10 ... m, never below
 * GRID.MIN_STEP) whose cells are still at least GRID.MIN_CELL_PX CSS px wide. `cssPxPerUnit` is CSS px per world unit.
 * Major lines stay on round numbers: a step that starts with 2 gets one every 5 lines, the others every 10.
 * The same ladder as the cs-calculator grid, see its gridSpacing.ts.
 */
export function getGridSpacing(cssPxPerUnit: number): GridSpacing {
	if (!Number.isFinite(cssPxPerUnit) || cssPxPerUnit <= 0) {
		return { step: GRID.MIN_STEP, majorEvery: 10 };
	}

	// a hair of tolerance, so a cell that is exactly GRID.MIN_CELL_PX wide does not flicker to the next step
	const minCellPx = GRID.MIN_CELL_PX * (1 - 1e-6);

	// powers of ten are built by repeated multiplication from GRID.MIN_STEP (0.01 -> 0.1 -> 1 -> 10 ...), which lands on the
	// nearest double of each, so the labels read 0.05 m, 0.1 m (Math.pow(10, n) may not land there)
	// the loop ends because the cell width grows with every decade; the cap only guards against a runaway
	let decade: number = GRID.MIN_STEP;
	for (let i = 0; i < 400; i++) {
		for (const mantissa of GRID.STEP_MANTISSAS) {
			const step = mantissa * decade;
			if (step * cssPxPerUnit >= minCellPx) {
				return { step, majorEvery: mantissa === 2 ? 5 : 10 };
			}
		}
		const next = decade * 10;
		if (!Number.isFinite(next)) {
			break;
		}
		decade = next;
	}

	return { step: decade, majorEvery: 10 };
}
