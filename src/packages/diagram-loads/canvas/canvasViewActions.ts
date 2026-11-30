import type { CanvasViewActions } from '@/shared/components/quickActions';
import type { OrbitControlsService } from './services/OrbitControlsService';

/** the view actions of a 3D view: center and reset zoom come from its orbit controls, fit to screen is the view's own */
export function createThreeViewActions(getControls: () => OrbitControlsService | undefined, fitToScreen: () => void): CanvasViewActions {
	// the controls are read lazily because the view creates them only once mounted
	return {
		center: () => getControls()?.centerView(),
		resetZoom: () => getControls()?.resetZoom(),
		fitToScreen,
	};
}
