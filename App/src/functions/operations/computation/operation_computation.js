// calculate the resultant:
// 1. Style
// 2. Filter
// 3. Column-View 
// 
// From the entire Buffer Operations for a SPECIFIC Table.

// import all possible operation types.
import { allOperationTypes, allClassOperationTypes, allTextContentOperationTypes} from "../generation/all_operation_types.js";
import { getBaseId } from "../../utilities/table_data_utilities.js";
import { toArray, isString } from "../../utilities/type_utilities.js"
import { unwrapSync } from "../../utils.js";

let stylesPersonalized = [
      {
      "kind": "set-style" ,
      "target": "left",
      "tableId": "ModTable",
      "groupId": "b6842903-eaa5-404d-95dc-cf8054fad8aa",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "3",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "tableId": "ModTable",
      "groupId": "c73aded0-a026-4389-877c-9b0cf06e4a1e",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "3",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "tableId": "ModTable",
      "groupId": "c73aded0-a026-4389-877c-9b0cf06e4a1e",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "3",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "tableId": "ModTable",
      "groupId": "c73aded0-a026-4389-877c-9b0cf06e4a1e",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "3",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
      {"kind": "set-style",
      "tableId": "ModTable",
      "groupId": "5887de6e-cfb2-442b-b731-a852a81c5b4d",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "15",
        "className": "selected"
      }}, 
          {
      "kind": "remove-style",
      "tableId": "ModTable",
      "groupId": "c73aded0-a026-4389-877c-9b0cf06e4a1e",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "3",
        "className": "selected"
      }
    },
      
]; 
let setCellsPersonalized = [
      {
      "kind": "set-cell",
      "position": "left",
      "tableId": "ModTable",
      "groupId": "dfad9b35-34d5-450c-9768-5216e356f8f4",
      "payload": {
        "rowKey": "11",
        "colKey": "VehicleId",
        "oldValue": "0",
        "newValue": "70402",
        "objectColumnsValues": {
          "VehicleId": "0",
          "MGFGroup": "Renault",
          "MGFSite": "Batilly",
          "ProjectCode": "XDE",
          "Gamme": "XDEth Renault Trucks Ph1"
        }
      }
    },
        {
      "kind": "set-cell",
      "position": "left",
      "tableId": "ModTable",
      "groupId": "1b62afc7-e9e0-49ce-82d4-e74a8bf89e8d",
      "payload": {
        "rowKey": "7",
        "colKey": "VehicleId",
        "oldValue": "0",
        "newValue": "70402",
        "objectColumnsValues": {
          "VehicleId": "0",
          "MGFGroup": "Renault",
          "MGFSite": "Batilly",
          "ProjectCode": "XDE",
          "Gamme": "XDEe Renault Ph1"
        }
      }
    },
        {
      "kind": "set-cell",
      "position": "left",
      "tableId": "ModTable",
      "groupId": "1b62afc7-e9e0-49ce-82d4-e74a8bf89e8d",
      "payload": {
        "rowKey": "7",
        "colKey": "VehicleId",
        "oldValue": "70402",
        "newValue": "12",
        "objectColumnsValues": {
          "VehicleId": "0",
          "MGFGroup": "Renault",
          "MGFSite": "Batilly",
          "ProjectCode": "XDE",
          "Gamme": "XDEe Renault Ph1"
        }
      }
    },

];
let filtersPersonalized = [
  {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "02c149f6-b7fa-472c-b840-7b9f8838432a",
      "payload": {
        "field": "MGFSite",
        "value": "bursa",
        "raw": "Bursa"
      }
    },

    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "02c149f6-b7fa-472c-b840-7b9f8838432a",
      "payload": {
        "field": "ProjectCode",
        "value": "x1310",
        "raw": "X1310"
      }
    },

    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "555880d0-1c24-4159-b447-7b7c79ed523c",
      "payload": {
        "field": "MGFSite",
        "value": "bursa",
        "raw": "Bursa"
      }
    },

    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "555880d0-1c24-4159-b447-7b7c79ed523c",
      "payload": {
        "field": "ProjectCode",
        "value": "x1318",
        "raw": "X1318"
      }
    },

    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "63be62e0-a7cf-4fd3-929f-99a9f1e83bec",
      "payload": {
        "field": "MGFSite",
        "value": "bursa",
        "raw": "Bursa"
      }
    },

    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "63be62e0-a7cf-4fd3-929f-99a9f1e83bec",
      "payload": {
        "field": "ProjectCode",
        "value": "x1310",
        "raw": "X1310"
      }
    }, 
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "05e550c3-b4bf-47f7-a201-15472169b1d7",
      "payload": {
        "field": "MGFSite"
      }
    },
  
];
let op = [
    {
      "kind": "set-style" ,
      "target": "left",
      "groupId": "b6842903-eaa5-404d-95dc-cf8054fad8aa",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "3",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "c73aded0-a026-4389-877c-9b0cf06e4a1e",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "3",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "c73aded0-a026-4389-877c-9b0cf06e4a1e",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "3",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "c73aded0-a026-4389-877c-9b0cf06e4a1e",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "3",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "c73aded0-a026-4389-877c-9b0cf06e4a1e",
      "payload": {
        "field": "MGFSite",
        "value": "batilly",
        "raw": "Batilly"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "c73aded0-a026-4389-877c-9b0cf06e4a1e",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "3",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "c73aded0-a026-4389-877c-9b0cf06e4a1e",
      "payload": {
        "field": "ProjectCode",
        "value": "xdd",
        "raw": "XDD"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "c78340ae-7516-4520-bf1e-26542cf4c63f",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "2",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "c36e0aea-076d-4c83-acb9-61171df43f58",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "1",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "b5a0bf0e-c2e3-4ac0-a2eb-a07cea546266",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "1",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "b5a0bf0e-c2e3-4ac0-a2eb-a07cea546266",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "2",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "b5a0bf0e-c2e3-4ac0-a2eb-a07cea546266",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "3",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "b5a0bf0e-c2e3-4ac0-a2eb-a07cea546266",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "3",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "b5a0bf0e-c2e3-4ac0-a2eb-a07cea546266",
      "payload": {
        "field": "MGFSite"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "b5a0bf0e-c2e3-4ac0-a2eb-a07cea546266",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "3",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "b5a0bf0e-c2e3-4ac0-a2eb-a07cea546266",
      "payload": {
        "field": "ProjectCode"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "b5a0bf0e-c2e3-4ac0-a2eb-a07cea546266",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "1",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "b5a0bf0e-c2e3-4ac0-a2eb-a07cea546266",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "1",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "b5a0bf0e-c2e3-4ac0-a2eb-a07cea546266",
      "payload": {
        "field": "MGFSite",
        "value": "batilly",
        "raw": "Batilly"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "b5a0bf0e-c2e3-4ac0-a2eb-a07cea546266",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "1",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "b5a0bf0e-c2e3-4ac0-a2eb-a07cea546266",
      "payload": {
        "field": "ProjectCode",
        "value": "xdd",
        "raw": "XDD"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "b255dfb6-35d5-4c1e-ad90-f0d57dc868fb",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "1",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "b255dfb6-35d5-4c1e-ad90-f0d57dc868fb",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "1",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "b255dfb6-35d5-4c1e-ad90-f0d57dc868fb",
      "payload": {
        "field": "MGFSite"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "b255dfb6-35d5-4c1e-ad90-f0d57dc868fb",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "1",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "b255dfb6-35d5-4c1e-ad90-f0d57dc868fb",
      "payload": {
        "field": "ProjectCode"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "b255dfb6-35d5-4c1e-ad90-f0d57dc868fb",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "2",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "b255dfb6-35d5-4c1e-ad90-f0d57dc868fb",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "2",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "b255dfb6-35d5-4c1e-ad90-f0d57dc868fb",
      "payload": {
        "field": "MGFSite",
        "value": "batilly",
        "raw": "Batilly"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "b255dfb6-35d5-4c1e-ad90-f0d57dc868fb",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "2",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "b255dfb6-35d5-4c1e-ad90-f0d57dc868fb",
      "payload": {
        "field": "ProjectCode",
        "value": "xdd",
        "raw": "XDD"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "ca1550bf-5c19-43f1-9b18-cd1b6c244c8f",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "2",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "ca1550bf-5c19-43f1-9b18-cd1b6c244c8f",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "2",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "ca1550bf-5c19-43f1-9b18-cd1b6c244c8f",
      "payload": {
        "field": "MGFSite"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "ca1550bf-5c19-43f1-9b18-cd1b6c244c8f",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "2",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "ca1550bf-5c19-43f1-9b18-cd1b6c244c8f",
      "payload": {
        "field": "ProjectCode"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "ca1550bf-5c19-43f1-9b18-cd1b6c244c8f",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "3",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "ca1550bf-5c19-43f1-9b18-cd1b6c244c8f",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "3",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "ca1550bf-5c19-43f1-9b18-cd1b6c244c8f",
      "payload": {
        "field": "MGFSite",
        "value": "batilly",
        "raw": "Batilly"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "ca1550bf-5c19-43f1-9b18-cd1b6c244c8f",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "3",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "ca1550bf-5c19-43f1-9b18-cd1b6c244c8f",
      "payload": {
        "field": "ProjectCode",
        "value": "xdd",
        "raw": "XDD"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "b3f00fe1-a5ca-498d-b67b-9709aecd33b5",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "3",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "b3f00fe1-a5ca-498d-b67b-9709aecd33b5",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "3",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "b3f00fe1-a5ca-498d-b67b-9709aecd33b5",
      "payload": {
        "field": "MGFSite"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "b3f00fe1-a5ca-498d-b67b-9709aecd33b5",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "3",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "b3f00fe1-a5ca-498d-b67b-9709aecd33b5",
      "payload": {
        "field": "ProjectCode"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "b3f00fe1-a5ca-498d-b67b-9709aecd33b5",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "4",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "b3f00fe1-a5ca-498d-b67b-9709aecd33b5",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "4",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "b3f00fe1-a5ca-498d-b67b-9709aecd33b5",
      "payload": {
        "field": "MGFSite",
        "value": "batilly",
        "raw": "Batilly"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "b3f00fe1-a5ca-498d-b67b-9709aecd33b5",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "4",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "b3f00fe1-a5ca-498d-b67b-9709aecd33b5",
      "payload": {
        "field": "ProjectCode",
        "value": "xdd",
        "raw": "XDD"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "69b91fdb-4642-4476-add6-0965e7b28567",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "4",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "69b91fdb-4642-4476-add6-0965e7b28567",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "4",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "69b91fdb-4642-4476-add6-0965e7b28567",
      "payload": {
        "field": "MGFSite"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "69b91fdb-4642-4476-add6-0965e7b28567",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "4",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "69b91fdb-4642-4476-add6-0965e7b28567",
      "payload": {
        "field": "ProjectCode"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "69b91fdb-4642-4476-add6-0965e7b28567",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "3",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "69b91fdb-4642-4476-add6-0965e7b28567",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "3",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "69b91fdb-4642-4476-add6-0965e7b28567",
      "payload": {
        "field": "MGFSite",
        "value": "batilly",
        "raw": "Batilly"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "69b91fdb-4642-4476-add6-0965e7b28567",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "3",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "69b91fdb-4642-4476-add6-0965e7b28567",
      "payload": {
        "field": "ProjectCode",
        "value": "xdd",
        "raw": "XDD"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "66ee4b9f-6159-4163-9385-0571386f6336",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "3",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "66ee4b9f-6159-4163-9385-0571386f6336",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "3",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "66ee4b9f-6159-4163-9385-0571386f6336",
      "payload": {
        "field": "MGFSite"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "66ee4b9f-6159-4163-9385-0571386f6336",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "3",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "66ee4b9f-6159-4163-9385-0571386f6336",
      "payload": {
        "field": "ProjectCode"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "66ee4b9f-6159-4163-9385-0571386f6336",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "2",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "66ee4b9f-6159-4163-9385-0571386f6336",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "2",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "66ee4b9f-6159-4163-9385-0571386f6336",
      "payload": {
        "field": "MGFSite",
        "value": "batilly",
        "raw": "Batilly"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "66ee4b9f-6159-4163-9385-0571386f6336",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "2",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "66ee4b9f-6159-4163-9385-0571386f6336",
      "payload": {
        "field": "ProjectCode",
        "value": "xdd",
        "raw": "XDD"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "44333b58-c471-4747-aa1f-092ba841137f",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "3",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "d5591028-f27f-4846-8524-d3588e3e1858",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "4",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "5ba6db8f-b034-4505-bebc-0e46b0244260",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "5",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "1fcd4939-874d-4826-b1e4-1c6f46e343c3",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "6",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "1fbf927b-5461-4da5-bae0-0174cb47f013",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "7",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "c6e62e84-3bfb-4dca-9e11-3751f7892d40",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "2",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "c6e62e84-3bfb-4dca-9e11-3751f7892d40",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "2",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "c6e62e84-3bfb-4dca-9e11-3751f7892d40",
      "payload": {
        "field": "MGFSite"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "c6e62e84-3bfb-4dca-9e11-3751f7892d40",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "2",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "c6e62e84-3bfb-4dca-9e11-3751f7892d40",
      "payload": {
        "field": "ProjectCode"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "c6e62e84-3bfb-4dca-9e11-3751f7892d40",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "3",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "c6e62e84-3bfb-4dca-9e11-3751f7892d40",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "4",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "c6e62e84-3bfb-4dca-9e11-3751f7892d40",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "5",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "c6e62e84-3bfb-4dca-9e11-3751f7892d40",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "6",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "c6e62e84-3bfb-4dca-9e11-3751f7892d40",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "7",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "c6e62e84-3bfb-4dca-9e11-3751f7892d40",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "5",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "c6e62e84-3bfb-4dca-9e11-3751f7892d40",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "5",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "c6e62e84-3bfb-4dca-9e11-3751f7892d40",
      "payload": {
        "field": "MGFSite",
        "value": "batilly",
        "raw": "Batilly"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "c6e62e84-3bfb-4dca-9e11-3751f7892d40",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "5",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "c6e62e84-3bfb-4dca-9e11-3751f7892d40",
      "payload": {
        "field": "ProjectCode",
        "value": "xdd",
        "raw": "XDD"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "e1f29818-e09c-4d55-8e1d-e614c089aa26",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "5",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "e1f29818-e09c-4d55-8e1d-e614c089aa26",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "5",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "e1f29818-e09c-4d55-8e1d-e614c089aa26",
      "payload": {
        "field": "MGFSite"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "e1f29818-e09c-4d55-8e1d-e614c089aa26",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "5",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "e1f29818-e09c-4d55-8e1d-e614c089aa26",
      "payload": {
        "field": "ProjectCode"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "e1f29818-e09c-4d55-8e1d-e614c089aa26",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "13",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "e1f29818-e09c-4d55-8e1d-e614c089aa26",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "13",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "e1f29818-e09c-4d55-8e1d-e614c089aa26",
      "payload": {
        "field": "MGFSite",
        "value": "bursa",
        "raw": "Bursa"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "e1f29818-e09c-4d55-8e1d-e614c089aa26",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "13",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "e1f29818-e09c-4d55-8e1d-e614c089aa26",
      "payload": {
        "field": "ProjectCode",
        "value": "x1310",
        "raw": "X1310"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "6e48fc48-6fd1-4324-b069-9adebe7c0dec",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "13",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "6e48fc48-6fd1-4324-b069-9adebe7c0dec",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "13",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "6e48fc48-6fd1-4324-b069-9adebe7c0dec",
      "payload": {
        "field": "MGFSite"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "6e48fc48-6fd1-4324-b069-9adebe7c0dec",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "13",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "6e48fc48-6fd1-4324-b069-9adebe7c0dec",
      "payload": {
        "field": "ProjectCode"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "6e48fc48-6fd1-4324-b069-9adebe7c0dec",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "13",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "6e48fc48-6fd1-4324-b069-9adebe7c0dec",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "13",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "6e48fc48-6fd1-4324-b069-9adebe7c0dec",
      "payload": {
        "field": "MGFSite",
        "value": "bursa",
        "raw": "Bursa"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "6e48fc48-6fd1-4324-b069-9adebe7c0dec",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "13",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "6e48fc48-6fd1-4324-b069-9adebe7c0dec",
      "payload": {
        "field": "ProjectCode",
        "value": "x1310",
        "raw": "X1310"
      }
    },
    {
      "kind": "set-cell",
      "position": "left",
      "tableId": "ModTable",
      "groupId": "8a304f1d-dae1-432e-a64d-08b8d1b3bef7",
      "payload": {
        "rowKey": "13",
        "colKey": "VehicleId",
        "oldValue": "0",
        "newValue": "70156"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "4ba22238-9742-4f8e-8a28-f6a01aa3967f",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "13",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "4ba22238-9742-4f8e-8a28-f6a01aa3967f",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "13",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "4ba22238-9742-4f8e-8a28-f6a01aa3967f",
      "payload": {
        "field": "MGFSite"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "4ba22238-9742-4f8e-8a28-f6a01aa3967f",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "13",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "4ba22238-9742-4f8e-8a28-f6a01aa3967f",
      "payload": {
        "field": "ProjectCode"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "4ba22238-9742-4f8e-8a28-f6a01aa3967f",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "14",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "4ba22238-9742-4f8e-8a28-f6a01aa3967f",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "14",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "4ba22238-9742-4f8e-8a28-f6a01aa3967f",
      "payload": {
        "field": "MGFSite",
        "value": "bursa",
        "raw": "Bursa"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "4ba22238-9742-4f8e-8a28-f6a01aa3967f",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "14",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "4ba22238-9742-4f8e-8a28-f6a01aa3967f",
      "payload": {
        "field": "ProjectCode",
        "value": "x1312",
        "raw": "X1312"
      }
    },
    {
      "kind": "set-style",
      "target": "right",
      "groupId": "150484b1-c057-40eb-96f2-1025584b165b",
      "payload": {
        "scope": "row",
        "tableId": "MainTableProject",
        "rowKey": "0",
        "className": "selected"
      }
    },
    {
      "kind": "set-cell",
      "position": "left",
      "tableId": "ModTable",
      "groupId": "bd688452-bbb5-4342-9e78-face611a36fd",
      "payload": {
        "rowKey": "14",
        "colKey": "VehicleId",
        "oldValue": "0",
        "newValue": "70156"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "095ea9ea-dbf0-4588-b969-4c1baca8f466",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "14",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "095ea9ea-dbf0-4588-b969-4c1baca8f466",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "14",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "095ea9ea-dbf0-4588-b969-4c1baca8f466",
      "payload": {
        "field": "MGFSite"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "095ea9ea-dbf0-4588-b969-4c1baca8f466",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "14",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "095ea9ea-dbf0-4588-b969-4c1baca8f466",
      "payload": {
        "field": "ProjectCode"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "095ea9ea-dbf0-4588-b969-4c1baca8f466",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "15",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "095ea9ea-dbf0-4588-b969-4c1baca8f466",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "095ea9ea-dbf0-4588-b969-4c1baca8f466",
      "payload": {
        "field": "MGFSite",
        "value": "bursa",
        "raw": "Bursa"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "095ea9ea-dbf0-4588-b969-4c1baca8f466",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "095ea9ea-dbf0-4588-b969-4c1baca8f466",
      "payload": {
        "field": "ProjectCode",
        "value": "x1318",
        "raw": "X1318"
      }
    },
    {
      "kind": "set-cell",
      "position": "left",
      "tableId": "ModTable",
      "groupId": "0787e22d-3e60-44e0-82de-2b50af8e1725",
      "payload": {
        "rowKey": "15",
        "colKey": "VehicleId",
        "oldValue": "0",
        "newValue": "70156"
      }
    },
    {
      "kind": "remove-style",
      "target": "right",
      "groupId": "46ac2df6-18b4-4c8a-a83d-a203fe6b736e",
      "payload": {
        "scope": "row",
        "tableId": "MainTableProject",
        "rowKey": "0",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "e6a30aaa-811a-4d7e-92b3-36e9376aa6d6",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "15",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "e6a30aaa-811a-4d7e-92b3-36e9376aa6d6",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "e6a30aaa-811a-4d7e-92b3-36e9376aa6d6",
      "payload": {
        "field": "MGFSite"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "e6a30aaa-811a-4d7e-92b3-36e9376aa6d6",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "e6a30aaa-811a-4d7e-92b3-36e9376aa6d6",
      "payload": {
        "field": "ProjectCode"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "e6a30aaa-811a-4d7e-92b3-36e9376aa6d6",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "15",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "e6a30aaa-811a-4d7e-92b3-36e9376aa6d6",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "e6a30aaa-811a-4d7e-92b3-36e9376aa6d6",
      "payload": {
        "field": "MGFSite",
        "value": "bursa",
        "raw": "Bursa"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "e6a30aaa-811a-4d7e-92b3-36e9376aa6d6",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "e6a30aaa-811a-4d7e-92b3-36e9376aa6d6",
      "payload": {
        "field": "ProjectCode",
        "value": "x1318",
        "raw": "X1318"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "928cbcfe-323a-4965-b965-5e2c85962da6",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "15",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "928cbcfe-323a-4965-b965-5e2c85962da6",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "928cbcfe-323a-4965-b965-5e2c85962da6",
      "payload": {
        "field": "MGFSite"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "928cbcfe-323a-4965-b965-5e2c85962da6",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "928cbcfe-323a-4965-b965-5e2c85962da6",
      "payload": {
        "field": "ProjectCode"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "928cbcfe-323a-4965-b965-5e2c85962da6",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "15",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "928cbcfe-323a-4965-b965-5e2c85962da6",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "928cbcfe-323a-4965-b965-5e2c85962da6",
      "payload": {
        "field": "MGFSite",
        "value": "bursa",
        "raw": "Bursa"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "928cbcfe-323a-4965-b965-5e2c85962da6",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "928cbcfe-323a-4965-b965-5e2c85962da6",
      "payload": {
        "field": "ProjectCode",
        "value": "x1318",
        "raw": "X1318"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "fb81d524-39ed-4488-b51c-a427987f91de",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "15",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "fb81d524-39ed-4488-b51c-a427987f91de",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "fb81d524-39ed-4488-b51c-a427987f91de",
      "payload": {
        "field": "MGFSite"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "fb81d524-39ed-4488-b51c-a427987f91de",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "fb81d524-39ed-4488-b51c-a427987f91de",
      "payload": {
        "field": "ProjectCode"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "fb81d524-39ed-4488-b51c-a427987f91de",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "15",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "fb81d524-39ed-4488-b51c-a427987f91de",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "fb81d524-39ed-4488-b51c-a427987f91de",
      "payload": {
        "field": "MGFSite",
        "value": "bursa",
        "raw": "Bursa"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "fb81d524-39ed-4488-b51c-a427987f91de",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "fb81d524-39ed-4488-b51c-a427987f91de",
      "payload": {
        "field": "ProjectCode",
        "value": "x1318",
        "raw": "X1318"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "4ff46a75-4400-4b60-9b77-4decc77eb16c",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "15",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "4ff46a75-4400-4b60-9b77-4decc77eb16c",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "4ff46a75-4400-4b60-9b77-4decc77eb16c",
      "payload": {
        "field": "MGFSite"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "4ff46a75-4400-4b60-9b77-4decc77eb16c",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "4ff46a75-4400-4b60-9b77-4decc77eb16c",
      "payload": {
        "field": "ProjectCode"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "4ff46a75-4400-4b60-9b77-4decc77eb16c",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "15",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "4ff46a75-4400-4b60-9b77-4decc77eb16c",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "4ff46a75-4400-4b60-9b77-4decc77eb16c",
      "payload": {
        "field": "MGFSite",
        "value": "bursa",
        "raw": "Bursa"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "4ff46a75-4400-4b60-9b77-4decc77eb16c",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "4ff46a75-4400-4b60-9b77-4decc77eb16c",
      "payload": {
        "field": "ProjectCode",
        "value": "x1318",
        "raw": "X1318"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "5887de6e-cfb2-442b-b731-a852a81c5b4d",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "15",
        "className": "selected"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "5887de6e-cfb2-442b-b731-a852a81c5b4d",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "5887de6e-cfb2-442b-b731-a852a81c5b4d",
      "payload": {
        "field": "MGFSite"
      }
    },
    {
      "kind": "remove-style",
      "target": "left",
      "groupId": "5887de6e-cfb2-442b-b731-a852a81c5b4d",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "remove-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "5887de6e-cfb2-442b-b731-a852a81c5b4d",
      "payload": {
        "field": "ProjectCode"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "5887de6e-cfb2-442b-b731-a852a81c5b4d",
      "payload": {
        "scope": "row",
        "tableId": "ModTable",
        "rowKey": "15",
        "className": "selected"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "5887de6e-cfb2-442b-b731-a852a81c5b4d",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "MGFSite",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableSite",
      "groupId": "5887de6e-cfb2-442b-b731-a852a81c5b4d",
      "payload": {
        "field": "MGFSite",
        "value": "bursa",
        "raw": "Bursa"
      }
    },
    {
      "kind": "set-style",
      "target": "left",
      "groupId": "5887de6e-cfb2-442b-b731-a852a81c5b4d",
      "payload": {
        "scope": "cell",
        "tableId": "ModTable",
        "rowKey": "15",
        "colKey": "ProjectCode",
        "className": "selected"
      }
    },
    {
      "kind": "set-filter",
      "position": "right",
      "tableId": "MainTableProject",
      "groupId": "5887de6e-cfb2-442b-b731-a852a81c5b4d",
      "payload": {
        "field": "ProjectCode",
        "value": "x1318",
        "raw": "X1318"
      }
    }
];


/**
 * Function to get the last view of the columns.
 * @param {Array[object]} operationBuffer array with all of the operations to compute.
 * @param {string} targetTableId id of the table, we need it to filter the operations.
 * @returns 
 */
export function computeColumnViews(operationBuffer, targetTableId){
  // check for the operationBuffer.
  if (!Array.isArray(operationBuffer)) return {ok: false, error: {message: `Error in [computeColumnsViews]: operationBuffer should be an array of operations.`}}; 

  // check for tableId.
  if(!targetTableId || typeof targetTableId !== "string") return {ok:false, error: {message: `Error in [computeColumnsViews]: targetTableId must be a string.`}};
  if(targetTableId.length === 0) return {ok: false, error: {message: `Error in [computeColumnsViews]: tableId should have a length greater than 0.`}};

  // filter operation to get the ones that mutate the table.
  const operations = operationBuffer.filter(x=> x.kind === 'column-filter' && x.tableId === targetTableId); 

  // if no operations, just return an empty-array so that applyColumnViews can handle it well.
  if (operations.length === 0) return {ok: true, data: []};

  const lastOp = operations[operations.length - 1];

  // IMPORTANT: pick the right key name
  const visibleCols = lastOp?.payload?.visibleCols;

  return { ok:true, data: Array.isArray(visibleCols) ? visibleCols : [] };
}



/**
 * Compute the final row and cell styles for a table from a list of style operations.
 *
 * @param {Array<object>} operationBuffer - All logged operations.
 * @param {string} targetTableId - Id of the table whose styles we want.
 * @returns {{ok: true, data: { rowStyles: object, cellStyles: object }} 
 *          | {ok: false, error: {message: string}}}
 */
export function computeStyles(operationBuffer, targetTableId) {
  // validate operationBuffer
  if (!Array.isArray(operationBuffer)) return {ok: false, error: {message: "Error in [computeStyles]: operationBuffer should be an array of operations."}};

  // validate tableId
  if (!targetTableId || typeof targetTableId !== "string") return { ok: false, error: { message: "Error in [computeStyles]: targetTableId must be a string."}};
  if (targetTableId.length === 0) return { ok: false, error: { message: "Error in [computeStyles]: targetTableId must be a non-empty string."}};

  // filter only style operations for this table
  const operations = operationBuffer.filter((x) => (x.kind === "set-style" || x.kind === "remove-style") && x.tableId === targetTableId);

  const cellStyles = {}; // { [rowKey]: { [colKey]: className | null } }
  const rowStyles = {};  // { [rowKey]: className | null }

  // iterate over the operations.
  for (const op of operations) {
    const payload = op.payload || {};
    const { scope, rowKey, colKey, className } = payload;

    // if the scope is the cell, then we start to insert the style conditions on the cell object style object{row1: {column: filter value}, ...} like this more or less.
    if (scope === "cell") {
      // rowKey can be 0 for the first Tabulator row, so only null/undefined
      // means "missing". A generic falsy check would skip the first row.
      if (rowKey == null || !colKey) continue;

      if (!cellStyles[rowKey]) cellStyles[rowKey] = {};
      
      // if we set style, we add the class to the object position where is belongs -> object.row.column = className.
      if (op.kind === "set-style") {
        cellStyles[rowKey][colKey] = className;
      // if we remove the style, we assign the class null to it.
      } else if (op.kind === "remove-style") {
        delete cellStyles[rowKey];// or delete cellStyles[rowKey][colKey];
      }

    // if the scope is a row, then we start to insert the style conditions on the row object like {rowx: className}, the object itself is much easier.
    } else if (scope === "row") {
      // rowKey can be 0 for the first Tabulator row, so only null/undefined
      // means "missing". A generic falsy check would skip the first row.
      if (rowKey == null) continue;
      // we set the style directly like object.row = className.
      if (op.kind === "set-style") {
        rowStyles[rowKey] = className;

      // we remove the style like object.row = null, just no class.
      } else if (op.kind === "remove-style") {
        delete rowStyles[rowKey]; // or delete rowStyles[rowKey];
      }
    
    // otherwise, it is not contempled and we don't want to deal with it.
    } else {
      // unknown scope -> ignore
      continue;
    }
  }

  return { ok: true, data: [rowStyles, cellStyles] };
}


/**
 * Compute the final direct cell mutations for a grid.
 *
 * Operations are processed in buffer order. When more than one operation
 * targets the same row and column, the latest operation replaces the earlier
 * value.
 *
 * @param {Array<object>} operationBuffer All logged operations.
 * @param {string} targetGridId Id of the grid whose mutations we want.
 * @returns {{ok: true, data: Object<string, Object<string, any>>}
 *          | {ok: false, error: {message: string}}}
 */
export function computeGridCellValueSet(operationBuffer, targetGridId) {
  const fail = (message) => ({
    ok: false,
    error: {
      message: `Error in [computeGridCellValueSet]: ${message ?? 'Unknown error.'}`
    }
  });

  if (!Array.isArray(operationBuffer)) {
    return fail('operationBuffer must be an array of operations.');
  }
  if (typeof targetGridId !== 'string' || targetGridId.trim().length === 0) {
    return fail('targetGridId must be a non-empty string.');
  }

  targetGridId = targetGridId.trim();
  const mutationsByRow = new Map();

  for (const operation of operationBuffer) {
    if (!operation || typeof operation !== 'object' || Array.isArray(operation)) continue;
    if (operation.kind !== 'set-grid-cell-value') continue;

    if (typeof operation.gridId !== 'string' || operation.gridId.trim().length === 0) {
      return fail('operation.gridId must be a non-empty string.');
    }
    if (operation.gridId.trim() !== targetGridId) continue;

    const payload = operation.payload;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return fail('operation payload must be an object.');
    }

    const {rowKey, colKey, newValue} = payload;
    if (typeof rowKey !== 'string' || rowKey.trim().length === 0) {
      return fail('payload.rowKey must be a non-empty string.');
    }
    if (typeof colKey !== 'string' || colKey.trim().length === 0) {
      return fail('payload.colKey must be a non-empty string.');
    }
    if (newValue === undefined) {
      return fail('payload.newValue must be defined.');
    }

    const normalizedRowKey = rowKey.trim();
    const normalizedColKey = colKey.trim();
    if (!mutationsByRow.has(normalizedRowKey)) mutationsByRow.set(normalizedRowKey, new Map());
    mutationsByRow.get(normalizedRowKey).set(normalizedColKey, newValue);
  }

  const mutations = Object.fromEntries(
    [...mutationsByRow].map(([rowKey, columnMutations]) => [
      rowKey,
      Object.fromEntries(columnMutations)
    ])
  );

  return {ok: true, data: mutations};
};


/**
 * Compute the cell values needed to restore a grid.
 *
 * Operations are processed from the end of the buffer to the beginning and
 * their old values are collected. When more than one operation targets the
 * same row and column, the earliest operation's old value is the final value.
 *
 * @param {Array<object>} operationBuffer All logged operations.
 * @param {string} targetGridId Id of the grid whose mutations we want to undo.
 * @returns {{ok: true, data: Object<string, Object<string, any>>}
 *          | {ok: false, error: {message: string}}}
 */
export function computeInverseGridCellValueSet(operationBuffer, targetGridId) {
  const fail = (message) => ({
    ok: false,
    error: {
      message: `Error in [computeInverseGridCellValueSet]: ${message ?? 'Unknown error.'}`
    }
  });

  if (!Array.isArray(operationBuffer)) {
    return fail('operationBuffer must be an array of operations.');
  }
  if (typeof targetGridId !== 'string' || targetGridId.trim().length === 0) {
    return fail('targetGridId must be a non-empty string.');
  }

  targetGridId = targetGridId.trim();
  const mutationsByRow = new Map();

  for (let index = operationBuffer.length - 1; index >= 0; index -= 1) {
    const operation = operationBuffer[index];
    if (!operation || typeof operation !== 'object' || Array.isArray(operation)) continue;
    if (operation.kind !== 'set-grid-cell-value') continue;

    if (typeof operation.gridId !== 'string' || operation.gridId.trim().length === 0) {
      return fail('operation.gridId must be a non-empty string.');
    }
    if (operation.gridId.trim() !== targetGridId) continue;

    const payload = operation.payload;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return fail('operation payload must be an object.');
    }

    const {rowKey, colKey, oldValue} = payload;
    if (typeof rowKey !== 'string' || rowKey.trim().length === 0) {
      return fail('payload.rowKey must be a non-empty string.');
    }
    if (typeof colKey !== 'string' || colKey.trim().length === 0) {
      return fail('payload.colKey must be a non-empty string.');
    }
    if (oldValue === undefined) {
      return fail('payload.oldValue must be defined.');
    }

    const normalizedRowKey = rowKey.trim();
    const normalizedColKey = colKey.trim();
    if (!mutationsByRow.has(normalizedRowKey)) mutationsByRow.set(normalizedRowKey, new Map());
    mutationsByRow.get(normalizedRowKey).set(normalizedColKey, oldValue);
  }

  const mutations = Object.fromEntries(
    [...mutationsByRow].map(([rowKey, columnMutations]) => [
      rowKey,
      Object.fromEntries(columnMutations)
    ])
  );

  return {ok: true, data: mutations};
};


/** 
 * Function to compute the filters, set-filter and remove-filter operations. 
 * Generates an object that will carry the columname and the value we will filter by. 
 * @param {Array[object]} operationBuffer Buffer with all the logged operations
 * @param {string} targetTableId Id of the table we want to get the operations from
 *
 * 
 * @returns {{ok: true, data: Object} || {ok: false, error: {message: String}}} standard response format.
 */
export function computeFilters(operationBuffer, targetTableId){
  // helper function for the failing 
  const fail = (msg) => ({ok: false, error: {message: `Error in [computeFilters]: ${msg ?? "Unknown error."}`}});

  // validate operationBuffer
  if (!Array.isArray(operationBuffer)) {return fail("operationBuffer should be an array of operations.");};

  // validate tableId
  if (!targetTableId || typeof targetTableId !== "string" || targetTableId.length === 0) { return fail("tableId must be a non-empty string.");};

  // filter the operations to get the filter
  let operations = operationBuffer.filter((x) => (x.kind === 'set-filter' || x.kind === 'remove-filter') && x.tableId === targetTableId); 

  // filter variable object to store the filters
  let filters = {};

  // iterate over the object. 
  for (const op of operations) {
    const { field } = op.payload ?? {};
    if (!field) continue;

    if (op.kind.trim() === "set-filter") {
      const { value, raw } = op.payload;

      if (value == null || raw == null) continue;   // allow "", 0 if needed
      filters[field] = value;

    } else if (op.kind.trim() === "remove-filter") {
      delete filters[field];
    }
  }

  // return the ok statement with the computed filters.
  return {ok: true, data: filters};

}


/**
 * Function to compute the filters for a specific grid based on the logged operations.
 *
 * Returns the last set-grid-filter or clear-grid-filter operation for a grid,
 * because each operation replaces the grid's previous filter state.
 *
 *
 * @param {Array[object]} operationBuffer Buffer with all the logged operations
 * @param {string} targetGridId Id of the grid we want to get the operations from
 * @returns {{ok: true, data: Object} || {ok: false, error: {message: String}}} standard response format.
 */
export function computeGridFilters(operationBuffer, targetGridId){
  const functionName = "computeGridFilters";
  const fail = (message) => ({
    ok: false,
    error: {message: `Error in [${functionName}]: ${message ?? "Unknown error."}`}
  });

  if (!Array.isArray(operationBuffer)) return fail("operationBuffer should be an array of operations.");
  if (typeof targetGridId !== "string" || targetGridId.trim().length === 0) {
    return fail("targetGridId must be a non-empty string.");
  }

  targetGridId = targetGridId.trim();
  let lastOperation;

  for (const operation of operationBuffer) {
    if (!operation || typeof operation !== "object" || Array.isArray(operation)) continue;
    if (operation.kind !== 'set-grid-filter' && operation.kind !== 'clear-grid-filter') continue;

    if (typeof operation.gridId !== "string" || operation.gridId.trim().length === 0) {
      return fail("operation.gridId must be a non-empty string.");
    }
    if (operation.gridId.trim() !== targetGridId) continue;

    if (operation.kind === 'set-grid-filter') {
      const payload = operation.payload;
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        return fail("set-grid-filter operation payload must be an object.");
      }
      if (typeof payload.includeFields !== "boolean") {
        return fail("payload.includeFields must be a boolean.");
      }

      const instructions = payload.filterInstructions;
      if (!instructions || typeof instructions !== "object" || Array.isArray(instructions)) {
        return fail("payload.filterInstructions must be an object.");
      }

      const instructionEntries = Object.entries(instructions);
      if (instructionEntries.length === 0) {
        return fail("payload.filterInstructions must contain at least one field.");
      }
      for (const [field, values] of instructionEntries) {
        if (field.trim().length === 0) {
          return fail("Every filter instruction field must be a non-empty string.");
        }
        if (!(values instanceof Set)) {
          return fail(`Filter instruction for field "${field}" must be a Set.`);
        }
      }
    }

    lastOperation = operation;
  }

  return {ok: true, data: lastOperation};

}


/**
 * Function to compute values from set-text-content and remove-text-content operations.
 * Generates the last available value for a specific elementId and returns it.
 * 
 * @param {Array[object]} operationBuffer Buffer with all the logged operations
 * @param {string} elementId Id of the element we want to get the operations from
 * @returns {{ok: true, data: String|Number|Boolean} || {ok: false, error: {message: String}}} standard response format.
 * 
 */
export function computeTextContent(operationBuffer, elementId) {

  // helper function for the failing 
  const fail = (msg) => ({ ok: false, error: { message: `Error in [computeTextContent]: ${msg?? 'Unknown Error.'}` } });

  // check the input args
  if (!Array.isArray(operationBuffer)) return fail("operationBuffer should be an array of operations.");

  // check the elementId
  if (!elementId || typeof elementId !== "string") return fail("elementId must be a non-empty string.");
  // trim for safety
  elementId = elementId.trim();
  // check for the length of the string
  if (elementId.length === 0) return fail("elementId must be a non-empty string.");

  // filter the operations by kind and elementId
  const filteredBuffer = operationBuffer.filter(x=> x && typeof x === "object" && allTextContentOperationTypes.has(x.kind) && x.elementId === elementId);

  // set a lastValue variable.
  let lastValue = '';
  // iterate over the filteredBuffer to get the last value
  for (const op of filteredBuffer) {
    if (op.kind === "set-text-content") {
      lastValue = op.payload?.value ?? '';
    } else if (op.kind === "remove-text-content") {
      lastValue = '';
    }
  }

  // return the last value
  return {ok: true, data: lastValue};
}


/**
 * Function to compute classNames from add-class, remove-class and toggle-class operations.
 * Function gets all the logs from the operation buffer for a specific elementId and computes the final classNames for that element.
 * 
 * @param {object[]} operationBuffer array that contains the operations to filter and compute. (comming from tablesStates.op)
 * @param {string} elementId Id of the element we want to get the operations from
 * 
 * @returns {{ok: true, data: Array[String]} || {ok: false, error: {message: String}}} standard response format.
 */
export function computeClassNames(operationBuffer, elementId, elementClasses = [], elementClassesFromOps = []){
  // helper in case of failure
  const fail = (msg) => ({ok: false, error: {message: `Error in [computeClassNames]: ${msg ?? "Unknown error."}`}});

  // check the input args
  if (!Array.isArray(operationBuffer)) return fail("operationBuffer should be an array of operations.");
  if (!isString(elementId)) return fail("elementId must be a non-empty string.");

  // guard and normalize inputs for classes (supports arrays, sets and iterables).
  elementId = elementId.trim();
  if (elementId.length === 0) return fail("elementId must be a non-empty string.");

  elementClasses = toArray(elementClasses)
    .filter(x => isString(x))
    .map(x => x.trim())
    .filter(x => x.length > 0);

  elementClassesFromOps = toArray(elementClassesFromOps)
    .filter(x => isString(x))
    .map(x => x.trim())
    .filter(x => x.length > 0);

  const elementClassesFromOpsSet = new Set(elementClassesFromOps);

  // get the uncommon classes (classes that were initially assinged to an element and that are not treated by operations (generally format operations for styles)).
  const uncommonClasses = [...new Set(elementClasses.filter(x => !elementClassesFromOpsSet.has(x)))];

  // filter valid operations
  const filteredBuffer = operationBuffer.filter(x=> x && typeof x === "object" && allClassOperationTypes.has(x.kind) && x.elementId === elementId); 

  // define a className variable  
  let classNames = new Set([]);

  // iterate over the filteredBuffer to get the last classNames
  for (const op of filteredBuffer) {
    // de-structure the operation 
    const kind = op.kind;
    const payload = op.payload || {};
    let className = payload.className;

    // validate the elements of the operation
    if (!isString(className)) return fail("Invalid className in operation payload.");
    // validate the kind (usually there is no need cause is checked over a set imported from the module all_operation_types.js
    if (!isString(kind)) return fail(`Invalid kind in operation payload '${kind}'.`);

    // trim the className for safety
    className = className.trim();

    // validate the length -> if no length, there is just no class to toggle.
    if (className.length === 0) continue;

    // switch the operation
    switch (kind) {
      // add classes
      case "add-class":
        classNames.add(className);
        break;
      // remove classes
      case "remove-class":
        classNames.delete(className);
        break;
      // toggle classes
      case "toggle-class": 
        if (classNames.has(className)) {
          classNames.delete(className);
        } else {
          classNames.add(className);
        }
        break;
      // uncovered operation, just ignore it.
      default:
        break; 
    };
  }

  // return the classNames as an array
  return {ok: true, data: [...uncommonClasses, ...Array.from(classNames)]};  
};


/**
 * Function to compute the loading operations
 * Functions gets the last available loading operation.
 * 
 * @param {Array[object]} operationBuffer Buffer with all the logged operations
 * @param {string} targetTableId Id of the table we want to get the operations from
 * @returns 
 */
export function computeLoadings(operationBuffer, targetTableId) {
  
  // check operationBuffer 
  if (!Array.isArray(operationBuffer)) {
    return { ok: false, error: { message: "Error in [computeLoadings]: operationBuffer should be an array of operations." } };
  }

  // check the targetTableId
  if (typeof targetTableId !== "string" || targetTableId.length === 0) {
    return { ok: false, error: { message: "Error in [computeLoadings]: targetTableId must be a non-empty string." } };
  }

  // trim targetTableId just in case
  targetTableId = targetTableId.trim();

  // get the operations from a filtering
  const operations = operationBuffer.filter(
    (x) => x && typeof x === "object" && x.kind === "load-table" && x.tableId === targetTableId
  );

  // check if the length of the operations is 0, in this case just return an empty object {}
  if (operations.length === 0) {
    return { ok: true, data: {}}; 
  }

  // otherwise get the last operation
  const lastOperation = operations[operations.length - 1];

  // return the last operation
  return { ok: true, data: lastOperation };
}



/**
 * Functions checks if the operation is valid in the imported allOperationTypes array.
 * Function also check if 'op' is string type.
 * 
 * @param {string} op operation registered in an operation register generation.
 * @returns {boolean} true/false, wheter it is contained or not. 
 */
function isValidOp(op) {
  return typeof op === "string" && allOperationTypes.has(op);
}



/**
 * 
 * Function to suppress a specific operation for a specific tableId. 
 * Function gets the groupId of every operation of type 'op' and where tableId is equal to 'targetTableId'.
 * Function suppresses all the operations that have those specific groupId.
 * 
 * NOTE: This function mutates `operationBuffer` in-place.
 * 
 * @param {Array[object]} operationBuffer Buffer with all the logged operations
 * @param {string} targetTableId Id of the table we want to get the operations from
 * @param {string} op type of operation that we want to suppress
 * @returns Mutates the operationBuffer
 */
export function removeOpTypeForTableId(targetTableId, operationBuffer, op){

  // check types
  // validate operationBuffer
  if (!Array.isArray(operationBuffer)) return {ok: false, error: {message: "Error in [removeOpTypeForTableId]: operationBuffer should be an array of operations."}};

  // validate tableId
  if (!targetTableId || typeof targetTableId !== "string") return { ok: false, error: { message: "Error in [removeOpTypeForTableId]: targetTableId must be a string."}};
  if (targetTableId.length === 0) return { ok: false, error: { message: "Error in [removeOpTypeForTableId]: targetTableId must be a non-empty string."}};

  // check if the operation is valid
  if (!isValidOp(op)) {
    return { ok: false, error: { message: `Error in [removeOpTypeForTableId]: invalid op "${op}".` } };
  }

  // get table Id from the body of the operation or from the payload if it is not in the body
  const getTableId = (x) => x?.tableId ?? x?.payload?.tableId;

  // filter the operations to get the correct groupId's
  const groupIdsForSuppress = operationBuffer
    .filter(x => getTableId(x) === targetTableId && x?.kind === op)
    .map(x => x?.groupId)
    .filter(gid => typeof gid === "string" && gid.length > 0);

  // if no oeprations to suppress, just return ok
  if (groupIdsForSuppress.length === 0) return {ok: true};
  
  // make a set from the array of suppressing groupIds
  const suppressSet = new Set(groupIdsForSuppress);

  // get the operations with the groupId's that we want to remove
  const filtered = operationBuffer.filter(
    x => !suppressSet.has(x.groupId)
  );

  // mutate tablesStates
  operationBuffer.length = 0;
  operationBuffer.push(...filtered);

  return {ok: true};
}



/**
 * 
 * Function to suppress all operations related to a tableId 
 * Function gets the groupId of all the operations that have 'targetTableId' as tableId,
 * either in the body of the operation or in the payload.
 * Function suppresses those specific operations from tablesStates.ops
 * 
 * NOTE: This function mutates `operationBuffer` in-place.
 * 
 * @param {Array[object]} operationBuffer Buffer with all the logged operations
 * @param {string} targetTableId Id of the table we want to get the operations from
 * @returns Mutates the operationBuffer
 */
export function removeAllOpsForTableId(targetTableId, operationBuffer){
  // check types
  // validate operationBuffer
  if (!Array.isArray(operationBuffer)) return {ok: false, error: {message: "Error in [removeAllOpsForTableId]: operationBuffer should be an array of operations."}};

  // validate tableId
  if (!targetTableId || typeof targetTableId !== "string") return { ok: false, error: { message: "Error in [removeAllOpsForTableId]: targetTableId must be a string."}};
  if (targetTableId.length === 0) return { ok: false, error: { message: "Error in [removeAllOpsForTableId]: targetTableId must be a non-empty string."}};

  // get table Id from the body of the operation or from the payload if it is not in the body
  const getTableId = (x) => x?.tableId ?? x?.payload?.tableId;

  // filter the operations to get the correct groupId's
  const groupIdsForSuppress = operationBuffer
    .filter(x => getTableId(x) === targetTableId)
    .map(x => x?.groupId)
    .filter(gid => typeof gid === "string" && gid.length > 0);

  // if no oeprations to suppress, just return ok
  if (groupIdsForSuppress.length === 0) return {ok: true};
  
  // make a set from the array of suppressing groupIds
  const suppressSet = new Set(groupIdsForSuppress);

  // get the operations with the groupId's that we want to remove
  const filtered = operationBuffer.filter(
    x => !suppressSet.has(x?.groupId)
  );

  // mutate tablesStates
  operationBuffer.length = 0;
  operationBuffer.push(...filtered);

  return {ok: true};

}

/**
 * Function to get the visible columns 
 * 
 * @param {object} operationBuffer tablesStates.op buffer with all the logged operations. 
 * @param {object} tableData object that contains the 'bases' and the 'views'.
 * @param {string} tableId id of the table.
 * @returns {{ok: true, data: } || {ok: false, error: {message: string}}} return the data.
 */
export function getVisibleColumns(operationBuffer, tableData, tableId) {

    // check operationBuffer
    if (!Array.isArray(operationBuffer)) {
        return { 
            ok:false, 
            error: { 
                message:`Error in [getVisibleColumns]: operationBuffer must be an array.`
            }
        };
    };

    // check tableId
    if (typeof tableId !== "string" || tableId.trim().length === 0) {
        return { 
            ok:false, 
            error: { 
                message:`Error in [getVisibleColumns]: tableId must be a non-empty string.`
            }
        };
    };

    try{
        // get the base table id from tableId based on tableData
        const baseId = getBaseId(tableData, tableId);

        // check the baseId
        if (!baseId) {
            return {
                ok: false,
                error: { message: `Error in [getVisibleColumns]: "${tableId}" not found in tableData.bases or tableData.views.` },
            };
        }

        // base table: just compute it for itself
        if (baseId === tableId) {
            const cols = toArray(unwrapSync(computeColumnViews(operationBuffer, tableId)));
            return { ok: true, data: cols };
        }

        // view table: combine base and view visibility. An empty list means
        // "no column-filter op for that table", so it should not restrict the
        // other side.
        const baseVisible = toArray(unwrapSync(computeColumnViews(operationBuffer, baseId)));
        const viewVisible = toArray(unwrapSync(computeColumnViews(operationBuffer, tableId)));

        if (baseVisible.length === 0 && viewVisible.length === 0) {
            return { ok: true, data: [] };
        }

        if (baseVisible.length > 0 && viewVisible.length === 0) {
            return { ok: true, data: baseVisible };
        }

        if (baseVisible.length === 0 && viewVisible.length > 0) {
            return { ok: true, data: viewVisible };
        }

        // filter the visible columns 
        const baseVisibleSet = new Set(baseVisible);
        const visible = viewVisible.filter(c => baseVisibleSet.has(c));

        return { ok: true, data: visible };
    
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [getVisibleColumns]: ${err?.message?? 'Unknown error'}`
            }
        };
    };
};

