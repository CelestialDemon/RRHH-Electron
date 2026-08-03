/**
 * 
 * Module with helper functions for the events.
 * 
 */


/**
 * Checks whether the provided event looks like a MouseEvent-compatible object.
 * @param {unknown} e possible event value.
 * @returns {boolean} true when e has a numeric button property.
 */
export function isMouseLikeEvent(e) {
	return !!e && typeof e === "object" && typeof e.button === "number";
}

/**
 * Checks whether a click event is a left click.
 * MouseEvent.button values: 0 left, 1 middle, 2 right.
 * @param {MouseEvent | PointerEvent | {button: number}} e click-like event.
 * @returns {boolean} true when the event is a left click.
 */
export function isLeftClick(e) {
	if (!isMouseLikeEvent(e)) return false;
	return e.button === 0;
}

/**
 * Checks whether a click event is a right click.
 * MouseEvent.button values: 0 left, 1 middle, 2 right.
 * @param {MouseEvent | PointerEvent | {button: number}} e click-like event.
 * @returns {boolean} true when the event is a right click.
 */
export function isRightClick(e) {
	if (!isMouseLikeEvent(e)) return false;
	return e.button === 2;
}

