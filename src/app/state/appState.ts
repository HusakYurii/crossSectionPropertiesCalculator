import { reactive } from 'vue';
import type { CSCalculator, ProjectFile } from '@packages-cs-calculator/index';
import { createUid } from '@/shared/utils/createUid';
import type { AppStateData, AppStateDependencies, AppState, UID } from './appState.types';

export const DIAGRAM_TAB: UID = 'diagram';

/** The app project in memory: the session (open tabs, active tab), the diagram project and the cross-section projects */
export function createAppState(dependencies: AppStateDependencies) {
	// cast: the instances are already reactive or markRaw inside, their types must not be unwrapped a second time
	const state = reactive({
		session: {
			openCsTabs: new Set<UID>(),
			activeTabID: DIAGRAM_TAB,
		},
		diagramAndLoadsProject: {},
		csCalculatorProjects: {},
	}) as AppState;
	const unregisterHistory = new Map<UID, () => void>();

	dependencies.history.setActiveTab(state.session.activeTabID);

	function setActiveTab(id: UID) {
		state.session.activeTabID = id;
		dependencies.history.setActiveTab(id);
	}

	function openCsTab(id: UID) {
		if (!state.csCalculatorProjects[id]) return;
		state.session.openCsTabs.add(id);
		setActiveTab(id);
	}

	/** only hides the tab: the project and its history stay */
	function closeCsTab(id: UID) {
		const tabs = [...state.session.openCsTabs];
		const index = tabs.indexOf(id);
		if (index === -1) return;
		state.session.openCsTabs.delete(id);
		if (state.session.activeTabID !== id) return;
		const neighbour = tabs[index + 1] ?? tabs[index - 1];
		setActiveTab(neighbour ?? DIAGRAM_TAB);
	}

	function createCsProject(name: string, project?: ProjectFile, id: UID = createUid()): CSCalculator {
		state.csCalculatorProjects[id] = dependencies.createCalculator({ id, name, project });
		// read back through the reactive record: its `name` is reactive
		const calculator = state.csCalculatorProjects[id];
		unregisterHistory.set(id, dependencies.history.register(id, calculator.history));
		openCsTab(id);
		return calculator;
	}

	function getActiveCalculator(): CSCalculator | null {
		return state.csCalculatorProjects[state.session.activeTabID] ?? null;
	}

	/** drops every cross-section project and loads the given ones, with no tab open; no data is a new project.
	 * Throws without touching the current project when any given project fails to build */
	function replaceProject(data?: AppStateData) {
		// build first: a bad section must not leave a half-loaded project
		const created = Object.entries(data?.csCalculatorProjects ?? {}).map(
			([id, { name, project }]) => [id, dependencies.createCalculator({ id, name, project })] as const,
		);
		for (const id of Object.keys(state.csCalculatorProjects)) {
			unregisterHistory.get(id)?.();
			unregisterHistory.delete(id);
			delete state.csCalculatorProjects[id];
		}
		state.session.openCsTabs.clear();
		state.diagramAndLoadsProject = {};
		setActiveTab(DIAGRAM_TAB);
		for (const [id, calculator] of created) {
			state.csCalculatorProjects[id] = calculator;
			unregisterHistory.set(id, dependencies.history.register(id, state.csCalculatorProjects[id].history));
		}
	}

	function hasWorkToLose(): boolean {
		return Object.keys(state.csCalculatorProjects).length > 0;
	}

	return { state, createCsProject, openCsTab, closeCsTab, setActiveTab, getActiveCalculator, replaceProject, hasWorkToLose };
}
