import { inject, provide } from 'vue';
import type { InjectionKey } from 'vue';
import type { CSCalculator } from './createCSCalculator.types';

const CS_CALCULATOR_KEY: InjectionKey<CSCalculator> = Symbol('csCalculator');

/** Makes `calculator` the one every component below the caller gets from useCSCalculator() */
export function provideCSCalculator(calculator: CSCalculator): void {
	provide(CS_CALCULATOR_KEY, calculator);
}

/** The calculator instance of the nearest CsWorkspace (or other provider) above; call it in setup */
export function useCSCalculator(): CSCalculator {
	const calculator = inject(CS_CALCULATOR_KEY, null);
	if (!calculator) {
		throw new Error('useCSCalculator() was called outside of a CsWorkspace: no cs-calculator instance is provided here');
	}
	return calculator;
}
