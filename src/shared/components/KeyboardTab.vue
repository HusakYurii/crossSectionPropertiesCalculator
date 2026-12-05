<script setup lang="ts">
import { provideKeyboardTab } from '@/shared/composables/useKeyboardTab';

/** keys and shortcuts of the content answer only while this tab is the active one; key it by the tab id */
const props = defineProps<{ tabId: string }>();
provideKeyboardTab(props.tabId);
</script>

<template>
	<slot />
</template>
