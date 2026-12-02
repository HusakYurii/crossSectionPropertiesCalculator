import type { EventBus } from '../services/EventBus';
import type { AppEvents } from '../services/EventBus.types';
import type { History } from './history';
import type { SessionState } from './sessionState.types';
import type { SessionActions } from './sessionState';
import type { Store, StoreActions } from './store';
import type { SectionModalActions } from './ui/sectionModal';
import type { SectionModalState } from './ui/sectionModal.types';

/** every action of one calculator instance, bound to its store, session and dialog state */
type CalculatorActions = StoreActions & SessionActions & SectionModalActions;

/** One cross-section calculator: the store, the session, the dialog state and the history are its own, nothing is shared with other instances */
export type Calculator = {
	readonly id: string;
	name: string;
	/** the reactive store groups (geometry, properties, polygons, meshes) */
	readonly store: Store;
	/** selection, hover, view toggles, snapping, label offsets and the canvas view transform */
	readonly session: SessionState;
	readonly ui: { sectionModal: SectionModalState };
	readonly history: History;
	readonly events: EventBus<AppEvents>;
	readonly actions: CalculatorActions;
};

/** what the history, the shape records and the clipboard read of an instance */
export type CalculatorState = Pick<Calculator, 'store' | 'session' | 'actions'>;
