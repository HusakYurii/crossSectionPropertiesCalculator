<script setup lang="ts">
import { computed, ref } from 'vue';
import PromptNameModal from '@/shared/components/modals/PromptNameModal.vue';
import { useEditorPanelsResize, RESIZE_TARGETS } from '@/shared/composables/useEditorPanelsResize';
import { useAppInfoPanelAPI } from '@/shared/composables/useAppInfoPanelAPI';
import { nextNumberedName } from '@/shared/utils/numberedName';

const props = defineProps<{
	/** the cross-section sub-projects of the app project */
	items: { id: string; name: string }[];
}>();

const emit = defineEmits<{
	open: [id: string];
	create: [name: string];
}>();

const appInfoPanelAPI = useAppInfoPanelAPI();
// the width lives in the app, so it survives this workspace being unmounted on a tab switch
const panelWidth = defineModel<number>('panelWidth', { default: 360 });
const { rightWidth, startResize } = useEditorPanelsResize({ rightPanel: { min: 240, max: 480 } }, { rightWidth: panelWidth });

const isCreateModalOpen = ref(false);
const defaultName = computed(() => nextNumberedName('Cross-section', props.items.map(item => item.name)));

function onCreateConfirm(name: string) {
	isCreateModalOpen.value = false;
	emit('create', name);
}
</script>

<template>
	<div class="diagram-workspace" :inert="(appInfoPanelAPI.infoPanelState.topic !== null)">
		<div class="diagram-canvas">
			<span class="diagram-canvas__hint">3D diagram &amp; loads — coming soon</span>
		</div>

		<div class="panel-slot" :style="{ width: `${rightWidth}px` }">
			<div class="resize-handle resize-handle--vertical resize-handle--west" aria-hidden="true"
				@mousedown="startResize(RESIZE_TARGETS.RIGHT, $event)" />
			<aside class="cs-panel">
				<h2 class="cs-panel__title">Cross-sections</h2>
				<ul v-if="items.length > 0" class="cs-panel__list">
					<li v-for="item in items" :key="item.id">
						<button type="button" class="cs-panel__item" @click="emit('open', item.id)">{{ item.name }}</button>
					</li>
				</ul>
				<p v-else class="cs-panel__empty">No cross-sections yet.</p>
				<button type="button" class="cs-panel__new" @click="isCreateModalOpen = true">+ New cross-section</button>
			</aside>
		</div>
	</div>
	<PromptNameModal v-if="isCreateModalOpen" title="New Cross-section" label="Name" :initial-name="defaultName"
		:on-confirm="onCreateConfirm" :on-reject="() => (isCreateModalOpen = false)" />
</template>

<style scoped>
.diagram-workspace {
	display: flex;
	flex: 1;
	min-height: 0;
}

.diagram-canvas {
	flex: 1;
	min-width: 0;
	display: flex;
	align-items: center;
	justify-content: center;
	background: var(--color-surface-canvas);
}

.diagram-canvas__hint {
	font-size: 13px;
	opacity: 0.5;
	user-select: none;
}

.panel-slot {
	position: relative;
	flex-shrink: 0;
	display: flex;
	min-height: 0;
	min-width: 0;
	border-left: 1px solid var(--color-border-subtle);
	background: var(--color-surface-chrome);
	color: var(--color-text);
}

.cs-panel {
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding: 12px 12px calc(12px + var(--app-tabs-height, 32px));
	overflow-y: auto;
}

.cs-panel__title {
	margin: 0;
	font-size: 13px;
	font-weight: 700;
}

.cs-panel__list {
	margin: 0;
	padding: 0;
	list-style: none;
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.cs-panel__item,
.cs-panel__new {
	width: 100%;
	height: 32px;
	padding: 0 10px;
	border: 1px solid var(--color-border-subtle);
	border-radius: 6px;
	background: var(--color-fill);
	color: var(--color-text);
	font-size: 12px;
	text-align: left;
	cursor: pointer;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cs-panel__item:hover,
.cs-panel__new:hover {
	background: var(--color-fill-hover);
}

.cs-panel__empty {
	margin: 0;
	font-size: 12px;
	opacity: 0.6;
}
</style>
