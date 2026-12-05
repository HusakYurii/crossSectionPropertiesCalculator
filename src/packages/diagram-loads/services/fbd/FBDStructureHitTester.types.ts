import type { ViewCamera } from '@packages-diagram-loads/canvas/viewportMath.types';
import type { FbdStore } from '@packages-diagram-loads/store/fbdStore.types';
import type { FBDStructureRenderer } from './FBDStructureRenderer';

/** what the hit tester is built from */
export type FBDStructureHitTesterProps = {
	store: FbdStore;
	/** getSupportHitCenter: the middle of a support glyph */
	renderer: FBDStructureRenderer;
	getCamera: () => ViewCamera;
	/** the 3D canvas: the client px are measured against its box */
	canvas: HTMLElement;
};
