<script setup lang="ts">
import EditMenu from './EditMenu.vue';
import FileMenu from './FileMenu.vue';

// the app-level top bar; the app puts its Help menu in the `help` slot
defineProps<{ inert: boolean }>()
</script>

<template>
	<header class="top-panel" :inert="inert">
		<FileMenu />
		<EditMenu />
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
