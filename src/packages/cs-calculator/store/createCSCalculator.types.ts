import type { EventBus } from '../services/EventBus';
import type { AppEvents } from '../services/EventBus.types';
import type { History } from './history';
import type { CSCalculatorSessionState } from './csCalculatorSessionState.types';
import type { SessionActions } from './csCalculatorSessionState';
import type { Store, StoreActions } from './store';
import type { SectionModalActions } from './ui/sectionModal';
import type { SectionModalState } from './ui/sectionModal.types';

/** every action of one calculator instance, bound to its store, session and dialog state */
export type CSActions = StoreActions & SessionActions & SectionModalActions;

/** One cross-section calculator: the store, the session, the dialog state and the history are its own, nothing is shared with other instances */
export type CSCalculator = {
	readonly id: string;
	name: string;
	/** the reactive store groups (geometry, properties, polygons, meshes) */
	readonly store: Store;
	/** selection, hover, view toggles, snapping, label offsets and the canvas view transform */
	readonly session: CSCalculatorSessionState;
	readonly ui: { sectionModal: SectionModalState };
	readonly history: History;
	readonly events: EventBus<AppEvents>;
	readonly actions: CSActions;
};

/** what the history, the shape records and the clipboard read of an instance */
export type CSCalculatorState = Pick<CSCalculator, 'store' | 'session' | 'actions'>;
