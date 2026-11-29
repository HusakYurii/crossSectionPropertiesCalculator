<script setup lang="ts">
import ConfirmModal from '@/shared/components/modals/ConfirmModal.vue';
import ConfirmSaveFileModal from '@/shared/components/modals/ConfirmSaveFileModal.vue';
import MenuWithNestedDropDown from '@/shared/components/menu/MenuWithNestedDropDown.vue';
import type { CSCalculator } from '@packages-cs-calculator/store/createCSCalculator.types';
import { DEFAULT_PROJECT_FILE_NAME } from '@packages-cs-calculator/store/persistence/storeDataExporter';

import { useFileMenuActions } from './useFileMenuActions';

// the menu is in the top bar, outside CsWorkspace, so the instance it works on comes as a prop
const props = defineProps<{ calculator: CSCalculator }>();

const section = useFileMenuActions(() => props.calculator);
</script>

<template>
	<MenuWithNestedDropDown title="File" :level="section.level" />
	<ConfirmModal v-if="section.dialogs.isNewConfirmOpen" title="New Section"
		message="Start a new section? Unsaved changes and the undo history will be lost." confirm-label="Create"
		:on-confirm="section.dialogs.onNewConfirm" :on-reject="section.dialogs.onReject" />
	<ConfirmModal v-if="section.dialogs.isImportConfirmOpen" title="Import Section"
		message="Importing a section will replace the current one. Unsaved changes and the undo history will be lost."
		confirm-label="Import" :on-confirm="section.dialogs.onImportConfirm" :on-reject="section.dialogs.onReject" />
	<ConfirmModal v-if="section.dialogs.pendingExampleId" title="Open Example Section"
		message="Opening an example will replace the current section. Unsaved changes and the undo history will be lost."
		confirm-label="Open" :on-confirm="section.dialogs.onExampleConfirm" :on-reject="section.dialogs.onReject" />
	<ConfirmSaveFileModal v-if="section.dialogs.isSaveOpen" title="Export Section" extension="json"
		:initial-name="DEFAULT_PROJECT_FILE_NAME" :on-confirm="section.dialogs.onSaveConfirm"
		:on-reject="section.dialogs.onReject" />
</template>
