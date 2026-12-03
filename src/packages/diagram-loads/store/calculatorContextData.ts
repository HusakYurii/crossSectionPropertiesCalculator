import { inject, provide } from 'vue';
import type { InjectionKey } from 'vue';
import type { DiagramCalculator } from './createCalculator.types';

const DIAGRAM_CALCULATOR_KEY: InjectionKey<DiagramCalculator> = Symbol('diagram-calculator-data');

/** Makes `calculator` the one every component below the caller gets from injectDiagramCalculator() */
export function provideDiagramCalculator(calculator: DiagramCalculator): void {
	provide(DIAGRAM_CALCULATOR_KEY, calculator);
}

/** The calculator instance of the nearest DiagramWorkspace (or other provider) above; call it in setup */
export function injectDiagramCalculator(): DiagramCalculator {
	const calculator = inject(DIAGRAM_CALCULATOR_KEY, null);
	if (!calculator) {
		throw new Error('injectDiagramCalculator() was called outside of a DiagramWorkspace: no diagram calculator is provided here');
	}
	return calculator;
}
