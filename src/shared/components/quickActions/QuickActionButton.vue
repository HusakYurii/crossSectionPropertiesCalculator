<script setup lang="ts">
import '@/shared/styles/quickActionTooltip.css';
import QuickActionIcon from './QuickActionIcon.vue';

withDefaults(defineProps<{
	label: string;
	/** raw svg markup */
	icon: string;
	/** a toggle that is on is drawn darker; leave it out for a plain button (no aria-pressed) */
	active?: boolean;
	disabled?: boolean;
	/** which side of the button the tooltip opens to; away from the edge the bar sits on */
	tooltipSide?: 'left' | 'right' | 'bottom';
}>(), { active: undefined, disabled: false, tooltipSide: 'bottom' });

defineEmits<{
	click: [];
}>();
</script>

<template>
	<button type="button" class="quick-action-button qa-tooltip" :class="[`qa-tooltip--${tooltipSide}`, { 'is-active': active }]"
		:data-tooltip="label" :aria-label="label" :aria-pressed="active === undefined ? undefined : active" :disabled="disabled" @click="$emit('click')">
		<QuickActionIcon :icon="icon" />
	</button>
</template>

<style scoped>
.quick-action-button {
	position: relative;
	display: flex;
	align-items: center;
	justify-content: center;
	width: 26px;
	height: 26px;
	padding: 0;
	border: 1px solid var(--color-border-subtle);
	border-radius: 0;
	background: var(--color-surface-chrome);
	color: var(--color-text);
	cursor: pointer;
}

/* 30% more opaque than the shared --color-fill-hover / -strong / -strong-hover, so the canvas shows through less */
.quick-action-button:hover {
	background: rgb(var(--color-text-rgb) / 0.15);
}

/* dead but still hoverable, so the tooltip keeps telling what the button does; the hover colour does not change */
.quick-action-button:disabled {
	cursor: default;
}

/* only the icon is dimmed: the tooltip is part of the button and must stay readable */
.quick-action-button:disabled :deep(.quick-action-icon) {
	opacity: 0.4;
}

.quick-action-button:disabled:hover {
	background: var(--color-surface-chrome);
}

/* a toggle that is on; the hover is darker still so it keeps showing */
.quick-action-button.is-active {
	background: rgb(var(--color-text-rgb) / 0.15);
}

.quick-action-button.is-active:hover {
	background: rgb(var(--color-text-rgb) / 0.20);
}
</style>
