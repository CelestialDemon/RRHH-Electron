import { createSingleFieldDoubleClickCallback } from "../../../functions/callbacks/tables/single_field_edit_callback.js";


export const onDoubleClickEmployeeCategoriesTable = createSingleFieldDoubleClickCallback({
    functionName: "onDoubleClickEmployeeCategoriesTable",
    databaseTableName: "employeeCategories",
    idColumn: "categoryId",
    editableColumn: "category",
    duplicateColumns: ["category"]
});
