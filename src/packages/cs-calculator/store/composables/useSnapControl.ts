import { computed } from 'vue';
import { SNAP } from '@packages-cs-calculator/math/snap';
import type { SnapStep } from '@packages-cs-calculator/math/snap';
import { injectCalculatorData } from '../calculatorContextData';

/** the snap setting in the session state, shaped for the snap control */
export function useSnapControl() {
	const { session, actions } = injectCalculatorData();
	const enabled = computed(() => session.snapping.enabled);

	const step = computed<SnapStep>({
		get: () => session.snapping.step,
		set: actions.setSnappingStep,
	});

	const toggle = () => actions.setSnappingEnabled(!session.snapping.enabled);

	const options = SNAP.STEPS.map((value) => ({ value, label: `${value} mm` }));

	return { enabled, step, toggle, options };
}
