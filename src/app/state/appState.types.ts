import type { CSCalculator, ProjectFile } from '@packages-cs-calculator/index';
import type { AppHistory } from '@/app/history/AppHistory';

export type UID = string;

/** the whole app in memory: one session, one diagram project and many cross-section projects */
export type AppState = {
	/** runtime only, never exported */
	session: AppSession;
	/** placeholder, the diagram project is added later */
	diagramAndLoadsProject: {};
	/** every cross-section project by id, open in a tab or not */
	csCalculatorProjects: Record<UID, CSCalculator>;
};

/** the runtime state of the app: the tabs */
export type AppSession = {
	/** ids of the projects that have a tab, in tab order */
	openCsTabs: Set<UID>;
	/** a key of csCalculatorProjects or 'diagram' */
	activeTabID: UID;
};

/** what is saved of the app: no session, no open tabs, no active tab */
export type AppStateData = {
	diagramAndLoadsProject: {};
	csCalculatorProjects: Record<UID, { name: string; project: ProjectFile }>;
};

export type AppStateDependencies = {
	/** the package's createCSCalculator; injected so the state needs no package code to run */
	createCalculator: (options: { id: string; name: string; project?: ProjectFile }) => CSCalculator;
	history: Pick<AppHistory, 'register' | 'setActiveTab'>;
};
