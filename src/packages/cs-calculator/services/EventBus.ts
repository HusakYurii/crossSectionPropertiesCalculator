import type { AppEvents } from './EventBus.types';

type Handler<P> = (...payload: P extends void ? [] : [P]) => void;

export class EventBus<E extends Record<string, unknown>> {
	private _handlers = new Map<keyof E, Set<Handler<any>>>();

	on<K extends keyof E>(event: K, handler: Handler<E[K]>): () => void {
		let set = this._handlers.get(event);
		if (!set) {
			set = new Set();
			this._handlers.set(event, set);
		}
		set.add(handler);
		return () => this.off(event, handler);
	}

	off<K extends keyof E>(event: K, handler: Handler<E[K]>): void {
		this._handlers.get(event)?.delete(handler);
	}

	emit<K extends keyof E>(event: K, ...payload: E[K] extends void ? [] : [E[K]]): void {
		// copy, so a handler that unsubscribes itself does not skip the next one
		for (const handler of [...(this._handlers.get(event) ?? [])]) {
			handler(...payload);
		}
	}
}

/** events between the components of one calculator instance that do not know each other */
export const createEventBus = () => new EventBus<AppEvents>();
