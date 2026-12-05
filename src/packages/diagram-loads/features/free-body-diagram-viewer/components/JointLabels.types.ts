import type { ViewCamera } from '@packages-diagram-loads/canvas/viewportMath.types';

/** the CSS size of the canvas the labels float over */
export type ViewportSize = { width: number; height: number };

/** what the joint labels are built from */
export type JointLabelsProps = {
	/** the element the labels float over: the canvas wrapper, a positioning context whose top-left is the canvas's */
	container: HTMLElement;
	getCamera: () => ViewCamera;
	/** the CSS size of the canvas, read on every placement */
	getViewportSize: () => ViewportSize;
};
