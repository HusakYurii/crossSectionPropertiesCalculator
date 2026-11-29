<script setup lang="ts">
import { computed } from 'vue';
import MenuWithDropDown from '@/shared/components/menu/MenuWithDropDown.vue';
import type { MenuItem } from '@/shared/components/menu/menu.types';
import { nativeHotKeysService } from '@/shared/services/hotkeys/NativeHotKeysService';
import { appHistory } from '@/app/history/AppHistory';
import undoIconRaw from '@/shared/assets/icons/undo.svg?raw';
import redoIconRaw from '@/shared/assets/icons/redo.svg?raw';

type EditActionNames = 'undo' | 'redo';

const EDIT_ITEMS = computed<MenuItem<EditActionNames>[]>(() => [
	{ value: 'undo', label: 'Undo', shortcut: nativeHotKeysService.getLabel('undo'), icon: undoIconRaw, disabled: !appHistory.canUndo.value },
	{ value: 'redo', label: 'Redo', shortcut: nativeHotKeysService.getLabel('redo'), icon: redoIconRaw, disabled: !appHistory.canRedo.value },
]);

function onEditSelect(action: EditActionNames) {
	if (action === 'undo') appHistory.undo();
	else appHistory.redo();
}
</script>

<template>
	<MenuWithDropDown title="Edit" :items="EDIT_ITEMS" @select="onEditSelect" />
</template>
