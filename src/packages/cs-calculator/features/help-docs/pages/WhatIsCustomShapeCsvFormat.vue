<script setup lang="ts">
import { defineAsyncComponent } from 'vue';
import InfoPanel from '@/shared/components/InfoPanel.vue';
import { CS_INFO_TOPICS } from '@packages-cs-calculator/store/ui/infoTopics';
import Spinner from '@/shared/components/Spinner.vue';

// loaded only when the panel is opened, in its own chunk
const CsvFormat = defineAsyncComponent({
	loader: () => import('../docs/custom_shape_csv_format.md'),
	loadingComponent: Spinner
});
</script>

<template>
	<InfoPanel :topic="CS_INFO_TOPICS.whatIsCustomShapeCsvFormat">
		<CsvFormat />
	</InfoPanel>
</template>
