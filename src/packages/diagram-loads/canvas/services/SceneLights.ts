import { AmbientLight, DirectionalLight, PCFSoftShadowMap, type Scene, type WebGLRenderer } from 'three';
import type { SceneLightsConfig } from './SceneLights.types';

type SceneLightsProps = {
	scene: Scene;
	renderer: WebGLRenderer;
	/** each section that is given replaces only the fields it names */
	config?: { [K in keyof SceneLightsConfig]?: Partial<SceneLightsConfig[K]> };
};

export const DEFAULT_LIGHTS_CONFIG: SceneLightsConfig = {
	ambientLight: {
		color: 0xa2d7fa,
		intensity: 0.5,
	},
	directionalLight: {
		color: 0xf1f584,
		intensity: 2,
		position: { x: 3, y: 10, z: 10 },
	},
	shadow: {
		top: 2,
		bottom: -2,
		left: -2,
		right: 2,
		near: 0.1,
		far: 20,
		mapSize: { x: 512, y: 512 },
	},
};

/** a soft ambient light and one directional light that casts shadows */
export class SceneLights {
	readonly ambientLight: AmbientLight;
	readonly directionalLight: DirectionalLight;

	private _scene: Scene;

	constructor({ scene, renderer, config = {} }: SceneLightsProps) {
		this._scene = scene;
		const ambient = { ...DEFAULT_LIGHTS_CONFIG.ambientLight, ...config.ambientLight };
		const directional = { ...DEFAULT_LIGHTS_CONFIG.directionalLight, ...config.directionalLight };
		const shadow = { ...DEFAULT_LIGHTS_CONFIG.shadow, ...config.shadow };

		this.ambientLight = new AmbientLight(ambient.color, ambient.intensity);

		this.directionalLight = new DirectionalLight(directional.color, directional.intensity);
		this.directionalLight.position.copy(directional.position);
		this.directionalLight.castShadow = true;

		const shadowCamera = this.directionalLight.shadow.camera;
		shadowCamera.top = shadow.top;
		shadowCamera.bottom = shadow.bottom;
		shadowCamera.left = shadow.left;
		shadowCamera.right = shadow.right;
		shadowCamera.near = shadow.near;
		shadowCamera.far = shadow.far;
		this.directionalLight.shadow.mapSize.set(shadow.mapSize.x, shadow.mapSize.y);

		scene.add(this.ambientLight, this.directionalLight);
		renderer.shadowMap.enabled = true;
		renderer.shadowMap.type = PCFSoftShadowMap;
	}

	dispose(): void {
		this._scene.remove(this.ambientLight, this.directionalLight);
		this.directionalLight.shadow.map?.dispose();
		this.ambientLight.dispose();
		this.directionalLight.dispose();
	}
}
