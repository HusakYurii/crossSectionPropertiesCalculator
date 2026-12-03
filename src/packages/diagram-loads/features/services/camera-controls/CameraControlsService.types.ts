import type { Grid3D, OrbitControlsService } from '@packages-diagram-loads/canvas';
import type { ViewState } from '@packages-diagram-loads/store/createSessionState.types';

export type CameraControlsContext = { orbit: OrbitControlsService; grid: Grid3D };

/** what the mouse does to the camera in a view mode (the mapping of the orbit controls); the pose and the projection are the service's */
export interface CameraControlStrategy {
	enter(context: CameraControlsContext): void;
}

export type CameraControlsServiceProps = CameraControlsContext & {
	/** called whenever the service changes the view, so the store follows; never called by restore */
	onViewChange: (view: ViewState) => void;
};
