import { OrthographicCamera, PerspectiveCamera } from 'three';
import type { Projection, ViewCamera } from '../viewportMath.types';

export const VIEW_CAMERA = {
	/** the vertical field of view of the perspective camera, in degrees: wide enough for depth, narrow enough not to distort */
	FOV: 45,
	/**
	 * the perspective near plane is this fraction of the camera-to-target distance: the depth buffer then resolves about
	 * 6e-6 of that distance at the target (24 bit), so objects lying on each other (a load arrow on a member) never z-fight
	 */
	NEAR_FRACTION: 0.01,
	/** the near plane never gets closer than this, in m */
	MIN_NEAR: 0.001,
	/**
	 * how far behind the target the orthographic camera stands, in m: its distance does not change the picture, only
	 * what is clipped, so it stands far enough that nothing of a structure is behind it (the floor is GRID.SIZE wide)
	 */
	ORTHO_STANDOFF: 1000,
	ORTHO_NEAR: 0.1,
} as const;

/**
 * The two cameras of a 3D view and the one that is active: perspective for the free view, orthographic for the side
 * views, where 1 m is the same length everywhere on screen. Both share the pose: switching copies it over.
 *
 * The orthographic frustum is the canvas size in CSS px (left = -width / 2 ... top = height / 2), so its zoom is CSS px
 * per metre and a resize keeps the scale, like the 2D canvas.
 */
export class ViewCameras {
	readonly perspective: PerspectiveCamera;
	readonly orthographic: OrthographicCamera;
	private _projection: Projection = 'perspective';
	private _width = 0;
	private _height = 0;

	constructor(fov: number = VIEW_CAMERA.FOV) {
		this.perspective = new PerspectiveCamera(fov, 1, 0.01, 5000);
		// a 1 x 1 frustum until the first resize: nothing is drawn before it
		this.orthographic = new OrthographicCamera(-0.5, 0.5, 0.5, -0.5, VIEW_CAMERA.ORTHO_NEAR, 2 * VIEW_CAMERA.ORTHO_STANDOFF);
	}

	/** the camera the view renders and picks with */
	get camera(): ViewCamera {
		return this._projection === 'perspective' ? this.perspective : this.orthographic;
	}

	get projection(): Projection {
		return this._projection;
	}

	/** the CSS size of the canvas, as the renderer was last given it (0 before the first resize) */
	get viewportWidth(): number {
		return this._width;
	}

	get viewportHeight(): number {
		return this._height;
	}

	/** follows the canvas: the aspect and the field of view of the perspective camera, the frustum of the orthographic one */
	setViewport(width: number, height: number, fov: number = this.perspective.fov): void {
		if (!(width > 0) || !(height > 0)) {
			return;
		}
		this._width = width;
		this._height = height;

		this.perspective.aspect = width / height;
		this.perspective.fov = fov;
		this.perspective.updateProjectionMatrix();

		const ortho = this.orthographic;
		ortho.left = -width / 2;
		ortho.right = width / 2;
		ortho.top = height / 2;
		ortho.bottom = -height / 2;
		ortho.updateProjectionMatrix();
	}

	/** makes the other camera active, in the pose of the current one; the scale is the caller's (OrbitControlsService) */
	setProjection(projection: Projection): ViewCamera {
		if (projection === this._projection) {
			return this.camera;
		}
		const from = this.camera;
		this._projection = projection;
		const to = this.camera;
		to.position.copy(from.position);
		to.quaternion.copy(from.quaternion);
		to.up.copy(from.up);
		to.updateMatrixWorld();
		return to;
	}

	/**
	 * Fits the perspective near and far planes to the camera-to-target `distance`: near a fixed fraction of it, far
	 * `reach` (whatever the view must still show). The orthographic planes are fixed (VIEW_CAMERA.ORTHO_STANDOFF).
	 */
	updateClipPlanes(distance: number, reach: number): void {
		if (!(distance > 0) || !(reach > 0)) {
			return;
		}
		const camera = this.perspective;
		const near = Math.max(distance * VIEW_CAMERA.NEAR_FRACTION, VIEW_CAMERA.MIN_NEAR);
		const far = Math.max(reach, near * 2);
		if (camera.near !== near || camera.far !== far) {
			camera.near = near;
			camera.far = far;
			camera.updateProjectionMatrix();
		}
	}
}
