import type { Vector3 } from 'three';
import type { FbdStore } from '@packages-diagram-loads/store/fbdStore.types';
import type { DiagramCalculatorActions } from '@packages-diagram-loads/store/createCalculator.types';
import type { EditorTool, ElementRef, SessionState } from '@packages-diagram-loads/store/createSessionState.types';
import type { StructureOverlays } from '@packages-diagram-loads/features/free-body-diagram-viewer/components';

/** what a tool works with */
export type ToolContext = {
	store: FbdStore;
	session: SessionState;
	actions: DiagramCalculatorActions;
	/** one undo step for the edit just made */
	commit: () => void;
	/** the snapped point of the work plane under the client px, or null (see WorkPlanePicker.pick). The vector is reused */
	pickOnWorkPlane: (clientX: number, clientY: number) => Vector3 | null;
	overlays: StructureOverlays;
};

/** what a tool decides: only a click. Hover, select, drag and delete are the editor's, with or without a tool */
export interface ToolStrategy {
	readonly id: EditorTool | 'navigation';
	/** css cursor over empty canvas, e.g. 'crosshair' for the Joint tool; undefined = default */
	readonly cursor?: string;
	/** a click (no drag) on empty space */
	onEmptyClick(ctx: ToolContext, clientX: number, clientY: number): void;
	/** a click on a joint or a bar; the default implementation selects it */
	onElementClick(ctx: ToolContext, hit: ElementRef): void;
	/** pointer moves with no button down (hover), for previews like the rubber band */
	onPointerMove(ctx: ToolContext, clientX: number, clientY: number): void;
	/** one step of the Escape chain; true when it consumed the key */
	onEscape(ctx: ToolContext): boolean;
	/** the tool is switched on: set up its previews and pending state */
	activate(ctx: ToolContext): void;
	/** the tool is switched off: clear its previews and pending state */
	deactivate(ctx: ToolContext): void;
}
