/** the side the 3D view looks at; 'mixed' is free orbit, looking from no particular side */
export type ViewSide = 'top' | 'front' | 'right' | 'mixed';
/** the sides a face of the view cube aligns the camera to */
export type AlignedViewSide = Exclude<ViewSide, 'mixed'>;
/** the side the view shows; reversed looks at it from the opposite face (Bottom, Back, Left), so the store still says top, front, right */
export type ViewState = { side: ViewSide; reversed: boolean };
export type SessionState = {
	/** never saved or put in the history */
	view: ViewState;
};
/** declared by hand, not ReturnType<...>, so the colocation lint does not flag it */
export type SessionActions = {
	/** reversed is always stored false for 'mixed' */
	setView: (side: ViewSide, reversed?: boolean) => void;
};
