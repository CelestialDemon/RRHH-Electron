// object with the id's of the main tables.
export const tablesInfo = {
    mainTableId: 'MainTable',
    mainTableColumnPickerId : 'colPickerMainTable',
    mainTableContainerId: 'mainTableContainerId', 
    mainTableSearchFilterId: 'MainTableSearchFilter', 
    commitButtonId: 'commitButtonId'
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
