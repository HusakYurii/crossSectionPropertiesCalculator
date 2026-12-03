import type { Intersection } from 'three';
import { BaseRaycaster } from '@packages-diagram-loads/canvas';
import { VIEW_CUBE_PARTS } from '@packages-diagram-loads/features/view-cube/truncatedCubeGeometry';
import type { ViewCubeTarget } from '@packages-diagram-loads/features/view-cube/truncatedCubeGeometry.types';
import type { ViewCube } from '@packages-diagram-loads/features/view-cube/ViewCube';

type ViewCubeInteractionServiceProps = {
	viewCube: ViewCube;
	onSelect: (target: ViewCubeTarget) => void;
	/** the cube canvas takes the wheel over its corner; it is passed on here (the main canvas), so zooming still works there */
	wheelTarget?: HTMLElement;
};

/** past this many CSS px between press and release, it is a drag, not a click */
const CLICK_TOLERANCE_PX = 4;

/** the part of the cube under the pointer, from the hits nearest first; only the nearest counts, the cube is convex */
export function pickViewCubePart(hits: Intersection[]): number | null {
	const index = hits[0]?.face?.materialIndex;
	return index !== undefined && Number.isInteger(index) && index >= 0 && index < VIEW_CUBE_PARTS.length ? index : null;
}

/** Hover and click on the parts of the view cube: a click on a part calls onSelect with what it aligns the camera to. */
export class ViewCubeInteractionService extends BaseRaycaster {
	private _viewCube: ViewCube;
	private _onSelect: (target: ViewCubeTarget) => void;
	private _wheelTarget: HTMLElement | undefined;
	private _active = false;
	private _hovered: number | null = null;
	private _pressed: { part: number | null; x: number; y: number } | null = null;

	constructor({ viewCube, onSelect, wheelTarget }: ViewCubeInteractionServiceProps) {
		super({ camera: viewCube.camera, domElement: viewCube.canvas, getObjects: () => [viewCube.mesh] });
		this._viewCube = viewCube;
		this._onSelect = onSelect;
		this._wheelTarget = wheelTarget;
	}

	initialize(): void {
		if (this._active) {
			return;
		}
		this._active = true;
		const el = this.domElement;
		el.addEventListener('pointermove', this._handleMove);
		el.addEventListener('pointerleave', this._handleLeave);
		el.addEventListener('pointerdown', this._handleDown);
		el.addEventListener('pointerup', this._handleUp);
		el.addEventListener('pointercancel', this._handleCancel);
		el.addEventListener('wheel', this._handleWheel, { passive: false });
		el.addEventListener('contextmenu', this._handleContextMenu);
	}

	deactivate(): void {
		if (!this._active) {
			return;
		}
		this._active = false;
		const el = this.domElement;
		el.removeEventListener('pointermove', this._handleMove);
		el.removeEventListener('pointerleave', this._handleLeave);
		el.removeEventListener('pointerdown', this._handleDown);
		el.removeEventListener('pointerup', this._handleUp);
		el.removeEventListener('pointercancel', this._handleCancel);
		el.removeEventListener('wheel', this._handleWheel);
		el.removeEventListener('contextmenu', this._handleContextMenu);
		this._setHovered(null);
		this._pressed = null;
	}

	private _pick(event: PointerEvent): number | null {
		return pickViewCubePart(this.intersect(event.clientX, event.clientY));
	}

	private _setHovered(part: number | null): void {
		if (part !== this._hovered) {
			this._hovered = part;
			this._viewCube.setHovered(part);
		}
		this.domElement.style.cursor = part !== null ? 'pointer' : '';
	}

	private _handleMove = (event: PointerEvent): void => {
		this._setHovered(this._pick(event));
	};

	private _handleLeave = (): void => {
		this._setHovered(null);
	};

	private _handleDown = (event: PointerEvent): void => {
		if (event.button !== 0) {
			return;
		}
		this._pressed = { part: this._pick(event), x: event.clientX, y: event.clientY };
		this.domElement.setPointerCapture(event.pointerId);
	};

	private _handleUp = (event: PointerEvent): void => {
		if (event.button !== 0) {
			return;
		}
		const pressed = this._pressed;
		this._pressed = null;
		if (!pressed || pressed.part === null) {
			return;
		}
		const moved = Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y);
		if (this._pick(event) === pressed.part && moved <= CLICK_TOLERANCE_PX) {
			this._onSelect(VIEW_CUBE_PARTS[pressed.part]);
			// the cube turns away under a still pointer, so the clicked part must not stay dark; the next move picks again
			this._setHovered(null);
		}
	};

	// a cancelled touch never gets its pointerup
	private _handleCancel = (): void => {
		this._pressed = null;
	};

	private _handleWheel = (event: WheelEvent): void => {
		if (!this._wheelTarget) {
			return;
		}
		// the copy is dispatched on the main canvas, so the page must not scroll with the original
		event.preventDefault();
		this._wheelTarget.dispatchEvent(new WheelEvent('wheel', {
			deltaX: event.deltaX,
			deltaY: event.deltaY,
			deltaZ: event.deltaZ,
			deltaMode: event.deltaMode,
			clientX: event.clientX,
			clientY: event.clientY,
			screenX: event.screenX,
			screenY: event.screenY,
			ctrlKey: event.ctrlKey,
			shiftKey: event.shiftKey,
			altKey: event.altKey,
			metaKey: event.metaKey,
			bubbles: true,
			cancelable: true,
		}));
	};

	private _handleContextMenu = (event: Event): void => {
		event.preventDefault();
	};
}
