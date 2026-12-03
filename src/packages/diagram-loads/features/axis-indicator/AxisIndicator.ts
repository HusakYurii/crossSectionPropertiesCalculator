import {
	CanvasTexture,
	ConeGeometry,
	CylinderGeometry,
	Group,
	Mesh,
	MeshBasicMaterial,
	OrthographicCamera,
	Quaternion,
	Scene,
	SphereGeometry,
	Sprite,
	SpriteMaterial,
	SRGBColorSpace,
	Vector3,
	WebGLRenderer,
	type BufferGeometry,
	type Camera,
	type Material,
} from 'three';
import type { OnUpdate, Unsubscribe } from '@packages-diagram-loads/canvas';
import type { Service } from '@/shared/types/service';
import { syncViewCubeCamera } from '@packages-diagram-loads/features/view-cube';
import { AXIS_INDICATOR_STYLE } from './axisIndicatorStyle';

type AxisIndicatorProps = {
	/** the element the indicator floats over; it has to be a positioning context, the canvas wrapper is */
	container: HTMLElement;
	/** the active camera of the main view, whose orientation the indicator shows; read every frame (it switches projection) */
	getCamera: () => Camera;
	onUpdate: OnUpdate;
};

type AxisSpec = { label: string; direction: Vector3; color: string };

export const AXIS_INDICATOR_AXES: readonly AxisSpec[] = [
	{ label: 'X', direction: new Vector3(1, 0, 0), color: AXIS_INDICATOR_STYLE.X_COLOR },
	{ label: 'Y', direction: new Vector3(0, 1, 0), color: AXIS_INDICATOR_STYLE.Y_COLOR },
	{ label: 'Z', direction: new Vector3(0, 0, 1), color: AXIS_INDICATOR_STYLE.Z_COLOR },
];

// the same cap as ThreeScene: above 2 the renderer gets expensive and the difference is not visible
const MAX_PIXEL_RATIO = 2;
// one world unit is one CSS px, so the half size of the canvas is the half size of the view
const ORTHO_HALF_SIZE = AXIS_INDICATOR_STYLE.SIZE_PX / 2;
// far enough that the whole indicator (at most ORTHO_HALF_SIZE from the origin) lies between near and far
const CAMERA_DISTANCE = ORTHO_HALF_SIZE * 2;
// px of the label texture: a few times the sprite size, so the letter stays sharp at a pixel ratio of 2
const LABEL_TEXTURE_SIZE_PX = 64;
const LABEL_FONT_SIZE_RATIO = 0.8;
const CYLINDER_SEGMENTS = 16;
const Y_AXIS = new Vector3(0, 1, 0);

/** the shaft and the cone of an arrow along +Y from the origin, shared by the three arrows */
export function createArrowGeometries(): { shaft: BufferGeometry; cone: BufferGeometry } {
	const { ARROW_LENGTH_PX, CONE_LENGTH_PX, SHAFT_DIAMETER_PX, CONE_DIAMETER_PX } = AXIS_INDICATOR_STYLE;
	const shaftLength = ARROW_LENGTH_PX - CONE_LENGTH_PX;
	const shaftRadius = SHAFT_DIAMETER_PX / 2;
	// both are centered on the origin by three, so they are moved to start at the origin and end at the tip
	const shaft = new CylinderGeometry(shaftRadius, shaftRadius, shaftLength, CYLINDER_SEGMENTS).translate(0, shaftLength / 2, 0);
	const cone = new ConeGeometry(CONE_DIAMETER_PX / 2, CONE_LENGTH_PX, CYLINDER_SEGMENTS).translate(
		0,
		shaftLength + CONE_LENGTH_PX / 2,
		0,
	);
	return { shaft, cone };
}

/** an arrow from the origin along `direction` (a unit vector), built from the +Y geometries of createArrowGeometries */
export function createAxisArrow(direction: Vector3, geometries: { shaft: BufferGeometry; cone: BufferGeometry }, material: Material): Group {
	const arrow = new Group();
	arrow.add(new Mesh(geometries.shaft, material), new Mesh(geometries.cone, material));
	arrow.quaternion.setFromUnitVectors(Y_AXIS, direction);
	return arrow;
}

/** the axis letter in its color on a transparent square */
function createLabelTexture(label: string, color: string): CanvasTexture {
	const size = LABEL_TEXTURE_SIZE_PX;
	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	const context = canvas.getContext('2d')!;
	context.fillStyle = color;
	context.textAlign = 'center';
	context.textBaseline = 'middle';
	context.font = `${AXIS_INDICATOR_STYLE.LABEL_FONT_WEIGHT} ${size * LABEL_FONT_SIZE_RATIO}px ${AXIS_INDICATOR_STYLE.LABEL_FONT_FAMILY}`;
	context.fillText(label, size / 2, size / 2);

	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	return texture;
}

