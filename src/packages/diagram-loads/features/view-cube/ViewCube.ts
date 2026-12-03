import {
	CanvasTexture,
	EdgesGeometry,
	LineBasicMaterial,
	LineSegments,
	Mesh,
	MeshBasicMaterial,
	OrthographicCamera,
	Quaternion,
	Scene,
	SRGBColorSpace,
	WebGLRenderer,
	type BufferGeometry,
	type Camera,
} from 'three';
import type { OnUpdate, Unsubscribe } from '@packages-diagram-loads/canvas';
import type { Service } from '@/shared/types/service';
import { VIEW_CUBE_STYLE } from './viewCubeStyle';
import { VIEW_CUBE_PARTS, createTruncatedCubeGeometry } from './truncatedCubeGeometry';

type ViewCubeProps = {
	/** the element the cube floats over; it has to be a positioning context, the canvas wrapper is */
	container: HTMLElement;
	/** the active camera of the main view, whose orientation the cube shows; read every frame (it switches projection) */
	getCamera: () => Camera;
	onUpdate: OnUpdate;
};

// the same cap as ThreeScene: above 2 the renderer gets expensive and the difference is not visible
const MAX_PIXEL_RATIO = 2;
// the unit cube seen corner-on is √3 ≈ 1.73 wide, so ±1 fits it with a small margin
const ORTHO_HALF_SIZE = 1;
const CAMERA_DISTANCE = 3;
// px of the label texture per face: a face is at most about 100 device px on screen, so this keeps the text sharp
const LABEL_TEXTURE_SIZE_PX = 128;
// the longest label may take this share of the face width
const LABEL_MAX_WIDTH_RATIO = 0.82;

/** a face of the cube: the translucent face color with its label on top, drawn on a canvas */
function createFaceTexture(label: string): CanvasTexture {
	const size = LABEL_TEXTURE_SIZE_PX;
	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	const context = canvas.getContext('2d')!;

	context.globalAlpha = VIEW_CUBE_STYLE.FACE_OPACITY;
	context.fillStyle = VIEW_CUBE_STYLE.FACE_COLOR;
	context.fillRect(0, 0, size, size);

	// the text is opaque, so it stays readable on the translucent face
	context.globalAlpha = 1;
	context.fillStyle = VIEW_CUBE_STYLE.LABEL_COLOR;
	context.textAlign = 'center';
	context.textBaseline = 'middle';
	let fontSize = size * VIEW_CUBE_STYLE.LABEL_FONT_SIZE_RATIO;
	context.font = `${VIEW_CUBE_STYLE.LABEL_FONT_WEIGHT} ${fontSize}px ${VIEW_CUBE_STYLE.LABEL_FONT_FAMILY}`;
	const maxWidth = size * LABEL_MAX_WIDTH_RATIO;
	const width = context.measureText(label).width;
	if (width > maxWidth) {
		fontSize *= maxWidth / width;
		context.font = `${VIEW_CUBE_STYLE.LABEL_FONT_WEIGHT} ${fontSize}px ${VIEW_CUBE_STYLE.LABEL_FONT_FAMILY}`;
	}
	context.fillText(label, size / 2, size / 2);

	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	return texture;
}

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
 * which way the view looks. It is a cube with its corners cut off: 6 octagonal faces and 8 corner triangles (see
 * VIEW_CUBE_PARTS). It has its own small canvas and renderer, so it never ends up in the main scene (fit to screen,
 * picking) and takes its own pointer events: the main canvas is a sibling, so the orbit controls never see them. It
 * renders only on the frames the main camera turned or a part was hovered.
 */
export class ViewCube implements Service {
	private _canvas: HTMLCanvasElement;
	private _renderer: WebGLRenderer;
	private _scene = new Scene();
	private _camera = new OrthographicCamera(-ORTHO_HALF_SIZE, ORTHO_HALF_SIZE, ORTHO_HALF_SIZE, -ORTHO_HALF_SIZE, 0.1, 10);
	private _getMainCamera: () => Camera;
	private _onUpdate: OnUpdate;
	private _unsubscribeUpdate: Unsubscribe | null = null;
	private _lastQuaternion = new Quaternion();
	private _needsRender = true;

