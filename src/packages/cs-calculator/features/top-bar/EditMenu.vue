<script setup lang="ts">
import { computed } from 'vue';
import MenuWithDropDown from '@/shared/components/menu/MenuWithDropDown.vue';
import type { MenuItem } from '@/shared/components/menu/menu.types';
import { nativeHotKeysService } from '@/shared/services/hotkeys/NativeHotKeysService';
import type { CSCalculator } from '@packages-cs-calculator/store/createCSCalculator.types';
import { copySelectedShape, duplicateSelectedShape, hasClipboard, pasteShape } from '@packages-cs-calculator/store/shapeClipboard';
import undoIconRaw from '@/shared/assets/icons/undo.svg?raw';
import redoIconRaw from '@/shared/assets/icons/redo.svg?raw';

// the menu is in the top bar, outside CsWorkspace, so the instance it works on comes as a prop
const props = defineProps<{ calculator: CSCalculator }>();

type EditActionNames = 'undo' | 'redo' | 'copy' | 'paste' | 'duplicate';

const hasSelection = computed(() => props.calculator.session.currentSelectedShapeID != null);

const EDIT_ITEMS = computed<MenuItem<EditActionNames>[]>(() => [
	{ value: 'undo', label: 'Undo', shortcut: nativeHotKeysService.getLabel('undo'), icon: undoIconRaw, disabled: !props.calculator.history.canUndo.value },
	{ value: 'redo', label: 'Redo', shortcut: nativeHotKeysService.getLabel('redo'), icon: redoIconRaw, disabled: !props.calculator.history.canRedo.value },
	{ value: 'copy', label: 'Copy', shortcut: nativeHotKeysService.getLabel('copy'), disabled: !hasSelection.value },
	{ value: 'paste', label: 'Paste', shortcut: nativeHotKeysService.getLabel('paste'), disabled: !hasClipboard.value },
	{ value: 'duplicate', label: 'Duplicate', shortcut: nativeHotKeysService.getLabel('duplicate'), disabled: !hasSelection.value },
]);

function onEditSelect(action: EditActionNames) {
	const h = props.calculator.history;
	if (action === 'undo') {
		if (!h.isBlocked()) h.undo();
	} else if (action === 'redo') {
		if (!h.isBlocked()) h.redo();
	} else if (action === 'copy') copySelectedShape(props.calculator);
	else if (action === 'paste') pasteShape(props.calculator);
	else duplicateSelectedShape(props.calculator);
}
</script>

<template>
	<MenuWithDropDown title="Edit" :items="EDIT_ITEMS" @select="onEditSelect" />
</template>
