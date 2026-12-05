import { MathUtils, Raycaster, Vector3, type OrthographicCamera, type PerspectiveCamera, type Ray, type Vector2 } from 'three';
import { GRID } from './primitives/Grid3D';
import type { GridAxis } from './primitives/Grid3D.types';
import type { ClientRect, ViewCamera } from './viewportMath.types';

/**
 * The math between the screen (CSS px) and the world (m) of a 3D view, for both of its cameras: the perspective one
 * of the free view and the orthographic one of the side views. Everything that places, picks or sizes things in the
 * view goes through these, so the scale bar, the grid and the tools always agree.
 */

const _forward = new Vector3();
const _toPoint = new Vector3();
const _projected = new Vector3();
const _raycaster = new Raycaster();

export function isOrthographic(camera: ViewCamera): camera is OrthographicCamera {
	return (camera as OrthographicCamera).isOrthographicCamera === true;
}

/**
 * CSS px per world unit at `point`: how big a world unit at that point, lying parallel to the screen, appears on
 * screen. The 3D counterpart of the 2D canvas zoom. `viewportHeight` is the CSS height of the canvas.
 * - orthographic: the same everywhere, the visible world height is (top - bottom) / zoom
 * - perspective: measured by the depth along the view direction, not the straight distance: a point off the screen
 *   center is no bigger on screen than one at its depth in the middle. NaN for a point on or behind the camera plane.
 */
export function getCssPxPerUnitAt(camera: ViewCamera, point: Vector3, viewportHeight: number): number {
	if (isOrthographic(camera)) {
		const visibleHeight = (camera.top - camera.bottom) / camera.zoom;
		return visibleHeight > 0 && viewportHeight > 0 ? viewportHeight / visibleHeight : NaN;
	}
	// getWorldDirection updates the world matrix first, so it sees where the orbit controls just turned the camera
	const depth = camera.getWorldDirection(_forward).dot(_toPoint.subVectors(point, camera.position));
	if (!(depth > 0)) {
		return NaN;
	}
	// the world height the view shows at the point's depth
	const visibleHeight = (2 * depth * Math.tan(MathUtils.degToRad(camera.fov) / 2)) / camera.zoom;
	return viewportHeight / visibleHeight;
}

/**
 * The camera-to-target distance at which a world unit at the target is `cssPxPerUnit` CSS px on screen: the inverse of
 * getCssPxPerUnitAt for a point straight ahead. NaN when it cannot be measured (no viewport height, no scale).
 */
export function getDistanceForCssPxPerUnit(camera: PerspectiveCamera, cssPxPerUnit: number, viewportHeight: number): number {
	if (!(viewportHeight > 0) || !(cssPxPerUnit > 0)) {
		return NaN;
	}
	return (viewportHeight * camera.zoom) / (2 * Math.tan(MathUtils.degToRad(camera.fov) / 2) * cssPxPerUnit);
}

/**
 * The orthographic camera.zoom at which a world unit is `cssPxPerUnit` CSS px on screen: the inverse of
 * getCssPxPerUnitAt for an orthographic camera. NaN when it cannot be measured.
 */
export function getOrthoZoomForCssPxPerUnit(camera: OrthographicCamera, cssPxPerUnit: number, viewportHeight: number): number {
	const frustumHeight = camera.top - camera.bottom;
	if (!(viewportHeight > 0) || !(cssPxPerUnit > 0) || !(frustumHeight > 0)) {
		return NaN;
	}
	return (cssPxPerUnit * frustumHeight) / viewportHeight;
}

/**
 * A scale at which getGridSpacing picks `step` (a value of the 1-2-5 ladder), so the scale bar reads it. The ladder
 * picks a step while its cells are between GRID.MIN_CELL_PX and the previous step's limit, at least twice that, so
 * cells √2 times the minimum sit well inside, away from both switching points.
 */
export function getCssPxPerUnitForGridStep(step: number): number {
	return (GRID.MIN_CELL_PX * Math.SQRT2) / step;
}

/**
 * past this many times the target's distance, a floor hit is too far off to measure the scale at (the view grazes
 * the floor), and the target itself is used
 */
const MAX_FLOOR_HIT_FACTOR = 10;

/**
 * Where the scale is measured: the point where the view ray through `target` meets the grid plane (the plane through
 * the origin perpendicular to `axis`, the floor for y), so the scale bar and the grid spacing describe the floor in
 * the middle of the screen even when the target was panned off the floor. It lies on the line from the camera through
 * the target, so moving the target there does not move the picture.
 * Falls back to the target when the ray does not reach the floor (it runs parallel to it, away from it, or meets it
 * too far off). Writes into `out`.
 */
