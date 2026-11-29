<script setup lang="ts">
import SectionShapeLayout from '../components/SectionShapeLayout.vue';
import ShapeCanvasPreview from '../components/ShapeCanvasPreview.vue';
import SectionField from '@packages-cs-calculator/components/form/SectionField.vue';
import IsNegativeField from '@packages-cs-calculator/components/form/IsNegativeField.vue';
import { useAppInfoPanelAPI } from '@/shared/composables/useAppInfoPanelAPI';
import type { CsInfoTopic } from '@packages-cs-calculator/store/ui/infoTopics';
import { CS_INFO_TOPICS } from '@packages-cs-calculator/store/ui/infoTopics';
import { SHAPE_TYPES } from '@packages-cs-calculator/shapes/types/common.types';
import type { CSectionGeometry } from '@packages-cs-calculator/shapes/types/CSection.types';
import { useStoreGeometryWatcher } from '@packages-cs-calculator/store/composables/useStoreGeometryWatcher';
import type { WatchStoreGeometryProps } from '@packages-cs-calculator/store/composables/useStoreGeometryWatcher.types';
import { useSimpleFormSolver } from '../composables/useSimpleFormSolver';
import { C_SECTION_FIELDS } from '@packages-cs-calculator/shapes';
import type { SectionFormExposeSource } from '../sectionForm.types';

const appInfoPanelAPI = useAppInfoPanelAPI<CsInfoTopic>();

const getDefault = (): CSectionGeometry => ({
	isNegative: false,
	rotation: 0,
	type: SHAPE_TYPES.C_SECTION,
	h: 100,
	t_f1: 8.5,
	w1: 50,
	r1: 2,
	t_w: 5,
	r2: 2,
	t_f2: 8.5,
	w2: 50,
});

const props = defineProps<WatchStoreGeometryProps>();

const { geometry } = useStoreGeometryWatcher(props, getDefault);
const { crossSectionProperties, crossSectionPolygon } = useSimpleFormSolver(geometry);

defineExpose({ geometry, crossSectionProperties, crossSectionPolygon } satisfies SectionFormExposeSource);
</script>

<template>
	<SectionShapeLayout>
		<template #preview>
			<ShapeCanvasPreview :geometry="geometry" />
		</template>
		<IsNegativeField v-model="geometry.isNegative" @info="appInfoPanelAPI.openInfoPanel(CS_INFO_TOPICS.whatIsNegativeArea)" />
		<SectionField v-model="geometry.rotation" label="Rotation" unit="deg" />
		<SectionField v-for="field in C_SECTION_FIELDS" :key="field.key" v-model="geometry[field.key]" :label="field.label" :unit="field.unit" />
	</SectionShapeLayout>
</template>