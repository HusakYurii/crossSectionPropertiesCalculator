import { vi } from 'vitest';
import { Vector3 } from 'three';
import { ViewCameras } from '@packages-diagram-loads/canvas/core/ViewCameras';
import { OrbitControlsService } from '@packages-diagram-loads/canvas/services/OrbitControlsService';
import type { UpdateCallback } from '@packages-diagram-loads/canvas/core/ThreeScene.types';

export const VIEWPORT = { width: 800, height: 600 } as const;
export const RECT = { left: 0, top: 0, width: VIEWPORT.width, height: VIEWPORT.height } as const;

type Listener = (event: unknown) => void;

/**
 * A stand-in for the canvas, enough for OrbitControls in the node test environment: it keeps the listeners, so a test
 * can send a wheel event, and has the CSS size of VIEWPORT
 */
export function makeElement() {
	const listeners = new Map<string, Set<Listener>>();
	const noop = () => {};
	const element = {
		addEventListener: (type: string, listener: Listener) => {
			if (!listeners.has(type)) {
				listeners.set(type, new Set());
			}
			listeners.get(type)!.add(listener);
		},
		removeEventListener: (type: string, listener: Listener) => listeners.get(type)?.delete(listener),
		setPointerCapture: noop,
		releasePointerCapture: noop,
		getRootNode: () => ({ addEventListener: noop, removeEventListener: noop }),
		ownerDocument: { addEventListener: noop, removeEventListener: noop },
		style: {},
		clientWidth: VIEWPORT.width,
		clientHeight: VIEWPORT.height,
		getBoundingClientRect: () => RECT,
	} as unknown as HTMLElement;
	/** one wheel notch at client (x, y): negative deltaY zooms in */
	const dispatch = (type: string, event: object) => [...(listeners.get(type) ?? [])].forEach((listener) => listener(event));
	const wheel = (clientX: number, clientY: number, deltaY: number) =>
		dispatch('wheel', { clientX, clientY, deltaY, deltaMode: 0, ctrlKey: false, preventDefault: noop });
	/**
	 * a mouse pointer event (pointerdown, pointermove, pointerup, pointercancel, pointerleave) at client (x, y). `buttons` is left out
	 * unless given; `target` is the element the event is aimed at. Returns the event, whose stopPropagation and
	 * preventDefault are spies.
	 */
	const pointer = (
		type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel' | 'pointerleave',
		clientX: number,
		clientY: number,
		button = 2,
		extra: { buttons?: number; target?: unknown } = {},
	) => {
		const event = {
			type, clientX, clientY, button, pointerId: 1, pointerType: 'mouse', ...extra,
			preventDefault: vi.fn(), stopPropagation: vi.fn(),
		};
		dispatch(type, event);
		return event;
	};
	return { element, wheel, pointer };
}

/** real cameras and orbit controls on a VIEWPORT-sized canvas, driven frame by frame */
export function makeRig(
	options: { position?: Vector3; target?: Vector3; getResetScale?: () => number; getZoomPivot?: () => Vector3; sized?: boolean } = {},
) {
	const cameras = new ViewCameras();
	// sized: false is a canvas before its first resize
	if (options.sized !== false) {
		cameras.setViewport(VIEWPORT.width, VIEWPORT.height);
	}
	const target = options.target ?? new Vector3();
	cameras.perspective.position.copy(options.position ?? new Vector3(5, 5, 10));
	cameras.perspective.lookAt(target);
	cameras.perspective.updateMatrixWorld();

	const { element, wheel, pointer } = makeElement();
	const listeners = new Set<UpdateCallback>();
	const orbit = new OrbitControlsService({
		cameras,
		domElement: element,
		onUpdate: (callback) => {
			listeners.add(callback);
			return () => listeners.delete(callback);
		},
		getResetScale: options.getResetScale,
		getZoomPivot: options.getZoomPivot,
	});
	orbit.controls.target.copy(target);
	orbit.controls.update();
	orbit.initialize();

	const frames = (count: number, deltaMS = 16) => {
		for (let i = 0; i < count; i++) {
			listeners.forEach((callback) => callback(deltaMS));
		}
	};
	const viewDirection = () => orbit.camera.position.clone().sub(orbit.controls.target).normalize();
	return { cameras, orbit, element, wheel, pointer, frames, viewDirection };
}
