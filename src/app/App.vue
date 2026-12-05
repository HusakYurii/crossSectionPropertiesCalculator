<script setup lang="ts">
import { computed, onMounted, onUnmounted, provide, readonly, ref } from 'vue';
import TopPanel from './features/top-bar/TopPanel.vue';
import HelpMenu from './features/top-bar/HelpMenu.vue';
import AppTabs from './AppTabs.vue';
import { CsTopPanel, CSCalculatorWorkspace } from '@packages-cs-calculator/index';
import { DiagramAndLoadsWorkspace } from '@packages-diagram-loads/index';
import { APP_INFO_PANEL_API_KEY } from '@/shared/types/appInfoPanelAPI';
import type { AppInfoPanelAPI } from '@/shared/types/appInfoPanelAPI';
import type { InfoTopic } from '@/app/state/ui/infoTopics';
import HelpPages from '@/app/features/help-docs/HelpPages.vue';
import { closeInfoPanel, infoPanelState, openInfoPanel } from '@/app/state/ui/infoPanel';
import { useHotKey } from '@/shared/composables/useHotKey';
import KeyboardTab from '@/shared/components/KeyboardTab.vue';
import { nativeHotKeysService } from '@/shared/services/hotkeys/NativeHotKeysService';
import { keyboardKeyInputService } from '@/shared/services/hotkeys/KeyboardKeyInputService';
import { appHistory } from '@/app/history/AppHistory';
import { state } from '@/app/state/state';
import { DIAGRAM_TAB } from '@/app/state/appState';

// every workspace sits below this component, so the packages get the info panel API by inject
const appInfoPanelAPI: AppInfoPanelAPI<InfoTopic> = { infoPanelState: readonly(infoPanelState), openInfoPanel, closeInfoPanel };
provide(APP_INFO_PANEL_API_KEY, appInfoPanelAPI as AppInfoPanelAPI);

const appState = state.state;
// the Diagram panel width is kept here, the workspace is unmounted on other tabs
const diagramPanelWidth = ref(360);

const diagramItems = computed(() => Object.values(appState.csCalculatorProjects).map(({ id, name }) => ({ id, name })));
const activeCalculator = computed(() => state.getActiveCalculator());

// Undo and redo are in the bubble phase: the shape dialog stops keydown from bubbling, so while it is open the app
// history never hears the key (the dialog has its own history in the capture phase)
useHotKey('undo', () => { appHistory.undo(); });
useHotKey('redo', () => { appHistory.redo(); });

const shouldInert = computed(() => infoPanelState.topic !== null);

onMounted(() => {
	nativeHotKeysService.initialize();
	// keys and shortcuts of a tab answer only while it is the active one
	keyboardKeyInputService.initialize(() => appState.session.activeTabID);
	document.addEventListener('contextmenu', (e) => {
		e.preventDefault()
	})
})

onUnmounted(() => {
	nativeHotKeysService.deactivate();
	keyboardKeyInputService.deactivate();
});

</script>

<template>
	<div class="app">
		<!-- keyed by the instance: a tab switch gets fresh menus, with no state or handlers of the previous calculator -->
		<CsTopPanel v-if="activeCalculator" :key="activeCalculator.id" :calculator="activeCalculator"
			:inert="shouldInert">
			<template #help>
				<HelpMenu />
			</template>
		</CsTopPanel>
		<TopPanel v-else :inert="shouldInert">
			<template #help>
				<HelpMenu />
			</template>
		</TopPanel>

		<KeyboardTab v-if="appState.session.activeTabID === DIAGRAM_TAB" :key="DIAGRAM_TAB" :tab-id="DIAGRAM_TAB">
			<DiagramAndLoadsWorkspace v-model:panel-width="diagramPanelWidth" :items="diagramItems"
				@open="state.openCsTab" @create="state.createCsProject($event)" />
		</KeyboardTab>
		<KeyboardTab v-else-if="activeCalculator" :key="activeCalculator.id" :tab-id="activeCalculator.id">
			<CSCalculatorWorkspace :calculator="activeCalculator" />
		</KeyboardTab>

		<AppTabs />

		<div class="modals-container" :inert="shouldInert"></div>
		<div class="info-page-container"></div>
		<HelpPages />
	</div>
</template>

<style scoped>
.app {
	position: relative;
	display: flex;
	flex-direction: column;
	height: 100vh;
	overflow: hidden;
}

.modals-container,
.info-page-container {
	position: relative;
}

.modals-container {
	z-index: 100;
}

.info-page-container {
	z-index: 200;
}
</style>
