<script setup lang="ts">
import { CsHelpPages } from '@packages-cs-calculator/index';
import AboutThisApp from './pages/AboutThisApp.vue';
</script>

<template>
	<!-- the app's help pages = every package's help pages + the app's own -->
	<CsHelpPages />
	<AboutThisApp />
</template>
