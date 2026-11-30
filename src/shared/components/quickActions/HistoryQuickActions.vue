<script setup lang="ts">
import undoIconRaw from '@/shared/assets/icons/undo.svg?raw';
import redoIconRaw from '@/shared/assets/icons/redo.svg?raw';
import QuickActionButton from './QuickActionButton.vue';

defineProps<{
	canUndo: boolean;
	canRedo: boolean;
}>();

defineEmits<{
	undo: [];
	redo: [];
}>();
</script>

<template>
	<QuickActionButton label="Undo" :icon="undoIconRaw" :disabled="!canUndo" @click="$emit('undo')" />
	<QuickActionButton label="Redo" :icon="redoIconRaw" :disabled="!canRedo" @click="$emit('redo')" />
</template>
