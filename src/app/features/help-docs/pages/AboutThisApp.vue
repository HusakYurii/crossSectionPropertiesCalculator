<script setup lang="ts">
import { defineAsyncComponent } from 'vue';
import InfoPanel from '@/shared/components/InfoPanel.vue';
import { APP_INFO_TOPICS } from '@/app/state/ui/infoTopics';
import Spinner from '@/shared/components/Spinner.vue';

const AboutApp = defineAsyncComponent({
	loader: () => import('../docs/about_app.md'),
	loadingComponent: Spinner
});
</script>

<template>
	<InfoPanel :topic="APP_INFO_TOPICS.aboutThisApp">
		<AboutApp />
	</InfoPanel>
</template>
