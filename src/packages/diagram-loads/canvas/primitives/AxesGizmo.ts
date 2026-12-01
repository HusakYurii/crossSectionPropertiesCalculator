import { Vector3 } from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import type { CanvasTransformService } from '../services/CanvasTransformService';
import { AXES_GIZMO_STYLE } from '../constants/canvasStyle';

// unit length, so the scale is the length of each axis in world units
// prettier-ignore
const AXES_POSITIONS = [
	0, 0, 0, 1, 0, 0,
	0, 0, 0, 0, 1, 0,
	0, 0, 0, 0, 0, 1,
];

// the same colours as three's AxesHelper: X red, Y green, Z blue
// prettier-ignore
const AXES_COLORS = [
	1, 0, 0, 1, 0, 0,
	0, 1, 0, 0, 1, 0,
	0, 0, 1, 0, 0, 1,
];

/**
 * The X (red), Y (green) and Z (blue) axes at the world origin, kept the same size on screen (AXES_GIZMO_STYLE.SIZE_PX)
 * whatever the zoom, like a 2D overlay would be. Call `update` on every frame; it scales the gizmo by the zoom at its
 * own position, not at the orbit target, so it stays the same size wherever the camera looks.
 *
 * Drawn as fat lines (LineSegments2) rather than an AxesHelper, because WebGL ignores `linewidth` on plain lines and
 * always draws them 1px wide. LineSegments2 sets the material's resolution from the renderer's viewport before each
 * render, so the width stays in CSS px.
 */
export class AxesGizmo extends LineSegments2 {
	private _worldPosition = new Vector3();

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

	/** call on every view change; the scale is measured at the gizmo's own position, not at the orbit target */
	update(transform: CanvasTransformService): void {
		const cssPxPerUnit = transform.getCssPxPerUnitAt(this.getWorldPosition(this._worldPosition));
		if (!Number.isFinite(cssPxPerUnit) || cssPxPerUnit <= 0) {
			return;
		}
		this.scale.setScalar(AXES_GIZMO_STYLE.SIZE_PX / cssPxPerUnit);
	}
}
