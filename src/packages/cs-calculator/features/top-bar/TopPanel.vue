<script setup lang="ts">
import type { CSCalculator } from '@packages-cs-calculator/store/createCSCalculator.types';
import CreateShapesMenu from './CreateShapesMenu.vue';
import EditMenu from './EditMenu.vue';
import FileMenu from './FileMenu.vue';

// the top bar of a cross-section tab; the app puts its Help menu in the `help` slot
defineProps<{ calculator: CSCalculator; inert: boolean }>()
</script>

<template>
	<header class="top-panel" :inert="inert">
		<FileMenu :calculator="calculator" />
		<EditMenu :calculator="calculator" />
		<CreateShapesMenu :calculator="calculator" />
		<slot name="help" />
	</header>
</template>

<style scoped>
.top-panel {
	flex-shrink: 0;
	display: flex;
	align-items: center;
	gap: 0;
	padding: 0;
	overflow: visible;
	background: var(--color-surface-top);
	border-bottom: 2px solid #e8e8e8;
}
</style>
