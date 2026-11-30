import { MathUtils, type PerspectiveCamera, type Vector3 } from 'three';

/**
 * CSS px per world unit at `point`, for a perspective camera: how big a world unit at that depth appears on screen.
 * The 3D counterpart of the 2D canvas scale; the grid and the scale bar both read the zoom from it.
 * `viewportHeight` is the CSS height of the canvas.
 */
export function getCssPxPerUnitAt(camera: PerspectiveCamera, point: Vector3, viewportHeight: number): number {
	const distance = camera.position.distanceTo(point);
	// the world height the view shows at the point's depth
	const visibleHeight = (2 * distance * Math.tan(MathUtils.degToRad(camera.fov) / 2)) / camera.zoom;
	return viewportHeight / visibleHeight;
}
