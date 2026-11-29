<script setup lang="ts">
import ConfirmModal from '@/shared/components/modals/ConfirmModal.vue';
import SaveProjectModal from './SaveProjectModal.vue';
import type { CsSectionDialogsState } from './useCsSectionMenu.types';

defineProps<{ dialogs: CsSectionDialogsState }>();
</script>

<template>
	<ConfirmModal v-if="dialogs.isNewConfirmOpen" title="New Section"
		message="Start a new section? Unsaved changes and the undo history will be lost." confirm-label="Create"
		:on-confirm="dialogs.onNewConfirm" :on-reject="dialogs.onReject" />
	<ConfirmModal v-if="dialogs.isImportConfirmOpen" title="Import Section"
		message="Importing a section will replace the current one. Unsaved changes and the undo history will be lost."
		confirm-label="Import" :on-confirm="dialogs.onImportConfirm" :on-reject="dialogs.onReject" />
	<ConfirmModal v-if="dialogs.pendingExampleId" title="Open Example Section"
		message="Opening an example will replace the current section. Unsaved changes and the undo history will be lost."
		confirm-label="Open" :on-confirm="dialogs.onExampleConfirm" :on-reject="dialogs.onReject" />
	<SaveProjectModal v-if="dialogs.isSaveOpen" :on-confirm="dialogs.onSaveConfirm" :on-reject="dialogs.onReject" />
</template>
