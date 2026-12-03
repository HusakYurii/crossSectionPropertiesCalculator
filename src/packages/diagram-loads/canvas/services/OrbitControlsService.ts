import { Quaternion, Sphere, Vector3, type Box3, type Vector3Like } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Service } from '@/shared/types/service';
import type { OnUpdate, Unsubscribe } from '../core/ThreeScene.types';
import { VIEW_CAMERA, type ViewCameras } from '../core/ViewCameras';
import { GRID } from '../primitives/Grid3D';
import type { GridAxis } from '../primitives/Grid3D.types';
import { getLookQuaternion } from '../cameraMath';
import { getCssPxPerUnitAt, getDistanceForCssPxPerUnit, getOrthoZoomForCssPxPerUnit, isOrthographic } from '../viewportMath';
import type { Projection, ViewCamera } from '../viewportMath.types';
import { PlanePanService } from './PlanePanService';

type OrbitControlsServiceProps = {
	cameras: ViewCameras;
	domElement: HTMLElement;
	onUpdate: OnUpdate;
	/**
	 * the scale "reset zoom" goes to, in CSS px per m, asked on every reset; NaN or missing falls back to the distance
	 * the view opened with
	 */
	getResetScale?: () => number;
	/**
	 * the point "reset zoom" measures the scale at: the scale point of the scale bar (getScalePoint), so the bar reads
	 * the reset step. It must lie on the line from the camera through the target. Missing: the target
	 */
	getZoomPivot?: () => Vector3;
};

const DAMPING_FACTOR = 0.05;

/**
 * how far the view zooms, as the scale it shows, in CSS px per m (not as a distance, which would give another scale on
 * every canvas height): out to 10 m grid cells about 20 px wide, in to 1 cm cells 100 px wide. Measured at the target
 */
export const ZOOM_SCALE = {
	MIN: 2,
	MAX: 10000,
} as const;

/** the camera distance limits until the canvas has a size, in m */
const FALLBACK_DISTANCE = {
	MIN: 0.1,
	MAX: 500,
} as const;

const _forward = new Vector3();
const _offset = new Vector3();

/** a running camera turn, see OrbitControlsService.lookFrom */
type Transition = {
	startQuat: Quaternion;
	endQuat: Quaternion;
	distance: number;
	elapsed: number;
	duration: number;
	hooks: LookFromHooks;
};

export type LookFromHooks = {
	/** on every frame of the turn, with the direction from the target to the camera */
	onTurn?: (direction: Vector3) => void;
	/** once, when the camera is in the end pose and the controls are back (at once for a turn without duration) */
	onArrive?: () => void;
};

/**
 * Rotate, pan and zoom around a target with the mouse, plus the view actions of the quick actions bar
 * (center, reset zoom, fit), for whichever camera of ViewCameras is active. Damping keeps moving the camera after the
 * mouse is released, so the controls are updated on every frame of the scene.
 *
 * Zoom is a scale (ZOOM_SCALE): with the perspective camera it is the distance to the target, with the orthographic
 * one camera.zoom, while the camera stands VIEW_CAMERA.ORTHO_STANDOFF from the target. `setProjection` switches the
 * two and keeps the scale. With a target plane set (`setTargetPlane`, the side views), the target is kept on that plane.
 */
export class OrbitControlsService implements Service {
	readonly controls: OrbitControls;
	/** right-drag pan by the floor itself in the free view (setPanPlane); the side views pan with the controls */
	readonly planePan: PlanePanService;

	private _cameras: ViewCameras;
	private _onUpdate: OnUpdate;
	private _unsubscribeUpdate: Unsubscribe | null = null;
	// the camera-to-target distance the view opens with is the one "reset zoom" goes back to, unless getResetScale says
	private _startDistance: number;
	private _getResetScale: (() => number) | undefined;
	private _getZoomPivot: (() => Vector3) | undefined;
	private _transition: Transition | null = null;
	// the controls are off while the camera turns by itself; this is what they go back to
	private _enabledBeforeTransition = true;
	// a drag (pointer down) is going on: OrbitControls drops the pointer moves while it is off but keeps the drag's start
	private _isDragging = false;
	// a drag outlived the turn: the controls stay off until it ends, or its first move would jump by all it missed
	private _enableOnDragEnd = false;
	// the side views keep the target on their grid plane
	private _targetPlane: GridAxis | null = null;

