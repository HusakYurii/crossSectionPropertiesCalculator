import { Matrix4, Vector3, type Quaternion, type Vector3Like } from 'three';

const _m = new Matrix4();
const _eye = new Vector3();
const _origin = new Vector3();
const _up = new Vector3();

/**
 * the camera orientation that looks along -direction with `up` pointing up on screen; writes into out.
 * Matrix4.lookAt(eye, target, up) with eye = direction and target = origin is the camera convention Object3D.lookAt uses
 */
export function getLookQuaternion(direction: Vector3Like, up: Vector3Like, out: Quaternion): Quaternion {
	_eye.copy(direction);
	_up.copy(up);
	_m.lookAt(_eye, _origin, _up);
	return out.setFromRotationMatrix(_m);
}
