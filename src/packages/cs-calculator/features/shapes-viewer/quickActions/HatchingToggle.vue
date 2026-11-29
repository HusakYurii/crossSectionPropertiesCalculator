<script setup lang="ts">
import hatchIconRaw from '../assets/hatch.svg?raw';
import { useCSCalculator } from '@packages-cs-calculator/store/csCalculatorContext';
import QuickActionButton from '@packages-cs-calculator/components/quickActions/QuickActionButton.vue';

const { session, actions: { setShowHatching } } = useCSCalculator();
</script>

<template>
	<QuickActionButton label="Hatching" :icon="hatchIconRaw" :active="session.showHatching" tooltip-side="bottom"
		@click="setShowHatching(!session.showHatching)" />
</template>
