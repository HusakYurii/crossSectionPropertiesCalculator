<script setup lang="ts">
import { defineAsyncComponent } from 'vue';
import InfoPanel from '@/shared/components/InfoPanel.vue';
import { CS_INFO_TOPICS } from '@packages-cs-calculator/store/ui/infoTopics';
import Spinner from '@/shared/components/Spinner.vue';

const NegativeArea = defineAsyncComponent({
	loader: () => import('../docs/negative_area.md'),
	loadingComponent: Spinner
});
</script>

<template>
	<InfoPanel :topic="CS_INFO_TOPICS.whatIsNegativeArea">
		<NegativeArea />
	</InfoPanel>
</template>
