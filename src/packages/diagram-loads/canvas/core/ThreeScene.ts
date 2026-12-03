import {
	Clock,
	Color,
	Line,
	MathUtils,
	Mesh,
	Points,
	Scene,
	WebGLRenderer,
	type ColorRepresentation,
	type Material,
	type Vector3Like,
} from 'three';
import { CANVAS_COLORS } from '@/shared/styles/canvasColors';
import type { Service } from '@/shared/types/service';
import { ResizeService } from '@/shared/services/canvas/ResizeService';
import type { CanvasSize } from '@/shared/services/canvas/canvas.types';
import type { UpdateCallback, Unsubscribe } from './ThreeScene.types';
import type { ViewCamera } from '../viewportMath.types';
import { VIEW_CAMERA, ViewCameras } from './ViewCameras';

type ThreeSceneProps = {
	canvasEl: HTMLCanvasElement;
	/** the element whose size the canvas follows */
	wrapper: HTMLElement;
	/** defaults to the background of every other canvas of the app */
	backgroundColor?: ColorRepresentation;
	cameraPosition?: Vector3Like;
	/** the vertical field of view, in degrees */
	fov?: number;
	/**
	 * widens the field of view on a portrait canvas, so what fits horizontally on a landscape one still fits
	 * (Hor+ scaling); off, a narrow canvas crops the sides
	 */
	useFovAdjustment?: boolean;
	/**
	 * the highest framebuffer px per CSS px the renderer uses (DEFAULTS.MAX_PIXEL_RATIO); 1 renders the same pixels on
	 * every screen, for screenshot tests. The scale and the grid spacing are in CSS px and do not depend on it
	 */
	maxPixelRatio?: number;
	/** called after the renderer took its new size, before the next frame is rendered */
	onResize?: (size: CanvasSize) => void;
};

const DEFAULTS = {
	FOV: VIEW_CAMERA.FOV,
	// the renderer gets expensive above 2 and the difference is not visible
	MAX_PIXEL_RATIO: 2,
} as const;

/**
 * The vertical field of view, in degrees, that keeps the horizontal one of `baseFov` on a portrait canvas (Hor+): a
 * landscape or square canvas keeps `baseFov`. Always under 180 degrees, however narrow the canvas.
 */
export function getHorPlusFov(baseFov: number, aspect: number): number {
	if (!(aspect > 0) || aspect >= 1) {
		return baseFov;
	}
	const halfTan = Math.tan(MathUtils.degToRad(baseFov) / 2);
	return MathUtils.radToDeg(2 * Math.atan(halfTan / aspect));
}

/**
 * The part every three.js view has in common: the scene, the cameras (perspective and orthographic, see
 * ViewCameras; `camera` is the active one), the WebGL renderer, following the size of its wrapper, and a render loop that tells its listeners how much time passed. A view adds its objects to
 * `scene` and its interaction services on top.
 */
export class ThreeScene implements Service {
	readonly scene: Scene;
	readonly cameras: ViewCameras;
	readonly renderer: WebGLRenderer;

	private _resizeService: ResizeService;
	private _extraServices: Service[] = [];
	private _updateListeners = new Set<UpdateCallback>();
	private _clock = new Clock();
	private _baseFov: number;
	private _useFovAdjustment: boolean;
	private _maxPixelRatio: number;
	private _onResize?: (size: CanvasSize) => void;
	private _lastSize: CanvasSize | null = null;
	private _pixelRatioQuery: MediaQueryList | null = null;
	private _frameId = 0;
	private _active = false;

	constructor(props: ThreeSceneProps) {
		this._baseFov = props.fov ?? DEFAULTS.FOV;
		this._useFovAdjustment = props.useFovAdjustment ?? false;
		this._maxPixelRatio = props.maxPixelRatio ?? DEFAULTS.MAX_PIXEL_RATIO;
		this._onResize = props.onResize;

		this.scene = new Scene();
		this.scene.background = new Color(props.backgroundColor ?? CANVAS_COLORS.BACKGROUND);

		// the aspect is set on the first resize, the wrapper has no size yet
		this.cameras = new ViewCameras(this._baseFov);
		if (props.cameraPosition) {
			this.cameras.perspective.position.copy(props.cameraPosition);
		}

		this.renderer = new WebGLRenderer({ canvas: props.canvasEl, antialias: true });

		this._resizeService = new ResizeService({
			wrapper: props.wrapper,
			// the renderer handles the pixel ratio itself, so no minimum backing size is forced
			minSize: { width: 0, height: 0 },
			onResize: this._handleResize,
		});
	}

