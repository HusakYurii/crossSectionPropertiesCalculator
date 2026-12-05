import { Scene, Vector3 } from 'three';
import type { Vector2, WebGLRenderer } from 'three';
import { CanvasTransformService } from '@packages-diagram-loads/canvas/services/CanvasTransformService';
import { WorkPlanePicker } from '@packages-diagram-loads/canvas/services/WorkPlanePicker';
import type { GridAxis } from '@packages-diagram-loads/canvas/primitives/Grid3D.types';
import type { UpdateCallback } from '@packages-diagram-loads/canvas/core/ThreeScene.types';
import { FBDEditorService, FBDStructureHitTester, FBDStructureRenderer } from '@packages-diagram-loads/services/fbd';
import { createCalculator } from '@packages-diagram-loads/store/createCalculator';
import { VIEWPORT, makeElement, makeRig } from '../canvas/viewTestRig';

/** the real cameras, the transform, the renderer and the picker of a view, on VIEWPORT-sized fake elements */
export function makeStructureRig(options: { position?: Vector3; planeAxis?: GridAxis } = {}) {
	const rig = makeRig({ position: options.position });
	const calc = createCalculator({ id: 't' });
	const state = { free: true, planeAxis: options.planeAxis ?? ('y' as GridAxis), snap: null as number | null };
	const listeners: UpdateCallback[] = [];
	const onUpdate = (callback: UpdateCallback) => {
		listeners.push(callback);
		return () => {
			listeners.splice(listeners.indexOf(callback), 1);
		};
	};
	const getCamera = () => rig.orbit.camera;
	const fakeRenderer = {
		getSize: (out: Vector2) => out.set(VIEWPORT.width, VIEWPORT.height),
		getPixelRatio: () => 1,
	} as unknown as WebGLRenderer;
	const transform = new CanvasTransformService({ getCamera, renderer: fakeRenderer, getTarget: () => new Vector3(), onUpdate });
	transform.initialize();
	const renderer = new FBDStructureRenderer({ scene: new Scene(), store: calc.store, session: calc.session, onUpdate, getCamera, transform });
	renderer.initialize();
	const picker = new WorkPlanePicker({ getCamera, domElement: rig.element, getPlaneAxis: () => state.planeAxis });
	const frame = () => listeners.slice().forEach((callback) => callback(16));
	frame();
	const hitTester = new FBDStructureHitTester({ store: calc.store, renderer, getCamera, canvas: rig.element });
	const wrapper = makeElement();
	const editor = new FBDEditorService({
		eventTarget: wrapper.element,
		canvas: rig.element,
		store: calc.store,
		session: calc.session,
		actions: calc.actions,
		history: calc.history,
		picker,
		renderer,
		getCamera,
		getPlaneAxis: () => state.planeAxis,
		isFreeView: () => state.free,
		getOrbitTarget: () => rig.orbit.controls.target,
		getSnapStep: () => state.snap,
	});
	return { ...rig, calc, state, frame, transform, renderer, picker, hitTester, editor, wrapper, getCamera };
}
