import type { OrthographicCamera, PerspectiveCamera } from 'three';

/** the camera a 3D view renders with: perspective in the free view, orthographic in the side views */
export type ViewCamera = PerspectiveCamera | OrthographicCamera;

/** the CSS px box of an element, as getBoundingClientRect gives it */
export type ClientRect = {
	left: number;
	top: number;
	width: number;
	height: number;
};

/** how the view projects the world: perspective in the free view, orthographic (true size) in the side views */
export type Projection = 'perspective' | 'orthographic';
