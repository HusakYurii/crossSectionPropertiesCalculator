import type { WorkPlanePicker } from '@packages-diagram-loads/canvas/services/WorkPlanePicker';
import type { Vector3 } from 'three';
import type { GridAxis } from '@packages-diagram-loads/canvas/primitives/Grid3D.types';
import type { ViewCamera } from '@packages-diagram-loads/canvas/viewportMath.types';
import type { FbdStore } from '@packages-diagram-loads/store/fbdStore.types';
import type { SessionState } from '@packages-diagram-loads/store/createSessionState.types';
import type { DiagramCalculatorActions } from '@packages-diagram-loads/store/createCalculator.types';
import type { History } from '@packages-diagram-loads/store/history';
import type { FBDStructureRenderer } from './FBDStructureRenderer';

/** what the editor is built from */
export type FBDEditorServiceProps = {
	/** the element the listeners go on, in the capture phase: the canvas wrapper, a parent of the canvas */
	eventTarget: HTMLElement;
	/** the 3D canvas: events whose target is not it (the view cube, the axis indicator, overlays) are ignored */
	canvas: HTMLElement;
	store: FbdStore;
	session: SessionState;
	actions: DiagramCalculatorActions;
	history: History;
	/** pick (side views) and pickOnViewPlane (the free view) */
	picker: WorkPlanePicker;
	/** getSupportHitCenter and the overlays */
	renderer: FBDStructureRenderer;
	getCamera: () => ViewCamera;
	/** the axis the work plane is perpendicular to (grid.normalAxis) */
	getPlaneAxis: () => GridAxis;
	/** true in the free view (session.view.side === 'mixed') */
	isFreeView: () => boolean;
	/** the point the free view orbits around: a click of the free view places on the view plane through it */
	getOrbitTarget: () => Vector3;
	/** the snap step in m, or null while the magnet is off */
	getSnapStep: () => number | null;
};
