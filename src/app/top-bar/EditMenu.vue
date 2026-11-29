<script setup lang="ts">
import { computed } from 'vue';
import MenuWithDropDown from '@/shared/components/menu/MenuWithDropDown.vue';
import type { MenuItem } from '@/shared/components/menu/menu.types';
import { copySelectedShape, duplicateSelectedShape, hasClipboard, pasteShape } from '@packages-cs-calculator/index';
import type { CSCalculator } from '@packages-cs-calculator/index';
import { nativeHotKeysService } from '@/shared/services/hotkeys/NativeHotKeysService';
import { appHistory } from '@/app/history/AppHistory';
import undoIconRaw from '@/shared/assets/icons/undo.svg?raw';
import redoIconRaw from '@/shared/assets/icons/redo.svg?raw';

// the calculator of the active cross-section tab; null on Diagram & Loads, where only Undo and Redo show
const props = defineProps<{ calculator: CSCalculator | null }>();

type EditActionNames = 'undo' | 'redo' | 'copy' | 'paste' | 'duplicate';

const hasSelection = computed(() => props.calculator?.session.currentSelectedShapeID != null);

const EDIT_ITEMS = computed<MenuItem<EditActionNames>[]>(() => {
	const items: MenuItem<EditActionNames>[] = [
		{ value: 'undo', label: 'Undo', shortcut: nativeHotKeysService.getLabel('undo'), icon: undoIconRaw, disabled: !appHistory.canUndo.value },
		{ value: 'redo', label: 'Redo', shortcut: nativeHotKeysService.getLabel('redo'), icon: redoIconRaw, disabled: !appHistory.canRedo.value },
	];
	if (props.calculator) {
		items.push(
			{ value: 'copy', label: 'Copy', shortcut: nativeHotKeysService.getLabel('copy'), disabled: !hasSelection.value },
			{ value: 'paste', label: 'Paste', shortcut: nativeHotKeysService.getLabel('paste'), disabled: !hasClipboard.value },
			{ value: 'duplicate', label: 'Duplicate', shortcut: nativeHotKeysService.getLabel('duplicate'), disabled: !hasSelection.value },
		);
	}
	return items;
});

// the calculator is read when the item is picked, so a tab switch never acts on the old instance
function onEditSelect(action: EditActionNames) {
	if (action === 'undo') appHistory.undo();
	else if (action === 'redo') appHistory.redo();
	else if (!props.calculator) return;
	else if (action === 'copy') copySelectedShape(props.calculator);
	else if (action === 'paste') pasteShape(props.calculator);
	else duplicateSelectedShape(props.calculator);
}
</script>

<template>
	<MenuWithDropDown title="Edit" :items="EDIT_ITEMS" @select="onEditSelect" />
</template>