	constructor(props: OrbitControlsServiceProps) {
		this._cameras = props.cameras;
		this._onUpdate = props.onUpdate;
		this._getResetScale = props.getResetScale;
		this._getZoomPivot = props.getZoomPivot;

		this.controls = new OrbitControls(this.camera, props.domElement);
		this.controls.enableDamping = true;
		this.controls.dampingFactor = DAMPING_FACTOR;
		this._startDistance = this.camera.position.distanceTo(this.controls.target);
		this._applyZoomLimits();
		this.planePan = new PlanePanService({
			domElement: props.domElement,
			getCamera: () => this.camera,
			target: this.controls.target,
			isEnabled: () => this.controls.enabled && !this._transition,
		});
		this.controls.addEventListener('start', this._handleDragStart);
		// fired on pointer up even while the controls are off
		this.controls.addEventListener('end', this._handleDragEnd);
	}

	/** the active camera */
	get camera(): ViewCamera {
		return this._cameras.camera;
	}

	get projection(): Projection {
		return this._cameras.projection;
	}

	/** the axis of the plane the target is kept on, or null (free view) */
	get targetPlane(): GridAxis | null {
		return this._targetPlane;
	}

	/** the scale at the target, in CSS px per m; NaN before the canvas has a size */
	get scale(): number {
		return getCssPxPerUnitAt(this.camera, this.controls.target, this._cameras.viewportHeight);
	}

	initialize(): void {
		if (this._unsubscribeUpdate) {
			return;
		}

		this.controls.enabled = true;
		this.planePan.initialize();
		// a transition runs while controls.enabled is false, so it is handled first
		this._unsubscribeUpdate = this._onUpdate((deltaMS) => {
			if (this._transition) {
				this._stepTransition(deltaMS);
			} else if (this.controls.enabled) {
				// the limits follow the canvas height, which may have changed since the last frame
				this._applyZoomLimits();
				this.controls.update();
				this._constrainTarget();
			}
			this._updateClipPlanes();
		});
	}

	deactivate(): void {
		this._finishTransition();
		this._enableOnDragEnd = false;
		this.controls.enabled = false;
		this.planePan.deactivate();
		this._unsubscribeUpdate?.();
		this._unsubscribeUpdate = null;
	}

	dispose(): void {
		this.deactivate();
		this.controls.removeEventListener('start', this._handleDragStart);
		this.controls.removeEventListener('end', this._handleDragEnd);
		this.controls.dispose();
	}

	// while the camera turns, or waits for a drag to end, the wish is kept and applied when the controls come back
	enable = (): void => {
		this._setEnabled(true);
	};

	disable = (): void => {
		this._setEnabled(false);
	};

	/**
	 * Turns the camera to look from `direction` (from the target to the camera) with `screenUp` up on screen, keeping the
	 * target and the distance. Animated over `durationMS`, at once when it is 0 or less. The controls are off while it
	 * turns, and a new call during a turn starts from the current pose (the hooks of the old one are dropped).
	 */
	lookFrom = (direction: Vector3Like, screenUp: Vector3Like, durationMS: number, hooks: LookFromHooks = {}): void => {
		const { controls } = this;
		// only when no transition runs: the saved flag would otherwise be the false this method set, and two quick
		// clicks would lock the controls for good
		if (!this._transition) {
			this._flushMotion();
			this._enabledBeforeTransition = controls.enabled;
		}

		const distance = this.camera.position.distanceTo(controls.target);
		const startQuat = this.camera.quaternion.clone();
		const endQuat = getLookQuaternion(direction, screenUp, new Quaternion());
		this._transition = { startQuat, endQuat, distance, elapsed: 0, duration: Math.max(durationMS, 0), hooks };
		if (durationMS <= 0) {
			this._finishTransition();
			return;
		}
		controls.enabled = false;
	};

