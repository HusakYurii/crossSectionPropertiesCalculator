<script setup lang="ts">
import hatchIconRaw from '../assets/hatch.svg?raw';
import { injectCalculatorData } from '@packages-cs-calculator/store/calculatorContextData';
import { QuickActionButton } from '@/shared/components/quickActions';

const { session, actions: { setShowHatching } } = injectCalculatorData();
</script>

<template>
	<QuickActionButton label="Hatching" :icon="hatchIconRaw" :active="session.showHatching"
		@click="setShowHatching(!session.showHatching)" />
</template>
