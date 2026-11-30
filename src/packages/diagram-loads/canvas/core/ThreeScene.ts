import {
	Clock,
	Color,
	Line,
	Mesh,
	Points,
	PerspectiveCamera,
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
	/** called after the renderer took its new size, before the next frame is rendered */
	onResize?: (size: CanvasSize) => void;
};

const DEFAULTS = {
	FOV: 75,
	// 1 world unit is 1 m: close enough for the 1 cm grid, far enough for the grid of the most zoomed-out view
	// (OrbitControlsService keeps the camera between 0.1 m and 500 m from its target)
	NEAR: 0.01,
	FAR: 5000,
	// the renderer gets expensive above 2 and the difference is not visible
	MAX_PIXEL_RATIO: 2,
} as const;

/**
 * The part every three.js view has in common: the scene, the camera, the WebGL renderer, following the size of
 * its wrapper, and a render loop that tells its listeners how much time passed. A view adds its objects to
 * `scene` and its interaction services on top.
 */
export class ThreeScene implements Service {
	readonly scene: Scene;
	readonly camera: PerspectiveCamera;
	readonly renderer: WebGLRenderer;

	private _resizeService: ResizeService;
	private _extraServices: Service[] = [];
	private _updateListeners = new Set<UpdateCallback>();
	private _clock = new Clock();
	private _baseFov: number;
	private _useFovAdjustment: boolean;
	private _onResize?: (size: CanvasSize) => void;
	private _frameId = 0;
	private _active = false;

	constructor(props: ThreeSceneProps) {
		this._baseFov = props.fov ?? DEFAULTS.FOV;
		this._useFovAdjustment = props.useFovAdjustment ?? false;
		this._onResize = props.onResize;

		this.scene = new Scene();
		this.scene.background = new Color(props.backgroundColor ?? CANVAS_COLORS.BACKGROUND);

		// the aspect is set on the first resize, the wrapper has no size yet
		this.camera = new PerspectiveCamera(this._baseFov, 1, DEFAULTS.NEAR, DEFAULTS.FAR);
		if (props.cameraPosition) {
			this.camera.position.copy(props.cameraPosition);
		}

		this.renderer = new WebGLRenderer({ canvas: props.canvasEl, antialias: true });

		this._resizeService = new ResizeService({
			wrapper: props.wrapper,
			// the renderer handles the pixel ratio itself, so no minimum backing size is forced
			minSize: { width: 0, height: 0 },
			onResize: this._handleResize,
		});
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
		this.camera.aspect = aspect;
		this.camera.fov = this._useFovAdjustment && aspect < 1 ? this._baseFov / aspect : this._baseFov;
		this.camera.updateProjectionMatrix();

		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DEFAULTS.MAX_PIXEL_RATIO));
		// false: the wrapper sizes the canvas through CSS, setting its style here would fight the layout
		this.renderer.setSize(displayWidth, displayHeight, false);
		this._onResize?.(size);
	};

	private _tick = (): void => {
		this._frameId = requestAnimationFrame(this._tick);
		const deltaMS = this._clock.getDelta() * 1000;
		this._updateListeners.forEach((callback) => callback(deltaMS));
		this.renderer.render(this.scene, this.camera);
	};
}
