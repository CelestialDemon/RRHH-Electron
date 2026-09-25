import {unwrap, unwrapSync} from "../../functions/utils.js";


/** 
 * Function to check if there are repeated values between multiple arrays.
 * @param  {...Array} arrays The arrays to check for repeated values.
 * @returns {{ok: true}| {ok: false, error: string}} Returns true if there are repeated values between the arrays, false otherwise.
 */
export function hasNotRepeatedValuesBetweenArrays(...arrays) {
    // variable to which we are adding the components are we iterate through the arrays.
    const seen = new Set();

    for (const arr of arrays) {
        const localSeen = new Set();

        for (const value of arr) {
            // Avoid counting duplicates inside the same array
            if (localSeen.has(value)) continue;
            localSeen.add(value);

            // If already seen in another array, repetition exists across arrays
            if (seen.has(value)) {
                return {ok:false, error: {message: `There are repeated fields in the passed arrays`}};
            }
        }

        for (const value of localSeen) {
            seen.add(value);
        }
    }

    return {ok: true};
}


/**
 * Function to check if all values of an array are included in another array.
 * 
 * @param {Array} sourceArray The array that contains the values to check if they are included in the target array.
 * @param {Array} targetArray The array that should contain all the values of the source array.
 * 
 * @returns {boolean} Returns true if all values of the source array are included in the target array, false otherwise.
 */
export function isSubsetOf(sourceArray, targetArray) {
  return sourceArray.every(value => targetArray.includes(value));
}; 



/**
 * Function to check if two sets have the same content.
 * (if both arrays contain the same elements, regardless of order)
 * @param {Array | Set} arr1 either an array or a set
 * @param {Array | Set} arr2 either an array or a set
 */
export function haveTheSameContent(arr1, arr2) {
    if (arr1 instanceof Set) arr1 = Array.from(arr1);
    if (arr2 instanceof Set) arr2 = Array.from(arr2);

    if (arr1.length !== arr2.length) return false;

    return isSubsetOf(arr1, arr2)
};


/**
 * Function to get the repetition sequence of values in an array.
 *
 * from [1,1,1,1, 2,2,2, 3,3,3]
 * would return [[1, 4], [2, 3], [3, 3]]
 *
 * @param {Array} arr
 * @returns {Array} Returns an array of arrays, each containing a value and its repetition count.
 */
export function getArraySequence (arr){
    if (!Array.isArray(arr)) throw new Error(`Input must be an array.`);

    if (arr.length === 0) return [];

    const sequence = [];
    let value = arr[0];
    let repetitions = 1;

    for (let position = 1; position < arr.length; position++) {
        if (arr[position] === value) {
            repetitions++;
        } else {
            sequence.push([value, repetitions]);
            value = arr[position];
            repetitions = 1;
        }
    }

    sequence.push([value, repetitions]);
    return sequence;
};

