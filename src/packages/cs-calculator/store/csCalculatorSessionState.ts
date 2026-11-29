import { reactive } from 'vue';
import { DEFAULT_QUICK_SOLVER_TOGGLES, DEFAULT_SNAP_OPTIONS_TOGGLES } from './viewToggles';
import type { QuickSolverToggleKey, SnapOptionToggleKey } from './viewToggles.types';
import type { CSCalculatorSessionState } from './csCalculatorSessionState.types';
import type { DimensionLabelOffsetKey } from '@packages-cs-calculator/types/dimensionLabels';
import { SNAP } from '@packages-cs-calculator/math/snap';
import type { SnapStep } from '@packages-cs-calculator/math/snap';

// not imported from store.ts: that file depends on this one, never the other way round
type UID = string;

const DEFAULT_SNAPPING = { enabled: true, step: SNAP.DEFAULT_STEP } as const;

/** A fresh session state: every calculator instance has its own */
export const createSessionState = () => reactive<CSCalculatorSessionState>({
	currentSelectedShapeID: null,
	currentHoveredShapeID: null,
	redrawId: 0,
	showRotationFor: {},
	dimensionLabelOffsets: {},
	quickSolverToggles: { ...DEFAULT_QUICK_SOLVER_TOGGLES },
	compositeLabelOffsets: {},
	snapping: { ...DEFAULT_SNAPPING },
	showHatching: true,
	snapOptionsToggles: { ...DEFAULT_SNAP_OPTIONS_TOGGLES },
	viewTransform: null,
	leftPanelWidth: 320,
});


type LabelOffsets = Partial<Record<DimensionLabelOffsetKey, number>>;

// a stored along of 0 means "at the midpoint", not "auto", so only x / y are dropped at 0
const writeLabelOffset = (offsets: LabelOffsets, key: DimensionLabelOffsetKey, value: number) => {
	if (value === 0 && (key === 'x' || key === 'y')) {
		delete offsets[key];
		return;
	}
	offsets[key] = value;
}

const dropLabelAlong = (offsets: LabelOffsets, axis: 'x' | 'y') => {
	delete offsets[axis === 'x' ? 'xAlong' : 'yAlong'];
}

/** The actions on one session state */
export const createSessionActions = (session: CSCalculatorSessionState) => {

	const markStateDirty = () => {
		session.redrawId++;
	}

	const setSelectedShapeID = (uid: string | null) => {
		session.currentSelectedShapeID = uid;
	}

	const setHoveredShapeID = (uid: string | null) => {
		session.currentHoveredShapeID = uid;
	}

	const setShowRotation = (uid: UID, value: boolean) => {
		if (value) {
			session.showRotationFor[uid] = true;
		} else {
			delete session.showRotationFor[uid];
		}
	}

	const setDimensionLabelOffset = (uid: UID, axis: DimensionLabelOffsetKey, value: number) => {
		// dropping an offset of a shape that has none changes nothing
		if (value === 0 && (axis === 'x' || axis === 'y') && !session.dimensionLabelOffsets[uid]) {
			return;
		}
		const offsets = session.dimensionLabelOffsets[uid] ?? (session.dimensionLabelOffsets[uid] = {});
		writeLabelOffset(offsets, axis, value);
		// an empty record is not kept
		if (Object.keys(offsets).length === 0) {
			delete session.dimensionLabelOffsets[uid];
		}
	}

	/** Back to the automatic position along the line */
	const clearDimensionLabelAlong = (uid: UID, axis: 'x' | 'y') => {
		const offsets = session.dimensionLabelOffsets[uid];
		if (!offsets) {
			return;
		}
		dropLabelAlong(offsets, axis);
		if (Object.keys(offsets).length === 0) {
			delete session.dimensionLabelOffsets[uid];
		}
	}

	const setCompositeLabelOffset = (key: DimensionLabelOffsetKey, value: number) => {
		writeLabelOffset(session.compositeLabelOffsets, key, value);
	}

	const clearCompositeLabelAlong = (axis: 'x' | 'y') => {
		dropLabelAlong(session.compositeLabelOffsets, axis);
	}

	const toggleQuickSolver = (key: QuickSolverToggleKey) => {
		session.quickSolverToggles[key] = !session.quickSolverToggles[key];
	}

	/** view toggles and grid snapping that are not part of the project: back to their defaults on a new / imported project */
	const resetViewToggles = () => {
		Object.assign(session.quickSolverToggles, DEFAULT_QUICK_SOLVER_TOGGLES);
		Object.assign(session.snapOptionsToggles, DEFAULT_SNAP_OPTIONS_TOGGLES);
		Object.assign(session.snapping, DEFAULT_SNAPPING);
		session.showHatching = true;
	}

	const toggleSnapOption = (key: SnapOptionToggleKey) => {
		session.snapOptionsToggles[key] = !session.snapOptionsToggles[key];
	}

	const removeShapeSessionState = (uid: UID) => {
		delete session.showRotationFor[uid];
		delete session.dimensionLabelOffsets[uid];
	}

	const setSnappingEnabled = (on: boolean) => {
		session.snapping.enabled = on;
	}

	const setSnappingStep = (step: SnapStep) => {
		session.snapping.step = step;
	}

	const setShowHatching = (on: boolean) => {
		session.showHatching = on;
		markStateDirty();
	}

	return {
		markStateDirty,
		setSelectedShapeID,
		setHoveredShapeID,
		setShowRotation,
		setDimensionLabelOffset,
		clearDimensionLabelAlong,
		setCompositeLabelOffset,
		clearCompositeLabelAlong,
		toggleQuickSolver,
		resetViewToggles,
		toggleSnapOption,
		removeShapeSessionState,
		setSnappingEnabled,
		setSnappingStep,
		setShowHatching,
	};
}

export type SessionActions = ReturnType<typeof createSessionActions>;
