import { ref } from 'vue';
import { copyPlainData } from '@/shared/utils/plainData';
import { captureShape, writeShape } from './shapeRecord';
import type { ShapeRecord } from './shapeRecord.types';
import type { CSCalculator } from './createCSCalculator.types';
import { getUID } from './store';

/** How far a pasted shape lands from the one it was copied from, in x and y (world units, mm). Each repeated paste steps one more */
const PASTE_OFFSET = 10;

/**
 * The clipboard lives in memory only, not in the system one. It is the one thing shared by every calculator
 * instance of the package (it is not part of an instance), and it is not cleared when another project is
 * loaded, so a shape can be copied from one cross-section and pasted into another.
 */
let clipboard: ShapeRecord | null = null;
let pasteCount = 0;

// the menu needs to know whether Paste has something to paste
export const hasClipboard = ref(false);

const getSelectedShapeUID = ({ session, store }: CSCalculator) => {
	const uid = session.currentSelectedShapeID;
	return uid && uid in store.geometry ? uid : null;
}

/** Takes a copy of the selected shape as it is now, so a later edit or delete of the original does not change it */
export const copySelectedShape = (calc: CSCalculator): boolean => {
	const uid = getSelectedShapeUID(calc);
	if (!uid) {
		return false;
	}
	clipboard = captureShape(calc, uid);
	pasteCount = 0;
	hasClipboard.value = true;
	return true;
}

/** Adds a copy of `source` moved by `step` paste offsets, selects it and makes it one undo step */
const addShapeCopy = (calc: CSCalculator, source: ShapeRecord, step: number) => {
	const { store, actions, history } = calc;
	// getUID is based on the clock, so two pastes in the same millisecond could get the same id
	let uid = getUID();
	while (uid in store.geometry) {
		uid = getUID();
	}

	// the source itself stays untouched; the mesh is shared, because it is never edited in place
	const record: ShapeRecord = { ...source, geometry: copyPlainData(source.geometry), extra: copyPlainData(source.extra) };
	const offset = step * PASTE_OFFSET;
	record.extra.name = `${record.extra.name} copy`;
	record.extra.position = {
		x: record.extra.position.x + offset,
		y: record.extra.position.y + offset,
	};
	// writeShape does not go through addGeometryData, so the alternating hatch is taken here: the copy stands out from the original
	record.geometry.hatchAngle = actions.takeNextHatchAngle(source.geometry.hatchAngle);

	// label offsets and showRotation are written here, before the commit, or the history step would miss them
	writeShape(calc, uid, record);
	// writeShape does not bump redrawId, and the canvas only builds the beam and its labels when it changes
	actions.markStateDirty();
	actions.setSelectedShapeID(uid);
	history.commit();
}

export const pasteShape = (calc: CSCalculator): boolean => {
	if (!clipboard || calc.history.isBlocked()) {
		return false;
	}
	pasteCount++;
	addShapeCopy(calc, clipboard, pasteCount);
	return true;
}

/** Copies the selected shape and pastes it in one go, leaving the clipboard as it was */
export const duplicateSelectedShape = (calc: CSCalculator): boolean => {
	const uid = getSelectedShapeUID(calc);
	if (!uid || calc.history.isBlocked()) {
		return false;
	}
	addShapeCopy(calc, captureShape(calc, uid), 1);
	return true;
}
