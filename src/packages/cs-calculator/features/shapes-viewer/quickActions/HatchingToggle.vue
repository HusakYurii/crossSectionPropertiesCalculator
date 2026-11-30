<script setup lang="ts">
import hatchIconRaw from '../assets/hatch.svg?raw';
import { useCSCalculator } from '@packages-cs-calculator/store/csCalculatorContext';
import { QuickActionButton } from '@/shared/components/quickActions';

const { session, actions: { setShowHatching } } = useCSCalculator();
</script>

<template>
	<QuickActionButton label="Hatching" :icon="hatchIconRaw" :active="session.showHatching"
		@click="setShowHatching(!session.showHatching)" />
</template>
