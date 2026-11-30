<script setup lang="ts">
defineProps<{
	/** raw svg markup */
	icon: string;
}>();
</script>

<template>
	<span class="quick-action-icon" v-html="icon"></span>
</template>

<style scoped>
/* a 16 px icon of the quick actions bar; its strokes and fills follow the text color */
.quick-action-icon {
	display: block;
	flex: none;
	width: 16px;
	height: 16px;
}

.quick-action-icon :deep(svg) {
	display: block;
	width: 100%;
	height: 100%;
}

.quick-action-icon :deep(path:not(.icon-fill)),
.quick-action-icon :deep(circle) {
	stroke: currentColor;
}

/* the filled parts of an icon follow the text color like the strokes do, and have no outline of their own */
.quick-action-icon :deep(.icon-fill) {
	fill: currentColor;
	stroke: none;
}
</style>
