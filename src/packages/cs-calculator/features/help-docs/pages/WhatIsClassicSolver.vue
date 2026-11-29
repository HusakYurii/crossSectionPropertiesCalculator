<script setup lang="ts">
import { defineAsyncComponent } from 'vue';
import InfoPanel from '@/shared/components/InfoPanel.vue';
import { CS_INFO_TOPICS } from '@packages-cs-calculator/store/ui/infoTopics';
import Spinner from '@/shared/components/Spinner.vue';

const ClassicMath = defineAsyncComponent({
	loader: () => import('../docs/standard_cross_section_properties_math.md'),
	loadingComponent: Spinner
});
</script>

<template>
	<InfoPanel :topic="CS_INFO_TOPICS.whatIsClassicSolver">
		<ClassicMath />
	</InfoPanel>
</template>