export function getScalePoint(cameraPosition: Vector3, target: Vector3, out: Vector3, axis: GridAxis = 'y'): Vector3 {
	const dir = target[axis] - cameraPosition[axis];
	// the fraction of the camera-to-target vector at which the ray crosses the plane: 1 when the target is on it
	const t = -cameraPosition[axis] / dir;
	if (!Number.isFinite(t) || t <= 0 || t > MAX_FLOOR_HIT_FACTOR) {
		return out.copy(target);
	}
	out.subVectors(target, cameraPosition).multiplyScalar(t).add(cameraPosition);
	// exactly on the floor, whatever the rounding
	out[axis] = 0;
	return out;
}

/** client px to normalized device coordinates of `rect` (-1..1, y up); null when it has no size */
export function clientToNdc(rect: ClientRect, clientX: number, clientY: number, out: Vector2): Vector2 | null {
	const { left, top, width, height } = rect;
	if (!(width > 0) || !(height > 0)) {
		return null;
	}
	return out.set(((clientX - left) / width) * 2 - 1, -((clientY - top) / height) * 2 + 1);
}

/** normalized device coordinates back to client px of `rect`: the inverse of clientToNdc */
export function ndcToClient(rect: ClientRect, ndcX: number, ndcY: number, out: Vector2): Vector2 {
	return out.set(rect.left + ((ndcX + 1) / 2) * rect.width, rect.top + ((1 - ndcY) / 2) * rect.height);
}

/**
 * The ray from the camera through a point of the screen (NDC), into `out`. For the orthographic camera the rays are
 * parallel, all along the view direction. The camera's world matrix must be current.
 */
export function getPointerRay(camera: ViewCamera, ndc: Vector2, out: Ray): Ray {
	_raycaster.setFromCamera(ndc, camera);
	return out.copy(_raycaster.ray);
}

/** below this, a ray counts as parallel to a plane: its hit would be too far off to be of use */
const PARALLEL_EPSILON = 1e-9;

/**
 * Where `ray` meets the plane perpendicular to `axis` at `offset` (the grid planes have offset 0), into `out`. Seen
 * from either side. null when the ray runs parallel to the plane or points away from it. The coordinate along `axis`
 * is exactly `offset`, whatever the rounding.
 */
export function intersectAxisPlane(ray: Ray, axis: GridAxis, offset: number, out: Vector3): Vector3 | null {
	const denominator = ray.direction[axis];
	if (Math.abs(denominator) < PARALLEL_EPSILON) {
		return null;
	}
	const t = (offset - ray.origin[axis]) / denominator;
	if (!(t >= 0) || !Number.isFinite(t)) {
		return null;
	}
	ray.at(t, out);
	out[axis] = offset;
	return out;
}

const _viewNormal = new Vector3();
const _viewOffset = new Vector3();

/**
 * Where `ray` meets the view plane through `through`: the plane facing the camera (its normal is the camera's forward
 * direction), into `out`. Moving along it changes x, y and z as much as the camera faces them: seen from above it is
 * about the floor, seen level it stands upright. The camera's world matrix must be current. null when the ray runs
 * along the plane or meets it behind its origin.
 */
export function intersectViewPlane(ray: Ray, camera: ViewCamera, through: Vector3, out: Vector3): Vector3 | null {
	const normal = camera.getWorldDirection(_viewNormal);
	const denominator = ray.direction.dot(normal);
	if (Math.abs(denominator) < PARALLEL_EPSILON) {
		return null;
	}
	const t = _viewOffset.subVectors(through, ray.origin).dot(normal) / denominator;
	if (!(t >= 0) || !Number.isFinite(t)) {
		return null;
	}
	return ray.at(t, out);
}

/**
 * The client px at which a world point shows, into `out`: the inverse of picking. null for a point behind a
 * perspective camera, where it is not on screen at all. The camera's world matrix must be current.
 */
export function worldToClient(camera: ViewCamera, point: Vector3, rect: ClientRect, out: Vector2): Vector2 | null {
	if (!isOrthographic(camera)) {
		const depth = _forward.set(0, 0, -1).applyQuaternion(camera.quaternion).dot(_toPoint.subVectors(point, camera.position));
		if (!(depth > 0)) {
			return null;
		}
	}
	_projected.copy(point).project(camera);
	return ndcToClient(rect, _projected.x, _projected.y, out);
}
