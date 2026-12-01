import {
	BoxGeometry,
	EdgesGeometry,
	LineBasicMaterial,
	LineSegments,
	Mesh,
	MeshBasicMaterial,
	OrthographicCamera,
	Quaternion,
	Scene,
	WebGLRenderer,
	type Camera,
} from 'three';
import { AxesGizmo, type OnUpdate, type Unsubscribe } from '@packages-diagram-loads/canvas';
import type { Service } from '@/shared/types/service';
import { VIEW_CUBE_STYLE } from './viewCubeStyle';

type ViewCubeProps = {
	/** the element the cube floats over; it has to be a positioning context, the canvas wrapper is */
	container: HTMLElement;
	/** the camera of the main view, whose orientation the cube shows */
	camera: Camera;
	onUpdate: OnUpdate;
};

// the same cap as ThreeScene: above 2 the renderer gets expensive and the difference is not visible
const MAX_PIXEL_RATIO = 2;
// the unit cube seen corner-on is √3 ≈ 1.73 wide, so ±1 fits it with a small margin
const ORTHO_HALF_SIZE = 1;
const CAMERA_DISTANCE = 3;

/**
 * Turns `target` to look at the origin from the same direction, with the same roll, as `source` looks at the scene:
 * only the orientation is copied, so panning and zooming the main view do not move the cube.
 */
export function syncViewCubeCamera(source: Camera, target: Camera, distance = CAMERA_DISTANCE): void {
	target.quaternion.copy(source.quaternion);
	target.position.set(0, 0, distance).applyQuaternion(source.quaternion);
	target.updateMatrixWorld();
}

/**
 * The view cube in the top-right corner, like in CAD tools: a box that turns with the main camera, so it always shows
 * which way the view looks. It has its own small canvas and renderer, so it never ends up in the main scene (fit to
 * screen, picking) and can later take its own pointer events. For now it ignores the mouse, so the orbit controls
 * still get every event. It renders only on the frames the main camera turned.
 */
export class ViewCube implements Service {
	private _canvas: HTMLCanvasElement;
	private _renderer: WebGLRenderer;
	private _scene = new Scene();
	private _camera = new OrthographicCamera(-ORTHO_HALF_SIZE, ORTHO_HALF_SIZE, ORTHO_HALF_SIZE, -ORTHO_HALF_SIZE, 0.1, 10);
	private _mainCamera: Camera;
	private _onUpdate: OnUpdate;
	private _unsubscribeUpdate: Unsubscribe | null = null;
	private _lastQuaternion = new Quaternion();
	private _needsRender = true;

	private _boxGeometry = new BoxGeometry(1, 1, 1);
	private _edgesGeometry = new EdgesGeometry(this._boxGeometry);
	private _faceMaterial = new MeshBasicMaterial({
		color: VIEW_CUBE_STYLE.FACE_COLOR,
		transparent: true,
		opacity: VIEW_CUBE_STYLE.FACE_OPACITY,
		depthWrite: false,
	});
	private _edgeMaterial = new LineBasicMaterial({ color: VIEW_CUBE_STYLE.EDGE_COLOR });
	// the same X (red), Y (green), Z (blue) axes as at the world origin; never updated, so its scale stays fixed
	private _axes = new AxesGizmo();

	constructor({ container, camera, onUpdate }: ViewCubeProps) {
		this._mainCamera = camera;
		this._onUpdate = onUpdate;

		const { SIZE_PX, MARGIN_PX } = VIEW_CUBE_STYLE;
		this._canvas = document.createElement('canvas');
		Object.assign(this._canvas.style, {
			position: 'absolute',
			top: `${MARGIN_PX}px`,
			right: `${MARGIN_PX}px`,
			width: `${SIZE_PX}px`,
			height: `${SIZE_PX}px`,
			pointerEvents: 'none',
			userSelect: 'none',
		} satisfies Partial<CSSStyleDeclaration>);
		container.appendChild(this._canvas);

		this._renderer = new WebGLRenderer({ canvas: this._canvas, alpha: true, antialias: true });
		this._renderer.setClearColor(0x000000, 0);
		this._renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
		// false: the size is set in CSS above
		this._renderer.setSize(SIZE_PX, SIZE_PX, false);

		// the cube is 1 wide, so axes shorter than its half size stay inside it
		this._axes.scale.setScalar(VIEW_CUBE_STYLE.AXES_LENGTH);
		this._axes.material.linewidth = VIEW_CUBE_STYLE.AXES_LINE_WIDTH_PX;
		this._scene.add(
			this._axes,
			new Mesh(this._boxGeometry, this._faceMaterial),
			new LineSegments(this._edgesGeometry, this._edgeMaterial),
		);
	}

	initialize(): void {
		if (this._unsubscribeUpdate) {
			return;
		}
		this._needsRender = true;
		this._unsubscribeUpdate = this._onUpdate(this._update);
	}

	deactivate(): void {
		this._unsubscribeUpdate?.();
		this._unsubscribeUpdate = null;
	}

	dispose(): void {
		this.deactivate();
		this._boxGeometry.dispose();
		this._edgesGeometry.dispose();
		this._faceMaterial.dispose();
		this._edgeMaterial.dispose();
		this._axes.geometry.dispose();
		this._axes.material.dispose();
		this._renderer.dispose();
		this._canvas.remove();
	}

	private _update = (): void => {
		const quaternion = this._mainCamera.quaternion;
		if (!this._needsRender && quaternion.equals(this._lastQuaternion)) {
			return;
		}
		this._needsRender = false;
		this._lastQuaternion.copy(quaternion);
		syncViewCubeCamera(this._mainCamera, this._camera);
		this._renderer.render(this._scene, this._camera);
	};
}
