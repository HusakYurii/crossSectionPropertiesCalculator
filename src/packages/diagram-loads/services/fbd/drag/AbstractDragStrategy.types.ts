import type { Vector3 } from 'three';
import type { GridAxis } from '@packages-diagram-loads/canvas/primitives/Grid3D.types';
import type { ViewCamera } from '@packages-diagram-loads/canvas/viewportMath.types';
import type { FbdPoint, JointUID } from '@packages-diagram-loads/store/fbdStore.types';
import type { ElementRef } from '@packages-diagram-loads/store/createSessionState.types';
import type { DiagramCalculatorActions } from '@packages-diagram-loads/store/createCalculator.types';

/** what a drag moves */
export type DragTarget = {
	/** the joint or bar that was pressed */
	ref: ElementRef;
	/** every joint that moves: one for a joint, the two ends for a bar */
	jointIds: JointUID[];
	/** plain copies of the joints' positions when the drag began, never reactive objects */
	startPositions: Map<JointUID, FbdPoint>;
	/** the grabbed point in world space */
	anchor: Vector3;
};

/** how a pressed joint or bar is moved; one per view mode */
export interface DragStrategy {
	/** called once, when the press passed the click tolerance; (pressX, pressY) is where it began, (nowX, nowY) where it is now */
	begin(target: DragTarget, pressX: number, pressY: number, nowX: number, nowY: number): void;
	/** the pointer is at (clientX, clientY): writes start + delta to the store */
	move(clientX: number, clientY: number): void;
	/** puts every moved joint back to its start position and ends the drag */
	cancel(): void;
	/** finishes the drag, keeping the positions */
	end(): void;
}

/** what the drags are built from */
export type AbstractDragStrategyProps = {
	/** the 3D canvas: the pointer ray is measured against its box */
	canvas: HTMLElement;
	getCamera: () => ViewCamera;
	actions: DiagramCalculatorActions;
	/** the snap step in m, or null while the magnet is off */
	getSnapStep: () => number | null;
	/** the axis the work plane is perpendicular to */
	getPlaneAxis: () => GridAxis;
};
