<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useAppInfoPanelAPI } from '@/shared/composables/useAppInfoPanelAPI';
import { state } from '@/app/state/state';
import { DIAGRAM_TAB } from '@/app/state/appState';

const appInfoPanelAPI = useAppInfoPanelAPI();
const appState = state.state;

const csTabs = computed(() => [...appState.session.openCsTabs].map(id => ({ id, name: appState.csCalculatorProjects[id]?.name ?? id })));

// the strip is inert while the help panel or any modal is open; modals are teleported into .modals-container
const hasModal = ref(false);
let observer: MutationObserver | null = null;
onMounted(() => {
	const container = document.querySelector('.modals-container');
	if (!container) return;
	const update = () => { hasModal.value = container.childElementCount > 0; };
	update();
	observer = new MutationObserver(update);
	observer.observe(container, { childList: true });
});
onUnmounted(() => observer?.disconnect());

const isInert = computed(() => (appInfoPanelAPI.infoPanelState.topic !== null) || hasModal.value);
</script>

<template>
	<nav class="app-tabs" aria-label="Workspaces" :inert="isInert">
		<div class="app-tab" :class="{ 'app-tab--active': appState.session.activeTabID === DIAGRAM_TAB }">
			<button type="button" class="app-tab__label" @click="state.setActiveTab(DIAGRAM_TAB)">Free Body
				Diagram</button>
		</div>
		<div v-for="tab in csTabs" :key="tab.id" class="app-tab"
			:class="{ 'app-tab--active': appState.session.activeTabID === tab.id }">
			<button type="button" class="app-tab__label" @click="state.openCsTab(tab.id)">{{ tab.name }}</button>
			<button type="button" class="app-tab__close" :aria-label="`Close ${tab.name}`"
				@click="state.closeCsTab(tab.id)">✕</button>
		</div>
	</nav>
</template>

<style scoped>
/* below .modals-container (100) and .info-page-container (200) */
.app-tabs {
	position: absolute;
	right: 0;
	bottom: 0;
	z-index: 50;
	display: flex;
	align-items: stretch;
	max-width: 60%;
	overflow-x: auto;
	overflow-y: hidden;
	border-top: 1px solid var(--color-border-subtle);
	border-left: 1px solid var(--color-border-subtle);
	border-top-left-radius: 8px;
	background: var(--color-surface-chrome);
	color: var(--color-text);
	font-size: 12px;
}

.app-tab {
	flex-shrink: 0;
	display: flex;
	align-items: center;
	border-right: 1px solid var(--color-border-subtle);
}

.app-tab:last-child {
	border-right: none;
}

.app-tab--active {
	background: var(--color-fill-active);
	font-weight: 700;
}

.app-tab__label,
.app-tab__close {
	border: none;
	background: transparent;
	color: inherit;
	font: inherit;
	cursor: pointer;
}

.app-tab__label {
	height: 30px;
	padding: 0 12px;
	white-space: nowrap;
}

.app-tab__close {
	width: 22px;
	height: 22px;
	margin-right: 6px;
	border-radius: 50%;
	font-size: 10px;
	line-height: 1;
}

.app-tab__label:hover,
.app-tab__close:hover {
	background: var(--color-fill-hover);
}
</style>
