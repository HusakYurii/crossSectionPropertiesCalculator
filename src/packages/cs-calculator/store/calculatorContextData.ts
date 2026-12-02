import { inject, provide } from 'vue';
import type { InjectionKey } from 'vue';
import type { Calculator } from './createCalculator.types';

const CALCULATOR_DATA_KEY: InjectionKey<Calculator> = Symbol('cs-calculator-data');

/** Makes `calculator` the one every component below the caller gets from injectCalculatorData() */
export function provideCalculatorData(calculator: Calculator): void {
	provide(CALCULATOR_DATA_KEY, calculator);
}

/** The calculator instance of the nearest CsWorkspace (or other provider) above; call it in setup */
export function injectCalculatorData(): Calculator {
	const calculator = inject(CALCULATOR_DATA_KEY, null);
	if (!calculator) {
		throw new Error('injectCalculatorData() was called outside of a CsWorkspace: no cs-calculator instance is provided here');
	}
	return calculator;
}
