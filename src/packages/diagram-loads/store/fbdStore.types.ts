/** a unique id (string) of one element of the diagram */
export type UID = string;
/** the id of a joint */
export type JointUID = UID;
/** the id of a bar */
export type BarUID = UID;
/** the id of a support */
export type SupportUID = UID;

/** a point in world space, in metres (WORLD_UNIT) */
export type FbdPoint = { x: number; y: number; z: number };

/** the two joints a bar connects; never the same joint twice */
export type FbdBar = [JointUID, JointUID];

/** see SUPPORT_TYPES in fbdStore.ts; one type for now */
export type SupportType = 'pinned';

/** a support attached to one joint */
export type FbdSupport = {
	/** the joint the support holds */
	point: JointUID;
	type: SupportType;
};

/** the main data of the free body diagram: saved later, and recorded by the history */
export type FbdStore = {
	joints: Record<JointUID, FbdPoint>;
	bars: Record<BarUID, FbdBar>;
	supports: Record<SupportUID, FbdSupport>;
};

/** every action on the FBD store; declared by hand, not ReturnType<...>, so the colocation lint does not flag it */
export type FbdStoreActions = {
	/** stores a copy of the point; throws on non-finite coordinates */
	addJoint: (point: FbdPoint) => JointUID;
	/** moves an existing joint in place; ignores a missing id */
	setJointPosition: (id: JointUID, point: FbdPoint) => void;
	/** moves every distinct joint once by delta */
	moveJoints: (ids: JointUID[], delta: FbdPoint) => void;
	/** removes the joint, its support and every bar that ends at it */
	removeJoint: (id: JointUID) => void;
	/** connects two joints; null (and no change) for the same joint, a missing joint or an existing pair */
	addBar: (a: JointUID, b: JointUID) => BarUID | null;
	/** removes the bar only */
	removeBar: (id: BarUID) => void;
	/** attaches or retypes the support of a joint; null when the joint is missing */
	setSupport: (point: JointUID, type: SupportType) => SupportUID | null;
	/** removes one support */
	removeSupport: (id: SupportUID) => void;
	/** removes the support of a joint; false when it has none */
	removeSupportAt: (point: JointUID) => boolean;
	/** empties joints, bars and supports in place */
	clearAll: () => void;
};
