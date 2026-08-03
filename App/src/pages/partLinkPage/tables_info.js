// object with the id's of the main tables.
export const tablesInfo = {
    mainTableId: 'MainTable',
    modTableId: 'ModTable', 
    modTableContainerId : 'containerModTable',
    modTableColumnPickerId : 'colPickeModTable', 
    mainTableColumnPickerId : 'colPickerMainTable',
    mainTableContainerId: 'mainTableContainerId',
    mainTableSiteContainerId: 'containerMainTableSite', 
    mainTableProjectContainerId: 'containerMainTableProject', 
    mainTableProjectId: 'MainTableProject', 
    mainTableSiteId: 'MainTableSite',
    mainTableSiteFilterDefatultColumn: 'MGFSite',
    mainTableProjectFilterDefaultColumn: 'ProjectCode', 
    modTableSearchFilterId: 'ModTableSearchFilter', 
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
