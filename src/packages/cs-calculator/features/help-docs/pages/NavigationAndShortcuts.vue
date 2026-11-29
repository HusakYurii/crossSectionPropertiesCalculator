<script setup lang="ts">
import { defineAsyncComponent } from 'vue';
import InfoPanel from '@/shared/components/InfoPanel.vue';
import { CS_INFO_TOPICS } from '@packages-cs-calculator/store/ui/infoTopics';
import Spinner from '@/shared/components/Spinner.vue';

// loaded only when the panel is opened, in its own chunk
const NavigationAndShortcuts = defineAsyncComponent({
	loader: () => import('../docs/navigation_and_shortcuts.md'),
	loadingComponent: Spinner
});
</script>

<template>
	<InfoPanel :topic="CS_INFO_TOPICS.navigationAndShortcuts">
		<NavigationAndShortcuts />
	</InfoPanel>
</template>