	/** the camera the view renders with: perspective in the free view, orthographic in the side views */
	get camera(): ViewCamera {
		return this.cameras.camera;
	}

	get domElement(): HTMLCanvasElement {
		return this.renderer.domElement;
	}

	/** calls back on every frame, before it is rendered, with the milliseconds since the previous one */
	onUpdate = (callback: UpdateCallback): Unsubscribe => {
		this._updateListeners.add(callback);
		return () => this._updateListeners.delete(callback);
	};

	/** Adds an interaction service. It is started after the scene and stopped before it. */
	addService(service: Service): void {
		this._extraServices.push(service);
		if (this._active) {
			service.initialize();
		}
	}

	initialize(): void {
		if (this._active) {
			return;
		}

		this._resizeService.initialize();
		this._watchPixelRatio();
		this._extraServices.forEach((service) => service.initialize());
		this._active = true;
		// the time the view was hidden must not arrive as one huge delta
		this._clock.getDelta();
		this._tick();
	}

	deactivate(): void {
		if (!this._active) {
			return;
		}

		cancelAnimationFrame(this._frameId);
		[...this._extraServices].reverse().forEach((service) => service.deactivate());
		this._resizeService.deactivate();
		this._unwatchPixelRatio();
		this._active = false;
	}

	/** stops the scene and frees what it holds on the GPU; the scene cannot be used afterwards */
	dispose(): void {
		this.deactivate();
		this._updateListeners.clear();
		this.scene.traverse((object) => {
			// lines too: grids and helpers hold a geometry and a material as well
			if (object instanceof Mesh || object instanceof Line || object instanceof Points) {
				object.geometry.dispose();
				const materials: Material[] = Array.isArray(object.material) ? object.material : [object.material];
				materials.forEach((material) => material.dispose());
			}
		});
		this.scene.clear();
		this.renderer.dispose();
	}

	private _handleResize = (size: CanvasSize): void => {
		const { displayWidth, displayHeight } = size;
		// a hidden view reports 0, and an aspect of 0 or Infinity breaks the projection
		if (displayWidth === 0 || displayHeight === 0) {
			return;
		}

		const aspect = displayWidth / displayHeight;
		const fov = this._useFovAdjustment ? getHorPlusFov(this._baseFov, aspect) : this._baseFov;
		this.cameras.setViewport(displayWidth, displayHeight, fov);

		this._lastSize = size;
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this._maxPixelRatio));
		// false: the wrapper sizes the canvas through CSS, setting its style here would fight the layout
		this.renderer.setSize(displayWidth, displayHeight, false);
		this._onResize?.(size);
	};

	/**
	 * Moving the window to a screen of another pixel ratio changes no CSS size, so the resize observer stays silent:
	 * a media query on the current ratio tells, and the renderer takes the new one. Re-armed on every change, since
	 * the query only matches the ratio it was made with.
	 */
	private _watchPixelRatio(): void {
		this._unwatchPixelRatio();
		this._pixelRatioQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
		this._pixelRatioQuery.addEventListener('change', this._handlePixelRatioChange);
	}

	private _unwatchPixelRatio(): void {
		this._pixelRatioQuery?.removeEventListener('change', this._handlePixelRatioChange);
		this._pixelRatioQuery = null;
	}

	private _handlePixelRatioChange = (): void => {
		this._watchPixelRatio();
		if (this._lastSize) {
			this._handleResize(this._lastSize);
		}
	};

	private _tick = (): void => {
		this._frameId = requestAnimationFrame(this._tick);
		const deltaMS = this._clock.getDelta() * 1000;
		this._updateListeners.forEach((callback) => callback(deltaMS));
		this.renderer.render(this.scene, this.camera);
	};
}
