<script setup lang="ts">
import { defineAsyncComponent } from 'vue';
import InfoPanel from '@/shared/components/InfoPanel.vue';
import { CS_INFO_TOPICS } from '@packages-cs-calculator/store/ui/infoTopics';
import Spinner from '@/shared/components/Spinner.vue';

// own chunk: the compiled doc carries ~190 KB of static KaTeX markup
const FemMath = defineAsyncComponent({
	loader: () => import('../docs/fem_cross_section_properties_math.md'),
	loadingComponent: Spinner
});
</script>

<template>
	<InfoPanel :topic="CS_INFO_TOPICS.whatIsFEMSolver">
		<FemMath />
	</InfoPanel>
</template>
