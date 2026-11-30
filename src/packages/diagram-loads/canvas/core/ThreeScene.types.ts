export type UpdateCallback = (deltaMS: number) => void;

export type Unsubscribe = () => void;

export type OnUpdate = (callback: UpdateCallback) => Unsubscribe;
