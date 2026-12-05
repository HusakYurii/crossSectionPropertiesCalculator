<script setup lang="ts">
import { StandardShapesModalEditor } from '@packages-cs-calculator/features/standard-shapes-modal-editor';
import { ShapesList } from '@packages-cs-calculator/features/shapes-list';
import { ShapesViewer } from '@packages-cs-calculator/features/shapes-viewer';
import { copySelectedShape, duplicateSelectedShape, pasteShape } from '@packages-cs-calculator/store/shapeClipboard';
import { provideCalculatorData } from '@packages-cs-calculator/store/calculatorContextData';
import type { Calculator } from '@packages-cs-calculator/store/createCalculator.types';
import { useHotKey } from '@/shared/composables/useHotKey';
import { useAppInfoPanelAPI } from '@/shared/composables/useAppInfoPanelAPI';
import type { CsInfoTopic } from '@packages-cs-calculator/store/ui/infoTopics';
import { useEditorPanelsResize, RESIZE_TARGETS } from '@/shared/composables/useEditorPanelsResize';
import { computed, toRef } from 'vue';

const props = defineProps<{ calculator: Calculator }>();
// the components below get the instance from here; the workspace can be remounted with :key="calculator.id"
const calc = props.calculator;
provideCalculatorData(calc);
const appInfoPanelAPI = useAppInfoPanelAPI<CsInfoTopic>();

// Cmd/Ctrl+C copies the selected shape, Cmd/Ctrl+V pastes it, Cmd/Ctrl+D duplicates it without touching the clipboard.
// They answer only while this workspace's tab is active (App wraps it in KeyboardTab). Like the app undo they are in the bubble phase, so a modal that stops keydown keeps them quiet.
// Returning false (nothing to do) leaves the browser its own behaviour, e.g. Cmd+D (bookmark) with no shape selected
const isClipboardBlocked = () => (appInfoPanelAPI.infoPanelState.topic !== null) || calc.history.isBlocked();
useHotKey('copy', () => !isClipboardBlocked() && copySelectedShape(calc));
useHotKey('paste', () => !isClipboardBlocked() && pasteShape(calc));
useHotKey('duplicate', () => !isClipboardBlocked() && duplicateSelectedShape(calc));

const {
	leftWidth,
	startResize
} = useEditorPanelsResize(undefined, { leftWidth: toRef(calc.session, 'leftPanelWidth') });

const shouldInert = computed(() => (appInfoPanelAPI.infoPanelState.topic !== null));
</script>

<template>
	<div class="app-body" :inert="shouldInert">
		<div class="panel-slot panel-slot--left" :style="{ width: `${leftWidth}px` }">
			<ShapesList class="panel-content" />
			<div class="resize-handle resize-handle--vertical resize-handle--east" aria-hidden="true"
				@mousedown="startResize(RESIZE_TARGETS.LEFT, $event)" />
		</div>

		<div class="panel-slot panel-slot--middle">
			<div class="panel-section panel-section--canvas">
				<ShapesViewer class="panel-content" />
			</div>
		</div>
	</div>
	<StandardShapesModalEditor />
</template>

<style scoped>
.app-body {
	display: flex;
	flex: 1;
	min-height: 0;
}

.panel-slot {
	position: relative;
	display: flex;
	min-height: 0;
	min-width: 0;
}

.panel-slot--left {
	flex-shrink: 0;
}

.panel-slot--middle {
	flex: 1;
	flex-direction: column;
	overflow: hidden;
}

.panel-section--canvas {
	flex: 1;
	min-height: 0;
	min-width: 0;
	overflow: hidden;
}

.panel-content {
	height: 100%;
}
</style>
