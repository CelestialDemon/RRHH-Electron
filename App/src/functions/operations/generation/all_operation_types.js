// all posible operation types that can be generated

export const allOperationTypes = new Set([
    'set-filter',
    'remove-filter', 
    'column-filter', 
    'set-text-content',
    'remove-text-content',
    'set-cell', 
    'callback-mutation',
    'set-style', 
    'remove-style',
    'insert-row', 
    'remove-row', 
    'load-table-from-name',
    'load-table-from-cfg',
    'load-table-from-query',
    'load-table-from-callback',
    'create-grid-from-callback',
    'upload-table', 
    'download-table',
    'toggle-class',
    'remove-class',
    'add-class',
    'set-grid-cell-value',
    'set-grid-filter',
    'clear-grid-filter'
]);


export const allMutableOperationTypes = new Set([
    'set-cell', 
    'insert-row',
    'remove-row',
    'callback-mutation'
]);


export const allMutableGridOperationTypes = new Set([
    'set-grid-cell-value'
]);


export const allGridFilterOperationTypes = new Set([
    'set-grid-filter',
    'clear-grid-filter'
]);


export const allClassOperationTypes = new Set([
    'toggle-class',
    'remove-class',
    'add-class'
]);


export const allTextContentOperationTypes = new Set([
    'set-text-content',
    'remove-text-content'
]);


export const allLoadOperationTypes = new Set([
    'load-table-from-name',
    'load-table-from-cfg',
    'load-table-from-query',
    'load-table-from-callback'
]); 


export const allStyleOperationTypes = new Set([
    'set-style',
    'remove-style'
]);

// NOTE: I could subgroup them all, but for the moment i don't find it necessary.
