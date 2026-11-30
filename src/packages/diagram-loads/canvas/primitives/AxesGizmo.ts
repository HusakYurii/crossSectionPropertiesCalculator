import { AxesHelper, Vector3, type PerspectiveCamera } from 'three';
import { getCssPxPerUnitAt } from '../core/cameraUtils';
import { AXES_GIZMO_STYLE } from '../constants/canvasStyle';

/**
 * The X (red), Y (green) and Z (blue) axes at the world origin, kept the same size on screen (AXES_GIZMO_STYLE.SIZE_PX)
 * whatever the zoom, like a 2D overlay would be. Call `update` on every frame; it scales the gizmo by the zoom at its
 * own position, not at the orbit target, so it stays the same size wherever the camera looks.
 */
export class AxesGizmo extends AxesHelper {
	private _worldPosition = new Vector3();

	constructor() {
		// unit length, so the scale is the length of each axis in world units
		super(1);
	}

	/** `viewportHeight` is the CSS height of the canvas */
	update(camera: PerspectiveCamera, viewportHeight: number): void {
		const cssPxPerUnit = getCssPxPerUnitAt(camera, this.getWorldPosition(this._worldPosition), viewportHeight);
		if (!Number.isFinite(cssPxPerUnit) || cssPxPerUnit <= 0) {
			return;
		}
		this.scale.setScalar(AXES_GIZMO_STYLE.SIZE_PX / cssPxPerUnit);
	}
}
