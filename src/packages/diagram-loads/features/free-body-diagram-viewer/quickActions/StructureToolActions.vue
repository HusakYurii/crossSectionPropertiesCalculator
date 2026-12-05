<script setup lang="ts">
import { computed } from 'vue';
import jointIconRaw from '../assets/joint.svg?raw';
import barIconRaw from '../assets/bar.svg?raw';
import supportPinnedIconRaw from '../assets/support-pinned.svg?raw';
import { QuickActionButton, QuickToggleDropdown, toToggleOptions } from '@/shared/components/quickActions';
import { keyboardKeyInputService } from '@/shared/services/hotkeys/KeyboardKeyInputService';
import type { KeyboardKey } from '@/shared/services/hotkeys/KeyboardKeyInputService.types';
import { SUPPORT_TYPES } from '@packages-diagram-loads/store/fbdStore';
import type { SupportType } from '@packages-diagram-loads/store/fbdStore.types';
import type { EditorTool } from '@packages-diagram-loads/store/createSessionState.types';
import { injectDiagramCalculator } from '@packages-diagram-loads/store/calculatorContextData';
import { getToolButtons } from './structureToolActions';

const { session, actions } = injectDiagramCalculator();

const TOOL_ICONS: Record<EditorTool, string> = { joint: jointIconRaw, bar: barIconRaw, support: supportPinnedIconRaw };
const TOOL_KEYS: Record<EditorTool, KeyboardKey> = { joint: 'J', bar: 'B', support: 'S' };
const SUPPORT_TYPE_ICONS: Record<SupportType, string> = { pinned: supportPinnedIconRaw };

const buttons = computed(() => getToolButtons(session));

// the picker is worth showing only when there is a choice
const hasSupportChoice = Object.keys(SUPPORT_TYPES).length > 1;
const supportOptions = toToggleOptions(
	Object.fromEntries((Object.keys(SUPPORT_TYPES) as SupportType[]).map((type) => [type, { label: SUPPORT_TYPES[type].label, icon: SUPPORT_TYPE_ICONS[type] }])) as Record<SupportType, { label: string; icon: string }>,
);
const supportToggles = computed(() =>
	Object.fromEntries((Object.keys(SUPPORT_TYPES) as SupportType[]).map((type) => [type, session.supportType === type])) as Record<SupportType, boolean>);

// picking a type also turns the Support tool on
function pickSupportType(type: SupportType) {
	actions.setSupportType(type);
	actions.setActiveTool('support');
}
</script>

<template>
	<div class="structure-tool-actions">
		<template v-for="button in buttons" :key="button.tool">
			<QuickActionButton :label="`${button.label} (${keyboardKeyInputService.getLabel(TOOL_KEYS[button.tool])})`"
				:icon="TOOL_ICONS[button.tool]" :active="button.active" @click="actions.toggleTool(button.tool)" />
			<QuickToggleDropdown v-if="button.tool === 'support' && hasSupportChoice" label="Support type"
				:icon="SUPPORT_TYPE_ICONS[session.supportType]" :options="supportOptions" :toggles="supportToggles"
				@toggle="pickSupportType" />
		</template>
	</div>
</template>

<style scoped>
.structure-tool-actions {
	display: flex;
	align-items: center;
	gap: 4px;
}
</style>