	private _geometry: BufferGeometry = createTruncatedCubeGeometry(VIEW_CUBE_STYLE.CORNER_CUT);
	// 1 degree: the fan edges inside a flat face are coplanar and stay hidden, only the outlines of the faces are drawn
	private _edgesGeometry = new EdgesGeometry(this._geometry, 1);
	// the corners share one plain texture, but each has its own material so it can be darkened on its own
	private _cornerTexture = createFaceTexture('');
	// one material per part, in the order of VIEW_CUBE_PARTS, each face with its label; the translucency is in the texture
	private _faceMaterials = VIEW_CUBE_PARTS.map(
		(part) =>
			new MeshBasicMaterial({
				map: part.kind === 'face' ? createFaceTexture(part.label) : this._cornerTexture,
				transparent: true,
				depthWrite: false,
			}),
	);
	private _mesh = new Mesh(this._geometry, this._faceMaterials);
	private _hoveredPart: number | null = null;
	private _edgeMaterial = new LineBasicMaterial({ color: VIEW_CUBE_STYLE.EDGE_COLOR });

	constructor({ container, getCamera, onUpdate }: ViewCubeProps) {
		this._getMainCamera = getCamera;
		this._onUpdate = onUpdate;

		const { SIZE_PX, MARGIN_PX } = VIEW_CUBE_STYLE;
		this._canvas = document.createElement('canvas');
		Object.assign(this._canvas.style, {
			position: 'absolute',
			top: `${MARGIN_PX}px`,
			right: `${MARGIN_PX}px`,
			width: `${SIZE_PX}px`,
			height: `${SIZE_PX}px`,
			pointerEvents: 'auto',
			touchAction: 'none',
			userSelect: 'none',
		} satisfies Partial<CSSStyleDeclaration>);
		container.appendChild(this._canvas);

		this._renderer = new WebGLRenderer({ canvas: this._canvas, alpha: true, antialias: true });
		this._renderer.setClearColor(0x000000, 0);
		this._renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
		// false: the size is set in CSS above
		this._renderer.setSize(SIZE_PX, SIZE_PX, false);

		// keeps the labels sharp on faces seen at a steep angle
		const anisotropy = this._renderer.capabilities.getMaxAnisotropy();
		this._faceMaterials.forEach((material) => {
			material.map!.anisotropy = anisotropy;
		});

		this._scene.add(this._mesh, new LineSegments(this._edgesGeometry, this._edgeMaterial));
		// so raycasts work before the first render
		this._scene.updateMatrixWorld();
	}

	get canvas(): HTMLCanvasElement {
		return this._canvas;
	}

	/** the camera the cube is rendered with; it follows the main camera's orientation */
	get camera(): OrthographicCamera {
		return this._camera;
	}

	/** the cube mesh: a raycast hit's face.materialIndex is the index of the part in VIEW_CUBE_PARTS */
	get mesh(): Mesh {
		return this._mesh;
	}

	/** darkens one part (an index of VIEW_CUBE_PARTS), or none with null */
	setHovered(partIndex: number | null): void {
		if (this._hoveredPart !== null) {
			this._faceMaterials[this._hoveredPart]?.color.setScalar(1);
		}
		this._hoveredPart = partIndex;
		if (partIndex !== null) {
			// in sRGB: setScalar(0.85) would be linear and look like a darkening of only 7%
			const k = 1 - VIEW_CUBE_STYLE.HOVER_DARKEN;
			this._faceMaterials[partIndex]?.color.setRGB(k, k, k, SRGBColorSpace);
		}
		this._needsRender = true;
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
		this._geometry.dispose();
		this._edgesGeometry.dispose();
		this._faceMaterials.forEach((material, i) => {
			// the corners share one texture, disposed once below
			if (VIEW_CUBE_PARTS[i].kind === 'face') {
				material.map?.dispose();
			}
			material.dispose();
		});
		this._cornerTexture.dispose();
		this._edgeMaterial.dispose();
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
		syncViewCubeCamera(mainCamera, this._camera);
		this._renderer.render(this._scene, this._camera);
	};
}
