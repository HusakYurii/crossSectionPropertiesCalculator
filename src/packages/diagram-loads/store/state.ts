import { createCalculator } from './createCalculator';

/** The root instance. Module level, so the view side survives DiagramAndLoadsWorkspace being unmounted on a tab switch. */
export const diagramCalculator = createCalculator({ id: 'diagram-and-loads' });
