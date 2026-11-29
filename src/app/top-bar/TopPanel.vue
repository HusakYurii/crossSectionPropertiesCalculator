<script setup lang="ts">
import { computed } from 'vue';
import { CsShapesMenu } from '@packages-cs-calculator/index';
import EditMenu from './EditMenu.vue';
import FileMenu from './FileMenu.vue';
import HelpMenu from './HelpMenu.vue';
import { state } from '@/app/state/state';

defineProps<{ inert: boolean }>()

// the calculator of the active tab, null on Diagram & Loads
const calculator = computed(() => state.getActiveCalculator());
</script>

<template>
	<header class="top-panel" :inert="inert">
		<FileMenu />
		<!-- keyed by the instance: a tab switch gets fresh menus, with no state or handlers of the previous calculator -->
		<template v-if="calculator">
			<EditMenu :key="`edit-${calculator.id}`" :calculator="calculator" />
			<CsShapesMenu :key="`shapes-${calculator.id}`" :calculator="calculator" />
		</template>
		<EditMenu v-else :calculator="null" />
		<HelpMenu />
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
