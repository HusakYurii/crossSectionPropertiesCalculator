import type { Group } from 'three';
import type { UID } from '@packages-diagram-loads/store/fbdStore.types';
import type { ElementView } from '@packages-diagram-loads/features/free-body-diagram-viewer/components';

/** what a collection of views is built from */
export type ElementViewCollectionProps<V extends ElementView> = {
	/** the views' objects are added to and removed from this group */
	group: Group;
	/** the ids the store holds now, of this kind */
	getIds: () => UID[];
	/** builds the view of one id */
	create: (id: UID) => V;
};