/**
 * The axis indicator in the bottom-left corner, like in CAD tools: the X, Y and Z arrows turn with the main camera, so
 * the user always sees which way the world axes point, however far they have orbited. It only shows directions: it is
 * not interactive (pointer events pass through to the main canvas) and ignores panning and zooming.
 *
 * Like the view cube it has its own small canvas and renderer, so it never ends up in the main scene (fit to screen,
 * picking), and it renders only on the frames the main camera turned. The labels are sprites, so they always face the
 * viewer, and are drawn over the arrows.
 */
export class AxisIndicator implements Service {
	private _canvas: HTMLCanvasElement;
	private _renderer: WebGLRenderer;
	private _scene = new Scene();
	private _camera = new OrthographicCamera(-ORTHO_HALF_SIZE, ORTHO_HALF_SIZE, ORTHO_HALF_SIZE, -ORTHO_HALF_SIZE, 1, CAMERA_DISTANCE * 2);
	private _getMainCamera: () => Camera;
	private _onUpdate: OnUpdate;
	private _unsubscribeUpdate: Unsubscribe | null = null;
	private _lastQuaternion = new Quaternion();
	private _needsRender = true;

	private _arrowGeometries = createArrowGeometries();
	private _originGeometry = new SphereGeometry(AXIS_INDICATOR_STYLE.ORIGIN_DIAMETER_PX / 2, CYLINDER_SEGMENTS, CYLINDER_SEGMENTS / 2);
	private _originMaterial = new MeshBasicMaterial({ color: AXIS_INDICATOR_STYLE.ORIGIN_COLOR });
	private _arrowMaterials = AXIS_INDICATOR_AXES.map(({ color }) => new MeshBasicMaterial({ color }));
	private _labelMaterials = AXIS_INDICATOR_AXES.map(
		({ label, color }) =>
			// no depth test: a label stays readable when its arrow points away, behind the others
			new SpriteMaterial({ map: createLabelTexture(label, color), transparent: true, depthTest: false, depthWrite: false }),
	);

	constructor({ container, getCamera, onUpdate }: AxisIndicatorProps) {
		this._getMainCamera = getCamera;
		this._onUpdate = onUpdate;

		const { SIZE_PX, MARGIN_PX } = AXIS_INDICATOR_STYLE;
		this._canvas = document.createElement('canvas');
		Object.assign(this._canvas.style, {
			position: 'absolute',
			left: `${MARGIN_PX}px`,
			bottom: `${MARGIN_PX}px`,
			width: `${SIZE_PX}px`,
			height: `${SIZE_PX}px`,
			// only a picture: clicks and drags over it go to the main canvas
			pointerEvents: 'none',
			userSelect: 'none',
		} satisfies Partial<CSSStyleDeclaration>);
		container.appendChild(this._canvas);

		this._renderer = new WebGLRenderer({ canvas: this._canvas, alpha: true, antialias: true });
		this._renderer.setClearColor(0x000000, 0);
		this._renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
		// false: the size is set in CSS above
		this._renderer.setSize(SIZE_PX, SIZE_PX, false);

		this._scene.add(new Mesh(this._originGeometry, this._originMaterial));
		const { ARROW_LENGTH_PX, LABEL_OFFSET_PX, LABEL_SIZE_PX } = AXIS_INDICATOR_STYLE;
		AXIS_INDICATOR_AXES.forEach(({ direction }, i) => {
			this._scene.add(createAxisArrow(direction, this._arrowGeometries, this._arrowMaterials[i]));
			const label = new Sprite(this._labelMaterials[i]);
			label.position.copy(direction).multiplyScalar(ARROW_LENGTH_PX + LABEL_OFFSET_PX);
			label.scale.setScalar(LABEL_SIZE_PX);
			// after the arrows, so the depth test being off puts the letters on top
			label.renderOrder = 1;
			this._scene.add(label);
		});
	}

	get canvas(): HTMLCanvasElement {
		return this._canvas;
	}

	/** the camera the indicator is rendered with; it follows the main camera's orientation */
	get camera(): OrthographicCamera {
		return this._camera;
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
		this._arrowGeometries.shaft.dispose();
		this._arrowGeometries.cone.dispose();
		this._originGeometry.dispose();
		this._originMaterial.dispose();
		this._arrowMaterials.forEach((material) => material.dispose());
		this._labelMaterials.forEach((material) => {
			material.map?.dispose();
			material.dispose();
		});
		this._renderer.dispose();
		this._canvas.remove();
	}

	private _update = (): void => {
		const mainCamera = this._getMainCamera();
		const quaternion = mainCamera.quaternion;
		if (!this._needsRender && quaternion.equals(this._lastQuaternion)) {
			return;
		}
		this._needsRender = false;
		this._lastQuaternion.copy(quaternion);
		syncViewCubeCamera(mainCamera, this._camera, CAMERA_DISTANCE);
		this._renderer.render(this._scene, this._camera);
	};
}
