import type { Camera, Object3D } from 'three';

export type BaseRaycasterProps = {
	/** the camera the element renders with, or a getter for a view whose camera changes (perspective / orthographic) */
	camera: Camera | (() => Camera);
	/** the element the pointer coordinates are measured against: the canvas the camera renders to */
	domElement: HTMLElement;
	/** read on every cast, so the list may change */
	getObjects: () => Object3D[];
};
