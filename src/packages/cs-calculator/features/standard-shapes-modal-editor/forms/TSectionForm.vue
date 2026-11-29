<script setup lang="ts">
import { SHAPE_TYPES } from '@packages-cs-calculator/shapes/types/common.types';
import type { TSectionGeometry } from '@packages-cs-calculator/shapes/types/TSection.types';
import SectionShapeLayout from '../components/SectionShapeLayout.vue';
import ShapeCanvasPreview from '../components/ShapeCanvasPreview.vue';
import SectionField from '@packages-cs-calculator/components/form/SectionField.vue';
import IsNegativeField from '@packages-cs-calculator/components/form/IsNegativeField.vue';
import { useAppInfoPanelAPI } from '@/shared/composables/useAppInfoPanelAPI';
import type { CsInfoTopic } from '@packages-cs-calculator/store/ui/infoTopics';
import { CS_INFO_TOPICS } from '@packages-cs-calculator/store/ui/infoTopics';
import { useStoreGeometryWatcher } from '@packages-cs-calculator/store/composables/useStoreGeometryWatcher';
import type { WatchStoreGeometryProps } from '@packages-cs-calculator/store/composables/useStoreGeometryWatcher.types';
import { useSimpleFormSolver } from '../composables/useSimpleFormSolver';
import { T_SECTION_FIELDS } from '@packages-cs-calculator/shapes';
import type { SectionFormExposeSource } from '../sectionForm.types';

const appInfoPanelAPI = useAppInfoPanelAPI<CsInfoTopic>();

// a centered T by default: the flange overhangs the web by the same amount on both sides
const getDefault = (): TSectionGeometry => ({
	isNegative: false,
	rotation: 0,
	type: SHAPE_TYPES.T_SECTION,
	h: 100,
	t_w: 6,
	t_f: 8,
	w: 60,
	b: 27,
	r: 4,
});

const props = defineProps<WatchStoreGeometryProps>();

const { geometry } = useStoreGeometryWatcher(props, getDefault);
const { crossSectionProperties, crossSectionPolygon } = useSimpleFormSolver(geometry);

defineExpose({ geometry, crossSectionProperties, crossSectionPolygon } satisfies SectionFormExposeSource);
</script>

<template>
	<!-- there is no T section picture; the canvas preview slot is always used, so the image is never rendered -->
	<SectionShapeLayout image="" alt="T section">
		<template #preview>
			<ShapeCanvasPreview :geometry="geometry" />
		</template>
		<IsNegativeField v-model="geometry.isNegative" @info="appInfoPanelAPI.openInfoPanel(CS_INFO_TOPICS.whatIsNegativeArea)" />
		<SectionField v-model="geometry.rotation" label="Rotation" unit="deg" />
		<SectionField v-for="field in T_SECTION_FIELDS" :key="field.key" v-model="geometry[field.key]" :label="field.label" :unit="field.unit" />
	</SectionShapeLayout>
</template>
