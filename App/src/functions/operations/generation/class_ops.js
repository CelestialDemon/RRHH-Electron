/**
 * Module for operations that add/remove classes in the DOM elements. 
 * 
 */


/**
 * Function to make the operation for a class toggling in a DOM element.
 * 
 * @param {String} groupId id of the group of operations that this operation will belong to (used for undo/redo grouped operations).
 * @param {String} opId id of the operation that we will register.
 * @param {String} elementId id of the DOM element in which we want to toggle the class.
 * @param {String} className name of the class to toggle.
 * @returns {Object|null} operation object to log or null if the parameters are not correct.
 */
export function makeToggleClassOp(groupId, opId, elementId, className) {
    
    // check the parameters of the arguments.
    if (groupId == null) return null;
    if (opId == null) return null;
    if (elementId == null) return null;
    if (className == null) return null;

    // return the object with the operation
    return {
        kind: 'toggle-class',
        elementId,
        groupId,
        opId,
        payload: {
            className
        }
    }
}


/**
 * Function to make the operation for removing a class from a DOM element.
 * 
 * @param {String} groupId id of the group of operations that this operation will belong to (used for undo/redo grouped operations).
 * @param {String} opId id of the operation that we will register.
 * @param {String} elementId id of the DOM element from which we want to remove the class.
 * @param {String} className name of the class to remove.
 * @returns {Object|null} operation object to log or null if the parameters are not correct.
 */
export function makeRemoveClassOp(groupId, opId, elementId, className) {
    // check the parameters of the arguments.
    if (groupId == null) return null;
    if (opId == null) return null;
    if (elementId == null) return null;
    if (className == null) return null;

    // return the object with the operation
    return { 
        kind: 'remove-class',
        elementId,
        groupId,
        opId,
        payload: {
            className
        }
    }
}


/**
 * Function to make the operation for adding a class to a DOM element.
 * 
 * @param {String} groupId id of the group of operations that this operation will belong to (used for undo/redo grouped operations).
 * @param {String} opId id of the operation that we will register.
 * @param {String} elementId id of the DOM element to which we want to add the class.
 * @param {String} className name of the class to add.
 * @returns {Object|null} operation object to log or null if the parameters are not correct.
 */
export function makeAddClassOp(groupId, opId, elementId, className){
    // check the parameters of the arguments.
    if (groupId == null) return null;
    if (opId == null) return null;
    if (elementId == null) return null;
    if (className == null) return null;

    // return the object with the operation
    return {
        kind: 'add-class',
        elementId,
        groupId,
        opId,
        payload: {
            className
        }
    }
}