import type { Calculator } from '@packages-cs-calculator/store/createCalculator.types';
import type { ExampleProjectId } from './exampleProjects/index.types';

export type CsSectionAction = 'new' | 'import' | 'export' | 'results';

/** the dialogs of the Section menu: which one is open, the calculator captured when it opened and the handlers */
export type CsSectionDialogsState = {
	calculator: Calculator | null;
	isNewConfirmOpen: boolean;
	isImportConfirmOpen: boolean;
	isSaveOpen: boolean;
	pendingExampleId: ExampleProjectId | null;
	onNewConfirm: () => void;
	onImportConfirm: () => void;
	onExampleConfirm: () => void;
	onSaveConfirm: (name: string) => void;
	/** closes whichever dialog is open */
	onReject: () => void;
};
