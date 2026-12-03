import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { GRID } from './Grid3D';

/** The axes gizmo at the world origin. */
const AXES_GIZMO_STYLE = {
	/** the width of each axis line, in CSS px */
	LINE_WIDTH_PX: 1,
} as const;

// each axis spans the grid edge to edge, through the origin, so it takes the place of the grid's center line
const HALF = GRID.SIZE / 2;

// prettier-ignore
const AXES_POSITIONS = [
	-HALF, 0, 0, HALF, 0, 0,
	0, -HALF, 0, 0, HALF, 0,
	0, 0, -HALF, 0, 0, HALF,
];

// the same colours as three's AxesHelper: X red, Y green, Z blue
// prettier-ignore
const AXES_COLORS = [
	1, 0, 0, 1, 0, 0,
	0, 1, 0, 0, 1, 0,
	0, 0, 1, 0, 0, 1,
];

/**
 * The X (red), Y (green) and Z (blue) axes through the world origin, as long as the grid is wide (GRID.SIZE), so in
 * whatever plane the grid lies, the two axes in it run along its whole center lines. Grid3D leaves those two lines
 * out, so the axes are not drawn into them. Fixed in the world like the grid: it needs no update on zoom.
 *
 * Drawn as fat lines (LineSegments2) rather than an AxesHelper, because WebGL ignores `linewidth` on plain lines and
 * always draws them 1px wide. LineSegments2 sets the material's resolution from the renderer's viewport before each
 * render, so the width stays in CSS px.
 */
export class AxesGizmo extends LineSegments2 {
	constructor() {
		const geometry = new LineSegmentsGeometry();
		geometry.setPositions(AXES_POSITIONS);
		geometry.setColors(AXES_COLORS);
		const material = new LineMaterial({
			linewidth: AXES_GIZMO_STYLE.LINE_WIDTH_PX,
			vertexColors: true,
		});
		super(geometry, material);
	}
}
