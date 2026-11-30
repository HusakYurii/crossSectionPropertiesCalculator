import { Sphere, Vector3, type Box3, type PerspectiveCamera } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Service } from '@/shared/types/service';
import type { OnUpdate, Unsubscribe } from '../core/ThreeScene.types';

type OrbitControlsServiceProps = {
	camera: PerspectiveCamera;
	domElement: HTMLElement;
	onUpdate: OnUpdate;
};

const DAMPING_FACTOR = 0.05;
/**
 * how close and how far the camera may get to its target, in world units (m). Close up the 1 cm grid cells are about
 * 40 CSS px wide; far out they are 10 to 20 m. ThreeScene's camera near and far planes cover this range, the
 * floor (GRID.SIZE) included
 */
const ZOOM_DISTANCE = {
	MIN: 0.1,
	MAX: 500,
} as const;

/**
 * Rotate, pan and zoom around a target with the mouse, plus the view actions of the quick actions bar
 * (center, reset zoom, fit). Damping keeps moving the camera after the mouse is released, so the controls
 * are updated on every frame of the scene.
 */
export class OrbitControlsService implements Service {
	readonly controls: OrbitControls;

	private _camera: PerspectiveCamera;
	private _onUpdate: OnUpdate;
	private _unsubscribeUpdate: Unsubscribe | null = null;
	// the camera-to-target distance the view opens with is the one "reset zoom" goes back to
	private _startDistance: number;

	constructor(props: OrbitControlsServiceProps) {
		this._camera = props.camera;
		this._onUpdate = props.onUpdate;

		this.controls = new OrbitControls(props.camera, props.domElement);
		this.controls.enableDamping = true;
		this.controls.dampingFactor = DAMPING_FACTOR;
		this.controls.minDistance = ZOOM_DISTANCE.MIN;
		this.controls.maxDistance = ZOOM_DISTANCE.MAX;
		this._startDistance = this._camera.position.distanceTo(this.controls.target);
	}

	initialize(): void {
		if (this._unsubscribeUpdate) {
			return;
		}

		this.controls.enabled = true;
		this._unsubscribeUpdate = this._onUpdate(() => {
			if (this.controls.enabled) {
				this.controls.update();
			}
		});
	}

	deactivate(): void {
		this.controls.enabled = false;
		this._unsubscribeUpdate?.();
		this._unsubscribeUpdate = null;
	}

	dispose(): void {
		this.deactivate();
		this.controls.dispose();
	}

	enable = (): void => {
		this.controls.enabled = true;
	};

	disable = (): void => {
		this.controls.enabled = false;
	};

	/** moves the target to world (0, 0, 0), keeping the direction and distance the camera looks from */
	centerView = (): void => {
		this._moveTarget(new Vector3(0, 0, 0));
	};

	/** goes back to the distance the view opened with, looking from the current direction */
	resetZoom = (): void => {
		this._setDistance(this._startDistance);
	};

	/** looks at the middle of the box from far enough that all of it fits, from the current direction */
	fitToBounds = (box: Box3, margin = 1.2): void => {
		if (box.isEmpty()) {
			return;
		}

		const sphere = box.getBoundingSphere(new Sphere());
		// the sphere has to fit in the narrower of the two fields of view
		const verticalFov = (this._camera.fov * Math.PI) / 180;
		const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * this._camera.aspect);
		const fov = Math.min(verticalFov, horizontalFov);
		const distance = (sphere.radius * margin) / Math.sin(fov / 2);

		this._moveTarget(sphere.center);
		this._setDistance(distance);
	};

	private _moveTarget(target: Vector3): void {
		const offset = this._camera.position.clone().sub(this.controls.target);
		this.controls.target.copy(target);
		this._camera.position.copy(target).add(offset);
		this.controls.update();
	}

	private _setDistance(distance: number): void {
		const direction = this._camera.position.clone().sub(this.controls.target).normalize();
		this._camera.position.copy(this.controls.target).addScaledVector(direction, distance);
		this.controls.update();
	}
}
