<script setup lang="ts">
import { ref } from 'vue';
import { toast } from 'vue3-toastify';
import MenuWithNestedDropDown from '@/shared/components/menu/MenuWithNestedDropDown.vue';
import ConfirmModal from '@/shared/components/modals/ConfirmModal.vue';
import ConfirmSaveFileModal from '@/shared/components/modals/ConfirmSaveFileModal.vue';
import type { NestedMenuLevel } from '@/shared/components/menu/menu.types';
import { fileUploader } from '@/shared/io/FileUploader';
import { CS_IMPORT_ERRORS } from '@packages-cs-calculator/index';
import { state } from '@/app/state/state';
import { DEFAULT_APP_STATE_FILE_NAME, exportAppState } from '@/app/persistence/exportAppState';
import { importAppState } from '@/app/persistence/importAppState';

// the File menu works on the whole app project

type FileAction = 'new' | 'import' | 'export';

const isNewConfirmOpen = ref(false);
const isImportConfirmOpen = ref(false);
const isExportOpen = ref(false);


function createNewProject() {
	state.replaceProject();
	toast.info('New project created');
}

function importProject() {
	fileUploader.uploadJSON(async (file) => {
		const result = await importAppState(file);
		if (!result.ok) {
			toast.error(CS_IMPORT_ERRORS[result.error]);
			return;
		}
		try {
			state.replaceProject(result.data);
		} catch {
			toast.error(CS_IMPORT_ERRORS.invalid);
			return;
		}
		toast.info('Successfully imported');
	});
}

function onNewConfirm() {
	isNewConfirmOpen.value = false;
	createNewProject();
}

// runs inside the Confirm click handler: keep it synchronous so the file picker keeps user activation
function onImportConfirm() {
	isImportConfirmOpen.value = false;
	importProject();
}

function onExportConfirm(name: string) {
	isExportOpen.value = false;
	exportAppState(state.state, name);
}

const ACTIONS_STRATEGIES: Record<FileAction, () => void> = {
	new: () => {
		if (state.hasWorkToLose()) {
			isNewConfirmOpen.value = true;
			return;
		}
		createNewProject();
	},
	import: () => {
		if (state.hasWorkToLose()) {
			isImportConfirmOpen.value = true;
			return;
		}
		importProject();
	},
	export: () => {
		isExportOpen.value = true;
	},
};

const FILE_MENU: NestedMenuLevel<FileAction> = {
	items: [
		{ value: 'new', label: 'New Project' },
		{ value: 'import', label: 'Import Project' },
		{ value: 'export', label: 'Export Project' },
	],
	onSelect: (action) => ACTIONS_STRATEGIES[action](),
};
</script>

<template>
	<MenuWithNestedDropDown title="File" :level="FILE_MENU" />
	<ConfirmModal v-if="isNewConfirmOpen" title="New Project"
		message="Start a new project? All sections, unsaved changes and the undo history will be lost."
		confirm-label="Create" :on-confirm="onNewConfirm" :on-reject="() => (isNewConfirmOpen = false)" />
	<ConfirmModal v-if="isImportConfirmOpen" title="Import Project"
		message="Importing a project will replace the current one. All sections, unsaved changes and the undo history will be lost."
		confirm-label="Import" :on-confirm="onImportConfirm" :on-reject="() => (isImportConfirmOpen = false)" />
	<ConfirmSaveFileModal v-if="isExportOpen" title="Export Project" extension="json"
		:initial-name="DEFAULT_APP_STATE_FILE_NAME" :on-confirm="onExportConfirm"
		:on-reject="() => (isExportOpen = false)" />
</template>
