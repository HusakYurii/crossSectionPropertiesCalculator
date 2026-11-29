import type { Store } from "../store";
import type { PersistedSessionState } from "../csCalculatorSessionState.types";

export const PROJECT_SOURCE = 'CrossSectionPropertiesCalculator';

/** The store groups that are saved to the project file (everything but `meta`) */
export type ProjectState = Omit<Store, 'meta'>;

export type ProjectFile = {
    meta: { source: typeof PROJECT_SOURCE; version: number };
    appSessionState: PersistedSessionState;
    state: ProjectState;
};
