<script setup lang="ts">
import MenuWithDropDown from '@/shared/components/menu/MenuWithDropDown.vue';
import type { CSCalculator } from '@packages-cs-calculator/store/createCSCalculator.types';
import type { ShapeType } from '@packages-cs-calculator/shapes/types/common.types';
import { SHAPE_TYPES } from '@packages-cs-calculator/shapes/types/common.types';

// the menu is in the top bar, outside CsWorkspace, so the instance it adds shapes to comes as a prop
const props = defineProps<{ calculator: CSCalculator }>();

const ADD_ITEMS: { value: ShapeType; label: string }[] = [
	{ value: SHAPE_TYPES.I_SECTION, label: 'I Shape' },
	{ value: SHAPE_TYPES.C_SECTION, label: 'C Shape' },
	{ value: SHAPE_TYPES.T_SECTION, label: 'T Shape' },
	{ value: SHAPE_TYPES.L_SECTION, label: 'L Shape' },
	{ value: SHAPE_TYPES.Z_SECTION, label: 'Z Shape' },
	{ value: SHAPE_TYPES.TUBE, label: 'Tube' },
	{ value: SHAPE_TYPES.RECTANGLE, label: 'Rectangle' },
	{ value: SHAPE_TYPES.HOLLOW_RECTANGLE, label: 'Hollow Rectangle' },
	{ value: SHAPE_TYPES.CUSTOM_SHAPE, label: 'Custom Shape' },
];

function handleAddNewSection(shapeType: (typeof ADD_ITEMS)[number]['value']) {
	props.calculator.actions.openSectionModal({ shapeType, selectedShapeUID: null }); // it is a brand new data
}
</script>

<template>
	<MenuWithDropDown title="Add" :items="ADD_ITEMS" @select="handleAddNewSection" />
</template>
