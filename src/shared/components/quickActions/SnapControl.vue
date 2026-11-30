<script setup lang="ts" generic="T extends number">
import { computed } from 'vue';
import magnetIconRaw from '@/shared/assets/icons/magnet.svg?raw';
import StyledSelectWrapper from '@/shared/components/form/StyledSelectWrapper.vue';
import QuickActionButton from './QuickActionButton.vue';

const props = withDefaults(defineProps<{
	/** the magnet is on */
	enabled: boolean;
	/** the steps the user can pick; the owner decides the unit and writes it into the labels */
	options: ReadonlyArray<{ value: T; label: string }>;
	/** the tooltip and aria-label of the magnet */
	label?: string;
}>(), { label: 'Snap to grid step' });

const step = defineModel<T>('step', { required: true });

const emit = defineEmits<{
	toggle: [];
}>();

// base-select sizes the button to the selected label; the width of the longest one keeps it from jumping between steps
const longestLabelWidth = computed(() => `${Math.max(0, ...props.options.map((option) => option.label.length))}ch`);

function onStepChange(event: Event) {
	const select = event.target as HTMLSelectElement;
	const option = props.options[select.selectedIndex];
	if (option) {
		step.value = option.value;
	}
	// the arrow keys of a focused select would keep changing the step (blurring also hands the keys back to undo / redo)
	select.blur();
}
</script>

<template>
	<div class="snap-control">
		<QuickActionButton :label="label" :icon="magnetIconRaw" :active="enabled" @click="emit('toggle')" />
		<StyledSelectWrapper class="snap-control__select-wrap" :class="{ 'is-off': !enabled }">
			<select class="snap-control__select" :value="step" aria-label="Snap step" title="Snap step" name="steps-options"
				@change="onStepChange">
				<option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
			</select>
		</StyledSelectWrapper>
	</div>
</template>

<style scoped>
/* one 26 px tall group: the magnet and the step next to it */
.snap-control {
	display: flex;
	height: 26px;
}

.snap-control__select-wrap {
	margin-left: -1px;
}

.snap-control__select {
	height: 26px;
	border-radius: 0;
}

/* dimmed while the magnet is off, but still usable */
.snap-control__select-wrap.is-off {
	opacity: 0.55;
}

@supports (appearance: base-select) {
	/* the longest label plus the 8 px left and 24 px right padding and the 2 px border */
	.snap-control__select {
		min-inline-size: calc(v-bind(longestLabelWidth) + 34px);
	}

	.snap-control__select::picker(select) {
		border-radius: 0;
	}
}
</style>
