import { GridHelper, Group, type Material } from 'three';
import { CANVAS_COLORS } from '@/shared/styles/canvasColors';

type Grid3DProps = {
	/** the length of a side of the grid, in world units */
	size?: number;
	/** the distance between two minor lines, in world units */
	step?: number;
	/** every this-many-th line is a major one */
	majorEvery?: number;
};

const DEFAULTS = {
	SIZE: 20,
	STEP: 1,
	MAJOR_EVERY: 5,
} as const;

/**
 * The floor grid of a 3D view, on the XZ plane, in the minor and major colors of the cs-calculator grid.
 * WebGL draws every line 1 px wide, so unlike the 2D grid the major lines differ by color only.
 */
export class Grid3D extends Group {
	readonly minor: GridHelper;
	readonly major: GridHelper;

	constructor({ size = DEFAULTS.SIZE, step = DEFAULTS.STEP, majorEvery = DEFAULTS.MAJOR_EVERY }: Grid3DProps = {}) {
		super();
		const divisions = Math.round(size / step);

		this.minor = new GridHelper(size, divisions, CANVAS_COLORS.GRID_MINOR, CANVAS_COLORS.GRID_MINOR);
		this.major = new GridHelper(size, Math.round(divisions / majorEvery), CANVAS_COLORS.GRID_MAJOR, CANVAS_COLORS.GRID_MAJOR);

		// the major lines lie exactly on minor ones; without this the two fight over the same pixels.
		// the minor grid leaves no depth behind and the major one is drawn after it, so the major color wins
		(this.minor.material as Material).depthWrite = false;
		this.major.renderOrder = 1;

		this.add(this.minor, this.major);
	}

	dispose(): void {
		[this.minor, this.major].forEach((grid) => grid.dispose());
	}
}
