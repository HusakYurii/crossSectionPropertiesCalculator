import type { FbdStore, UID } from '@packages-diagram-loads/store/fbdStore.types';
import type { StructureResources } from './StructureResources';

/** how an element looks: the editor sets it from the hover, the selection and the pending bar start */
export type VisualState = 'normal' | 'hover' | 'selected' | 'pending';

/** what every element view is built from */
export type ElementViewProps = {
	id: UID;
	/** the FBD store; the view reads its own record from it on every update (through toRaw, never tracked) */
	store: FbdStore;
	/** the shared geometries and materials; the view never disposes them */
	resources: StructureResources;
};
