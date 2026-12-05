import type { Scene } from 'three';
import type { OnUpdate } from '@packages-diagram-loads/canvas/core/ThreeScene.types';
import type { CanvasTransformService } from '@packages-diagram-loads/canvas/services/CanvasTransformService';
import type { ViewCamera } from '@packages-diagram-loads/canvas/viewportMath.types';
import type { FbdStore } from '@packages-diagram-loads/store/fbdStore.types';
import type { SessionState } from '@packages-diagram-loads/store/createSessionState.types';
import type { StructureResources } from '@packages-diagram-loads/features/free-body-diagram-viewer/components';

/** what the renderer is built from */
export type FBDStructureRendererProps = {
	/** the renderer's group is added here */
	scene: Scene;
	store: FbdStore;
	/** selection, hover, pendingBarStart and the view side */
	session: SessionState;
	/** ThreeScene.onUpdate */
	onUpdate: OnUpdate;
	getCamera: () => ViewCamera;
	/** the scale on screen: getCssPxPerUnitAt and the viewport height */
	transform: CanvasTransformService;
	/** the element the X, Y, Z labels of the joints float over (the canvas wrapper); no labels without it */
	labelContainer?: HTMLElement;
	/** the shared geometries and materials; the renderer disposes them. Defaults to new ones */
	resources?: StructureResources;
};
