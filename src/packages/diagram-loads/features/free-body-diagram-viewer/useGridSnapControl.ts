import { computed, reactive } from 'vue';
import { GRID_SNAP } from '@packages-diagram-loads/canvas/gridSnap';
import { WORLD_UNIT } from '@packages-diagram-loads/canvas/services/CanvasTransformService';
import { getActiveSnapStep } from '@packages-diagram-loads/canvas/gridSnap';
import type { GridSnapSetting, GridSnapStep } from '@packages-diagram-loads/canvas/gridSnap.types';

/** the grid snap of a 3D view, shaped for the shared SnapControl, like useSnapControl of the cs-calculator */
export function useGridSnapControl() {
	const setting = reactive<GridSnapSetting>({ enabled: true, step: GRID_SNAP.DEFAULT_STEP });

	const enabled = computed(() => setting.enabled);
	const step = computed<GridSnapStep>({
		get: () => setting.step,
		set: (value) => {
			setting.step = value;
		},
	});
	const toggle = () => {
		setting.enabled = !setting.enabled;
	};

	const options = GRID_SNAP.STEPS.map((value) => ({ value, label: `${value} ${WORLD_UNIT}` }));

	/** the step to snap to, in m, or null while the magnet is off */
	const activeStep = computed(() => getActiveSnapStep(setting));

	return { enabled, step, toggle, options, activeStep };
}
