import { reactive } from 'vue';
import { createUid } from '@/shared/utils/createUid';
import type { BarUID, FbdPoint, FbdStore, FbdStoreActions, FbdSupport, JointUID, SupportType, SupportUID } from './fbdStore.types';

/** what each support type restrains, in world axes: t = translation, r = rotation */
export const SUPPORT_TYPES = {
	pinned: { label: 'Pinned', restrains: { tx: true, ty: true, tz: true, rx: false, ry: false, rz: false } },
} as const satisfies Record<SupportType, { label: string; restrains: Record<'tx' | 'ty' | 'tz' | 'rx' | 'ry' | 'rz', boolean> }>;

/** A fresh, empty FBD store: every calculator instance has its own */
export const createFbdStore = (): FbdStore => reactive<FbdStore>({ joints: {}, bars: {}, supports: {} });

/** The support of a joint as [id, support], or null when it has none */
export function getSupportAt(store: FbdStore, point: JointUID): [SupportUID, FbdSupport] | null {
	for (const [id, support] of Object.entries(store.supports)) {
		if (support.point === point) {
			return [id, support];
		}
	}
	return null;
}

/** The ids of every bar that has the joint at either end */
export function getBarsAt(store: FbdStore, point: JointUID): BarUID[] {
	return Object.keys(store.bars).filter((id) => store.bars[id].includes(point));
}

/** The bar that connects the two joints, in either order, or null */
export function findBar(store: FbdStore, a: JointUID, b: JointUID): BarUID | null {
	for (const [id, [start, end]] of Object.entries(store.bars)) {
		if ((start === a && end === b) || (start === b && end === a)) {
			return id;
		}
	}
	return null;
}

/** The joint at exactly this point (x, y and z compared with ===), or null. For snapped points, which are exact */
export function findJointAt(store: FbdStore, point: FbdPoint): JointUID | null {
	for (const [id, joint] of Object.entries(store.joints)) {
		if (joint.x === point.x && joint.y === point.y && joint.z === point.z) {
			return id;
		}
	}
	return null;
}

const isFinitePoint = (point: FbdPoint) => Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.z);

/** The actions on `store`. They mutate it in place and never commit the history or touch the session. */
export function createFbdStoreActions(store: FbdStore): FbdStoreActions {
	const addJoint = (point: FbdPoint): JointUID => {
		if (!isFinitePoint(point)) {
			throw new Error('addJoint: the coordinates must be finite numbers');
		}
		const id = createUid();
		store.joints[id] = { x: point.x, y: point.y, z: point.z };
		return id;
	};

	const setJointPosition = (id: JointUID, point: FbdPoint) => {
		const joint = store.joints[id];
		if (!joint || !isFinitePoint(point)) {
			return;
		}
		joint.x = point.x;
		joint.y = point.y;
		joint.z = point.z;
	};

	const moveJoints = (ids: JointUID[], delta: FbdPoint) => {
		if (!isFinitePoint(delta)) {
			return;
		}
		for (const id of new Set(ids)) {
			const joint = store.joints[id];
			if (joint) {
				joint.x += delta.x;
				joint.y += delta.y;
				joint.z += delta.z;
			}
		}
	};

	const removeSupport = (id: SupportUID) => {
		delete store.supports[id];
	};

	const removeSupportAt = (point: JointUID): boolean => {
		const found = getSupportAt(store, point);
		if (!found) {
			return false;
		}
		delete store.supports[found[0]];
		return true;
	};

	const removeBar = (id: BarUID) => {
		delete store.bars[id];
	};

	const removeJoint = (id: JointUID) => {
		removeSupportAt(id);
		for (const barId of getBarsAt(store, id)) {
			delete store.bars[barId];
		}
		delete store.joints[id];
	};

	const addBar = (a: JointUID, b: JointUID): BarUID | null => {
		if (a === b || !(a in store.joints) || !(b in store.joints) || findBar(store, a, b)) {
			return null;
		}
		const id = createUid();
		store.bars[id] = [a, b];
		return id;
	};

	const setSupport = (point: JointUID, type: SupportType): SupportUID | null => {
		if (!(point in store.joints)) {
			return null;
		}
		const existing = getSupportAt(store, point);
		if (existing) {
			existing[1].type = type;
			return existing[0];
		}
		const id = createUid();
		store.supports[id] = { point, type };
		return id;
	};

	const clearAll = () => {
		for (const record of [store.supports, store.bars, store.joints] as Record<string, unknown>[]) {
			for (const key of Object.keys(record)) {
				delete record[key];
			}
		}
	};

	return { addJoint, setJointPosition, moveJoints, removeJoint, addBar, removeBar, setSupport, removeSupport, removeSupportAt, clearAll };
}
