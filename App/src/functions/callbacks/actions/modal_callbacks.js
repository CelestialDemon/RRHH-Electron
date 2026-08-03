import { unwrap, unwrapSync} from "../../utils.js";


/**
 * Function to open a modal dialog.
 *
 * Function checks wether the modal is already displayed or not.
 * If the modal is closed, it will open it.
 * 
 * @param {MouseEvent} e Generally is the mouse event from the click. 
 * @param {String} modalId Id of the modal inside the DOM. 
 * @returns {{ok: true} | {ok: false, error: {message: String}}} standard response for sync functions.
 */
export function openModal(e, modalId){
    // helper for the fail
    const fail = (msg) => {return {ok: false, error: {message: `Error in [openModal]: ${msg?? 'Unknown error'}`}}};

    // get the event target
    e?.preventDefault();
    e?.stopPropagation();

    // validate the modalId
    if (!modalId || typeof modalId !== 'string') return fail('Invalid modal id');
    // trim for safety
    modalId = modalId.trim();
    // validate the length
    if (modalId.length === 0) return fail('Modal id cannot be empty');

    // get the HTML element from the modalId
    const modal = document.getElementById(modalId);
    // validate the modal element as an HTMLDialogElement. 
    if (!(modal instanceof HTMLDialogElement)) return fail(`Element with id ${modalId} is not a valid HTMLDialogElement`);
    
    // check if the dialog is open or not.
    const isOpen = modal.open;
    // toggle the dialog
    if (!isOpen)
    try{
        modal.showModal();
    } catch (error) {
        return {
            ok: false, 
            error: {
                message: `Error caught on [openModal]: ${error?.message ?? 'Unknown error'}`
            }
        };
    };
    
    return {ok: true};
}; 


/**
 * Function to close a modal dialog.
 *
 * Function checks wether the modal is already displayed or not.
 * If the modal is open, it will close it.
 * 
 * @param {MouseEvent} e Generally is the mouse event from the click. 
 * @param {String} modalId Id of the modal inside the DOM. 
 * @returns {{ok: true} | {ok: false, error: {message: String}}} standard response for sync functions.
 */
export function closeModal(e, modalId){
    // helper for the fail
    const fail = (msg) => {return {ok: false, error: {message: `Error in [closeModal]: ${msg?? 'Unknown error'}`}}};

    // get the event target
    e?.preventDefault();
    e?.stopPropagation();

    // validate the modalId
    if (!modalId || typeof modalId !== 'string') return fail('Invalid modal id');
    // trim for safety
    modalId = modalId.trim();
    // validate the length
    if (modalId.length === 0) return fail('Modal id cannot be empty');

    // get the HTML element from the modalId
    const modal = document.getElementById(modalId);
    // validate the modal element as an HTMLDialogElement. 
    if (!(modal instanceof HTMLDialogElement)) return fail(`Element with id ${modalId} is not a valid HTMLDialogElement`);
    
    // check if the dialog is open or not.
    const isOpen = modal.open;
    // toggle the dialog
    if (isOpen){
        try{
            modal.close();
        } catch (error) {
            return {
                ok: false, 
                error: {
                    message: `Error caught on [closeModal]: ${error?.message ?? 'Unknown error'}`
                }
            };
        };
    };

    return {ok: true};
}



/**
 * Function to close a modal dialog when the cancel button is clicked, and clean the inputs inside the modal.
 * 
 * This function is designed to be used as an event listener for the cancel button inside a modal dialog.
 * It will close the modal and clean the inputs inside it, so when the user opens it again, it will be in a clean state.
 * 
 * @param {MouseEvent} e Generally is the mouse event from the click. 
 * @returns {{ok: true} | {ok: false, error: {message: String}}} standard response for sync functions.
 */
export function onClickCancelModal(e) {
    // helper for the fail
    const fail = (msg) => ({ok: false, error: { message: `Error in [onClickCancelModal]: ${msg ?? "Unknown error"}` }});

    // stop the event propagation and prevent default behavior
    e?.preventDefault();
    e?.stopPropagation();

    // get the modal for the element that triggered the event.
    const modal = e?.target?.closest("dialog");
    if (!(modal instanceof HTMLDialogElement)) return fail("Could not find the <dialog> element");

    try {
        // Reset all form controls (input/select/textarea) inside the modal
        const form = modal.querySelector("form");
        form?.reset();

        // Close with explicit reason
        modal.close("cancel");

        return { ok: true };
    } catch (err) {
        return {
            ok: false, 
            error: {
                message: `Error caught on [onClickCancelModal]: ${err?.message ?? "Unknown error"}`
            }
        };
    }
}