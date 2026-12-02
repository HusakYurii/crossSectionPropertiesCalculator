<script setup lang="ts">
import endpointIconRaw from '../assets/endpoint.svg?raw';
import objectSnapIconRaw from '../assets/object-snap.svg?raw';
import type { SnapOptionToggleKey } from '@packages-cs-calculator/store/viewToggles.types';
import { injectCalculatorData } from '@packages-cs-calculator/store/calculatorContextData';
import { QuickToggleDropdown, toToggleOptions } from '@/shared/components/quickActions';

// object snaps: a dropdown in the quick actions bar with toggles for the snaps of the main canvas
const SNAP_OPTION_CONFIG: Record<SnapOptionToggleKey, { label: string; icon: string }> = {
	endpoint: { label: 'Endpoint', icon: endpointIconRaw },
};
const SNAP_OPTIONS = toToggleOptions(SNAP_OPTION_CONFIG);

const { session, actions: { toggleSnapOption } } = injectCalculatorData();
</script>

<template>
	<QuickToggleDropdown label="Object snap options" :icon="objectSnapIconRaw" :options="SNAP_OPTIONS"
		:toggles="session.snapOptionsToggles" @toggle="toggleSnapOption" />
</template>
