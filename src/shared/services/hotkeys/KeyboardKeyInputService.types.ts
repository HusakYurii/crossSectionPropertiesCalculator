/**
 * A keyboard key, named after the key itself; what it does is up to the subscriber.
 * `Delete` also covers Backspace (the Mac keyboard has no forward Delete).
 */
export type KeyboardKey = 'Escape' | 'Delete' | 'B' | 'C' | 'D' | 'J' | 'S' | 'V' | 'Z';

/**
 * Returning `false` means "not handled": the event is left alone and the browser keeps its behaviour.
 * Anything else prevents the default.
 */
export type KeyboardKeyHandler = () => boolean | void;
