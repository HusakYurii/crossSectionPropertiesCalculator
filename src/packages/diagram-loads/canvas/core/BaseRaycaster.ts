import { Raycaster, Vector2, type Camera, type Intersection, type Object3D } from 'three';
import type { Service } from '@/shared/types/service';
import type { BaseRaycasterProps } from './BaseRaycaster.types';
import { clientToNdc } from '../viewportMath';

/**
 * The part every picking service has in common: the pointer position to a ray from the camera, and the objects it hits.
 * A subclass adds the pointer events that use it.
 */
export abstract class BaseRaycaster implements Service {
	protected readonly domElement: HTMLElement;
	private _getCamera: () => Camera;
	private _getObjects: () => Object3D[];
	private _raycaster = new Raycaster();
	private _ndc = new Vector2();

	constructor(props: BaseRaycasterProps) {
		const { camera } = props;
		this._getCamera = typeof camera === 'function' ? camera : () => camera;
		this.domElement = props.domElement;
		this._getObjects = props.getObjects;
	}

	/** the camera the rays are cast from, read on every cast */
	protected get camera(): Camera {
		return this._getCamera();
	}

	/** client px to normalized device coordinates of domElement (-1..1, y up); null when it has no size */
	protected toNdc(clientX: number, clientY: number, out = this._ndc): Vector2 | null {
		return clientToNdc(this.domElement.getBoundingClientRect(), clientX, clientY, out);
	}

	/** the hits under the pointer, nearest first; [] when the element has no size */
	protected intersect(clientX: number, clientY: number, recursive = false): Intersection[] {
		const ndc = this.toNdc(clientX, clientY);
		if (!ndc) {
			return [];
		}
		this._raycaster.setFromCamera(ndc, this.camera);
		return this._raycaster.intersectObjects(this._getObjects(), recursive);
	}

	abstract initialize(): void;
	abstract deactivate(): void;

	dispose(): void {
		this.deactivate();
	}
}
