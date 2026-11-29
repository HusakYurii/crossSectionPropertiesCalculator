<script setup lang="ts">
import { ref, computed } from 'vue';
import { SHAPE_TYPES } from '@packages-cs-calculator/shapes/types/common.types';
import type { OSectionGeometry, OSectionHollowGeometry } from '@packages-cs-calculator/shapes/types/OSection.types';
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
import { TUBE_FIELDS, INNER_DIAMETER_FIELD } from '@packages-cs-calculator/shapes';
import type { SectionFormExposeSource } from '../sectionForm.types';

const appInfoPanelAPI = useAppInfoPanelAPI<CsInfoTopic>();

const getDefault = (): OSectionGeometry | OSectionHollowGeometry => ({
	isNegative: false,
	rotation: 0,
	type: SHAPE_TYPES.TUBE,
	d1: 30,
});

const props = defineProps<WatchStoreGeometryProps>();
const { geometry } = useStoreGeometryWatcher(props, getDefault);
const { crossSectionProperties, crossSectionPolygon } = useSimpleFormSolver(geometry);

// OSectionGeometry (TUBE) has no d2 field at all, so d2 only exists on `geometry` while the tube is
// hollow, matching the discriminated union in OSection.types.ts. The last inner diameter is remembered
// separately so that switching hollow off and on again brings it back.
const DEFAULT_INNER_DIAMETER = 20;
const lastInnerDiameter = ref((geometry as Partial<OSectionHollowGeometry>).d2 ?? DEFAULT_INNER_DIAMETER);

// `geometry` is the only source of truth: a saved hollow tube opens with the box ticked, and the box
// can never disagree with the type that is drawn and solved
const hollow = computed({
	get: () => geometry.type === SHAPE_TYPES.HOLLOW_TUBE,
	set: (isHollow: boolean) => {
		if (isHollow) {
			// one assignment, so the preview and the solver see the new type and d2 together
			Object.assign(geometry, { type: SHAPE_TYPES.HOLLOW_TUBE, d2: lastInnerDiameter.value });
		} else {
			geometry.type = SHAPE_TYPES.TUBE;
			delete (geometry as Partial<OSectionHollowGeometry>).d2;
		}
	},
});

const innerDiameter = computed({
	get: () => (geometry as Partial<OSectionHollowGeometry>).d2 ?? lastInnerDiameter.value,
	set: (value: number) => {
		lastInnerDiameter.value = value;
		if (hollow.value) {
			(geometry as OSectionHollowGeometry).d2 = value;
		}
	},
});


defineExpose({ geometry, crossSectionProperties, crossSectionPolygon } satisfies SectionFormExposeSource);
</script>

<template>
	<SectionShapeLayout>
		<template #preview>
			<ShapeCanvasPreview :geometry="geometry" />
		</template>
		<IsNegativeField v-model="geometry.isNegative" @info="appInfoPanelAPI.openInfoPanel(CS_INFO_TOPICS.whatIsNegativeArea)" />
		<SectionField v-model="geometry.rotation" label="Rotation" unit="deg" />
		<SectionField v-for="field in TUBE_FIELDS" :key="field.key" v-model="geometry[field.key]" :label="field.label" :unit="field.unit" />
		<SectionField v-model="innerDiameter" :label="INNER_DIAMETER_FIELD.label" :unit="INNER_DIAMETER_FIELD.unit" :disabled="!hollow">
			<template #option>
				<input v-model="hollow" type="checkbox" />
			</template>
		</SectionField>
	</SectionShapeLayout>
</template>