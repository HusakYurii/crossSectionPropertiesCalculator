import type { Vector3 } from 'three';
import type { AlignedViewSide } from '@packages-diagram-loads/store/createSessionState.types';

/** what a part of the cube aligns the camera to */
export type ViewCubeTarget =
	| { kind: 'face'; side: AlignedViewSide; reversed: boolean; label: string }
	| { kind: 'corner'; direction: Readonly<Vector3> };
