// object with the id's of the main tables. --> OBSOLETE.
export const tablesInfo = {
    mainTableId: 'deftaPartsTable',
    mainTableColumnPickerId : 'colPickerDeftaPartsTable',
    mainTableContainerId: 'deftaPartsTableContainer', 
    mainTableSearchFilterId: 'deftaPartsTableSearchFilter', 
    commitButtonId: 'deftaPartsTableCommitButton'
};

// classes that will be applied to the table.
export const cssClasses = {
    classesTable : {
        'table' : ["table", "table--striped"], 
        'thead': ["table__head"], 
        'tbody': ["table__body"]
    }, 
    classesMenu : {
        'div': ['checkbox'], 
        'label': ['col-option'], 
    }
}; 