	/**
	 * Switches to the other camera, keeping the scale on screen:
	 * - to orthographic: the scale the perspective camera shows at `pivot` (default the target) becomes the zoom, and the
	 *   target moves to the pivot. The pivot must lie on the line from the camera through the target, the scale point
	 *   does, so nothing moves on screen at the pivot's depth. Best called while the camera looks straight at a plane.
	 * - to perspective: the camera moves to the distance at which the target shows the orthographic zoom.
	 */
	setProjection(projection: Projection, pivot?: Vector3): void {
		// checked first: a turn that runs in the right projection already goes on undisturbed
		if (projection === this._cameras.projection) {
			return;
		}
		this._finishTransition();
		this._flushMotion();
		const { controls } = this;
		const height = this._cameras.viewportHeight;
		const direction = _offset.subVectors(this.camera.position, controls.target).normalize();

		if (projection === 'orthographic') {
			const scale = getCssPxPerUnitAt(this._cameras.perspective, pivot ?? controls.target, height);
			if (pivot) {
				controls.target.copy(pivot);
			}
			const ortho = this._cameras.orthographic;
			this._cameras.setProjection('orthographic');
			const zoom = getOrthoZoomForCssPxPerUnit(ortho, scale, height);
			// before the first resize there is no scale: the zoom is kept, and the opening reset zoom sets it
			if (Number.isFinite(zoom) && zoom > 0) {
				ortho.zoom = zoom;
				ortho.updateProjectionMatrix();
			}
			this._placeCamera(direction, VIEW_CAMERA.ORTHO_STANDOFF);
		} else {
			const scale = getCssPxPerUnitAt(this._cameras.orthographic, controls.target, height);
			this._cameras.setProjection('perspective');
			const distance = getDistanceForCssPxPerUnit(this._cameras.perspective, scale, height);
			this._placeCamera(direction, Number.isFinite(distance) && distance > 0 ? distance : this._startDistance);
		}

		controls.object = this.camera;
		this._applyZoomLimits();
		this._update();
	}

	/**
	 * Keeps the target on the plane through the origin perpendicular to `axis` (null: anywhere). Only the orthographic
	 * camera does it, moving the target and the camera together along the view, which the picture does not show; a
	 * view that looks along the plane cannot.
	 */
	/**
	 * Pans the right-drag by the plane through the origin perpendicular to `axis` (the floor point under the cursor stays
	 * under it, and the scale stays), or with null leaves the right button to the controls' mapping
	 */
	setPanPlane(axis: GridAxis | null): void {
		this.planePan.axis = axis;
	}

	setTargetPlane(axis: GridAxis | null): void {
		this._targetPlane = axis;
		this._constrainTarget();
	}

	/** moves the target to world (0, 0, 0), keeping the direction and distance the camera looks from */
	centerView = (): void => {
		this._moveTarget(new Vector3(0, 0, 0));
	};

	/** zooms to the reset scale (getResetScale, else the distance the view opened with), measured at the zoom pivot */
	resetZoom = (): void => {
		// landed first: the pivot and the projection are those of the end pose, not of the middle of a turn
		this._finishTransition();
		const scale = this._getResetScale?.() ?? NaN;
		if (!this.zoomTo(scale, this._getZoomPivot?.()) && !isOrthographic(this.camera)) {
			this._setDistance(this._startDistance);
		}
	};

	/**
	 * Zooms so that `pivot` (default the target) shows `cssPxPerUnit` CSS px per m, from the current direction. The pivot
	 * must lie on the line from the camera through the target (the scale point does): the target moves there, which
	 * does not move the picture. false when the scale cannot be applied (no canvas size, no scale).
	 */
	zoomTo(cssPxPerUnit: number, pivot?: Vector3): boolean {
		this._finishTransition();
		const height = this._cameras.viewportHeight;
		const camera = this.camera;
		const scale = Math.min(Math.max(cssPxPerUnit, ZOOM_SCALE.MIN), ZOOM_SCALE.MAX);
		if (isOrthographic(camera)) {
			const zoom = getOrthoZoomForCssPxPerUnit(camera, scale, height);
			if (!Number.isFinite(zoom) || !(zoom > 0)) {
				return false;
			}
			this._flushMotion();
			if (pivot) {
				this._moveTarget(pivot);
			}
			camera.zoom = zoom;
			camera.updateProjectionMatrix();
			this._update();
			return true;
		}
		const distance = getDistanceForCssPxPerUnit(camera, scale, height);
		if (!Number.isFinite(distance) || !(distance > 0)) {
			return false;
		}
		this._flushMotion();
		if (pivot) {
			// along the view line: the camera stays, the target slides to the pivot
			this.controls.target.copy(pivot);
		}
		this._setDistance(distance);
		return true;
	}

