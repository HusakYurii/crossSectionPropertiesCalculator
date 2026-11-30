import type { Vector2Like, Vector3Like } from 'three';

export type SceneLightsConfig = {
	ambientLight: {
		color: number;
		intensity: number;
	};
	directionalLight: {
		color: number;
		intensity: number;
		position: Vector3Like;
	};
	/** the box the directional light's shadow camera sees; shadows outside it are not drawn */
	shadow: {
		top: number;
		bottom: number;
		left: number;
		right: number;
		near: number;
		far: number;
		mapSize: Vector2Like;
	};
};
