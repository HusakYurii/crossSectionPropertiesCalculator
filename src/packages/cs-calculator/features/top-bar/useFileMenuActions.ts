import { nextTick, shallowReactive } from 'vue';
import { toast } from 'vue3-toastify';
import { fileUploader } from '@/shared/io/FileUploader';
import type { NestedMenuLevel } from '@/shared/components/menu/menu.types';
import { importExampleProject, importStoreData, loadProjectData } from '@packages-cs-calculator/store/persistence/storeDataImporter';
import type { ImportResult } from '@packages-cs-calculator/store/persistence/storeDataImporter.types';
import { EMPTY_PROJECT, exportStoreData } from '@packages-cs-calculator/store/persistence/storeDataExporter';
import { remapShapesStoreDataForSolver } from '@packages-cs-calculator/store/shapesStoreDataForSolver';
import type { Calculator } from '@packages-cs-calculator/store/createCalculator.types';
import { compositeCrossSectionPropertiesSolver } from '@packages-cs-calculator/solvers';
import { createReportSnapshot, saveReportSnapshot } from '@packages-cs-calculator/features/results-page';
import { EXAMPLE_PROJECTS } from './exampleProjects';
import type { ExampleProjectId } from './exampleProjects/index.types';
import { IMPORT_ERRORS } from './importMessages';
import type { CsSectionAction, CsSectionDialogsState } from './useFileMenuActions.types';

// 'examples' only keys the parent item of the submenu, it is never dispatched
type SectionMenuValue = CsSectionAction | 'examples';

// undo/redo can bring deleted shapes back, so the history counts too
function hasWorkToLose({ store, history }: Calculator) {
	return Object.keys(store.geometry).length > 0 || history.canUndo.value || history.canRedo.value;
}

// after the next tick the View watchers have built the beams of the loaded project
function emitProjectLoaded(calc: Calculator) {
	nextTick(() => calc.events.emit('projectLoaded'));
}

/** shows the toast of an import result; true when the project was loaded */
function notifyImport(result: ImportResult): boolean {
	if (result === 'ok') {
		toast.info('Successfully imported');
		return true;
	}
	toast.error(IMPORT_ERRORS[result]);
	return false;
}

function showResults(calc: Calculator) {
	const solved = compositeCrossSectionPropertiesSolver.solve(remapShapesStoreDataForSolver(calc.store));
	if (!solved.ok) {
		toast.error(solved.error.message);
		return;
	}
	const id = saveReportSnapshot(createReportSnapshot(calc));
	if (!id) {
		toast.error('Could not prepare the report: the project is too big to pass to a new tab.');
		return;
	}
	const url = new URL(window.location.href);
	url.search = '';
	url.hash = '';
	url.searchParams.set('report', id);
	// no `noopener`: with it window.open always returns null and a blocked pop-up could not be detected
	const tab = window.open(url, '_blank');
	if (!tab) {
		toast.error('The browser blocked the report tab. Allow pop-ups for this site and try again.');
	}
}

/** The Section submenu (acts on the active cross-section project) and the state of its dialogs */
export function useFileMenuActions(getCalculator: () => Calculator | null) {
	const dialogs: CsSectionDialogsState = shallowReactive({
		calculator: null,
		isNewConfirmOpen: false,
		isImportConfirmOpen: false,
		isSaveOpen: false,
		pendingExampleId: null,
		onNewConfirm: () => {
			const calc = dialogs.calculator;
			closeDialogs();
			if (calc) createNewSection(calc);
		},
		// runs inside the Confirm click handler: keep it synchronous so the file picker keeps user activation
		onImportConfirm: () => {
			const calc = dialogs.calculator;
			closeDialogs();
			if (calc) importSection(calc);
		},
		onExampleConfirm: () => {
			const calc = dialogs.calculator;
			const id = dialogs.pendingExampleId;
			closeDialogs();
			if (calc && id) openExample(calc, id);
		},
		onSaveConfirm: (name) => {
			const calc = dialogs.calculator;
			closeDialogs();
			if (calc) exportStoreData(calc, name);
		},
		onReject: () => closeDialogs(),
	});

	function closeDialogs() {
		dialogs.isNewConfirmOpen = false;
		dialogs.isImportConfirmOpen = false;
		dialogs.isSaveOpen = false;
		dialogs.pendingExampleId = null;
		dialogs.calculator = null;
	}

	function createNewSection(calc: Calculator) {
		loadProjectData(calc, EMPTY_PROJECT);
		toast.info('New section created');
	}

	function importSection(calc: Calculator) {
		fileUploader.uploadJSON(async (file) => {
			if (notifyImport(await importStoreData(calc, file))) emitProjectLoaded(calc);
		});
	}

	async function openExample(calc: Calculator, id: ExampleProjectId) {
		if (notifyImport(await importExampleProject(calc, EXAMPLE_PROJECTS[id].load))) emitProjectLoaded(calc);
	}

	const ACTIONS_STRATEGIES: Record<CsSectionAction, (calc: Calculator) => void> = {
		new: (calc) => {
			if (hasWorkToLose(calc)) {
				dialogs.calculator = calc;
				dialogs.isNewConfirmOpen = true;
				return;
			}
			createNewSection(calc);
		},
		import: (calc) => {
			if (hasWorkToLose(calc)) {
				dialogs.calculator = calc;
				dialogs.isImportConfirmOpen = true;
				return;
			}
			importSection(calc);
		},
		export: (calc) => {
			dialogs.calculator = calc;
			dialogs.isSaveOpen = true;
		},
		results: showResults,
	};

	function onExampleSelect(id: ExampleProjectId) {
		const calc = getCalculator();
		if (!calc) return;
		if (hasWorkToLose(calc)) {
			dialogs.calculator = calc;
			dialogs.pendingExampleId = id;
			return;
		}
		openExample(calc, id);
	}

	const EXAMPLE_PROJECTS_LEVEL: NestedMenuLevel<ExampleProjectId> = {
		items: (Object.keys(EXAMPLE_PROJECTS) as ExampleProjectId[]).map(id => ({ value: id, label: EXAMPLE_PROJECTS[id].label })),
		onSelect: onExampleSelect,
	};

	const level: NestedMenuLevel<SectionMenuValue> = {
		items: [
			{ value: 'new', label: 'New Section' },
			{ value: 'import', label: 'Import Section' },
			{ value: 'export', label: 'Export Section' },
			{ value: 'results', label: 'Show Results' },
			{ value: 'examples', label: 'Example Section', children: EXAMPLE_PROJECTS_LEVEL },
		],
		onSelect: (action) => {
			// the 'examples' parent has children, so the menu never selects it
			if (action === 'examples') return;
			const calc = getCalculator();
			if (calc) ACTIONS_STRATEGIES[action](calc);
		},
	};

	return { level, dialogs };
}