	/** looks at the middle of the box from far enough (or zoomed out enough) that all of it fits, from the current direction */
	fitToBounds = (box: Box3, margin = 1.2): void => {
		if (box.isEmpty()) {
			return;
		}

		// landed first: arriving in a side view switches the camera to orthographic
		this._finishTransition();
		const sphere = box.getBoundingSphere(new Sphere());
		this._moveTarget(sphere.center);
		const camera = this.camera;

		if (isOrthographic(camera)) {
			const { viewportWidth, viewportHeight } = this._cameras;
			const radius = Math.max(sphere.radius, GRID.MIN_STEP);
			this.zoomTo(Math.min(viewportWidth, viewportHeight) / (2 * radius * margin));
			return;
		}

		// the sphere has to fit in the narrower of the two fields of view
		const verticalFov = (camera.fov * Math.PI) / 180;
		const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * camera.aspect);
		const fov = Math.min(verticalFov, horizontalFov);
		const distance = (sphere.radius * margin) / Math.sin(fov / 2);
		this._setDistance(distance);
	};

	private _setEnabled(enabled: boolean): void {
		if (this._transition) {
			this._enabledBeforeTransition = enabled;
		} else if (this._enableOnDragEnd) {
			this._enableOnDragEnd = enabled;
		} else {
			this.controls.enabled = enabled;
		}
	}

	private _handleDragStart = (): void => {
		this._isDragging = true;
	};

	private _handleDragEnd = (): void => {
		this._isDragging = false;
		if (this._enableOnDragEnd) {
			this._enableOnDragEnd = false;
			this.controls.enabled = true;
		}
	};

	/**
	 * with damping off, update() applies the remaining rotation and pan of a damped move at once and zeroes them, so no
	 * inertia moves the camera after the view changed it
	 */
	private _flushMotion(): void {
		const { controls } = this;
		const damping = controls.enableDamping;
		controls.enableDamping = false;
		controls.update();
		controls.enableDamping = damping;
		this._constrainTarget();
	}

	/** update() of the controls, and the target back on its plane */
	private _update(): void {
		this.controls.update();
		this._constrainTarget();
	}

	/**
	 * The zoom limits as camera limits: the orthographic camera stands at a fixed distance and zooms, the perspective
	 * one zooms by its distance, which for a scale depends on the canvas height
	 */
	private _applyZoomLimits(): void {
		const { controls } = this;
		const height = this._cameras.viewportHeight;
		if (this._cameras.projection === 'orthographic') {
			const ortho = this._cameras.orthographic;
			const minZoom = getOrthoZoomForCssPxPerUnit(ortho, ZOOM_SCALE.MIN, height);
			const maxZoom = getOrthoZoomForCssPxPerUnit(ortho, ZOOM_SCALE.MAX, height);
			controls.minZoom = Number.isFinite(minZoom) ? minZoom : 0;
			controls.maxZoom = Number.isFinite(maxZoom) ? maxZoom : Infinity;
			// OrbitControls clamps the radius of the orthographic camera too: it is pinned to the standoff
			controls.minDistance = VIEW_CAMERA.ORTHO_STANDOFF;
			controls.maxDistance = VIEW_CAMERA.ORTHO_STANDOFF;
			return;
		}
		const perspective = this._cameras.perspective;
		const minDistance = getDistanceForCssPxPerUnit(perspective, ZOOM_SCALE.MAX, height);
		const maxDistance = getDistanceForCssPxPerUnit(perspective, ZOOM_SCALE.MIN, height);
		controls.minDistance = Number.isFinite(minDistance) ? minDistance : FALLBACK_DISTANCE.MIN;
		controls.maxDistance = Number.isFinite(maxDistance) ? maxDistance : FALLBACK_DISTANCE.MAX;
	}

	/** near and far follow the distance, so the depth buffer is fine where the camera looks, and the floor stays in */
	private _updateClipPlanes(): void {
		const target = this.controls.target;
		const distance = this.camera.position.distanceTo(target);
		// the whole floor, from wherever the camera is
		this._cameras.updateClipPlanes(distance, distance + target.length() + GRID.SIZE);
	}

	private _constrainTarget(): void {
		const axis = this._targetPlane;
		const camera = this.camera;
		if (axis === null || !isOrthographic(camera) || this._transition) {
			return;
		}
		const target = this.controls.target;
		if (target[axis] === 0) {
			return;
		}
		const forward = camera.getWorldDirection(_forward);
		// a view along the plane cannot reach it by moving along the view
		if (Math.abs(forward[axis]) < 1e-6) {
			return;
		}
		const shift = -target[axis] / forward[axis];
		target.addScaledVector(forward, shift);
		target[axis] = 0;
		camera.position.addScaledVector(forward, shift);
		camera.updateMatrixWorld();
	}

	/** the camera looks at the target from `distance`, along `direction` (from the target to the camera) */
	private _placeCamera(direction: Vector3, distance: number): void {
		this.camera.position.copy(this.controls.target).addScaledVector(direction, distance);
		this.camera.updateMatrixWorld();
	}

	/** the camera looks at the target from `distance`, turned to `quaternion` (a camera's local +Z points from the target to the camera) */
	private _setPose(quaternion: Quaternion, distance: number): void {
		const camera = this.camera;
		camera.quaternion.copy(quaternion);
		camera.position.copy(_forward.set(0, 0, 1).applyQuaternion(quaternion)).multiplyScalar(distance).add(this.controls.target);
		camera.updateMatrixWorld();
	}

	private _stepTransition(deltaMS: number): void {
		const transition = this._transition;
		if (!transition) {
			return;
		}
		transition.elapsed += deltaMS;
		const progress = Math.min(transition.elapsed / transition.duration, 1);
		if (progress >= 1) {
			this._finishTransition();
			return;
		}
		const t = progress * progress * (3 - 2 * progress);
		const camera = this.camera;
		camera.quaternion.slerpQuaternions(transition.startQuat, transition.endQuat, t);
		this._setPose(camera.quaternion, transition.distance);
		transition.hooks.onTurn?.(_offset.subVectors(camera.position, this.controls.target).normalize());
	}

	/** puts the camera in the end pose and gives the controls back; update() reproduces the same pose, but takes it over */
	private _finishTransition(): void {
		const transition = this._transition;
		if (!transition) {
			return;
		}
		this._transition = null;
		this._setPose(transition.endQuat, transition.distance);
		if (this._enabledBeforeTransition && this._isDragging) {
			this._enableOnDragEnd = true;
			this.controls.enabled = false;
		} else {
			this.controls.enabled = this._enabledBeforeTransition;
		}
		// never mid-tween: update() would fight the slerp
		this._update();
		transition.hooks.onTurn?.(_offset.subVectors(this.camera.position, this.controls.target).normalize());
		transition.hooks.onArrive?.();
	}

	// a turn keeps its own distance and goes on from the target, so center, fit and reset zoom land the turn first
	private _moveTarget(target: Vector3): void {
		this._finishTransition();
		const offset = this.camera.position.clone().sub(this.controls.target);
		this.controls.target.copy(target);
		this.camera.position.copy(target).add(offset);
		this._update();
	}

	private _setDistance(distance: number): void {
		this._finishTransition();
		const { minDistance, maxDistance } = this.controls;
		const clamped = Math.min(Math.max(distance, minDistance), maxDistance);
		const direction = this.camera.position.clone().sub(this.controls.target).normalize();
		this._placeCamera(direction, clamped);
		this._update();
	}
}
