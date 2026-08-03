import * as db from '../../main/ipcHandlers/DatabaseHandler.js' 
import { readFileJSON, readFileExcel, readFileCSV, saveFileExcel, saveFileCSV, saveFileJSON} from "../../main/ipcHandlers/FileHandler.js"
import * as aq from 'arquero';
import * as arquero_pipeline from '../../src/functions/arquero_pipelines.js'; 


// Script for database function testing. 

async function main(){
    const JSON_filepath = String.raw`C:\adrian\Electron\database_info.json`;
    const database_info = await readFileJSON(JSON_filepath);

    // console.log(database_info); 
    // console.log(database_info.host);

    const conn = await db.getPoolMySQL(database_info);

    const object = {
            table: 'VolumenesSource', 
            // filters: {
            // id: {'op':'IN', spec:[4,5]}}, 
            // allowedCols: ['serial_number', 'id', 'mask_address', 'city', 'country']
        }  

    const querybody = await db.dynamicSelect(object); 
    console.log(querybody);

    let df;
    console.log("Reading files."); 
    
    // Test database.
    // Database reading devuelve un objeto {rows, info}                     // info es la INFO de la creacion de la base de datos.  
    const {rows} = await db.executeMySQL(conn, querybody, true);
    console.log(rows);
    df = aq.from(rows); 
    df.print();

    await saveFileExcel(df.objects(), String.raw`C:\adrian\Electron\VolumenesSource.xlsx`);

    // Test read .xlsx file.
    const excel_rows = await readFileExcel(String.raw`C:\adrian\Electron\pokemon.xlsx`); 
    df = aq.from(excel_rows); 
    console.log(df);

    // Test read .csv file.
    const csv_rows = await readFileCSV(String.raw`C:\adrian\Electron\pokemon.csv`); 
    df = aq.from(csv_rows); 
    console.log(df);

    // Test read .json file. 
    const json_object = await readFileJSON(String.raw`C:\adrian\Electron\config_files\paths.json`); 
    console.log(json_object);
    

    df.print();
    console.log("Saving Files.");
    
    // Save .json
    const jsonpath = String.raw`C:\adrian\Electron\test.json`; 
    await saveFileJSON(json_object, jsonpath, "utf-8"); 

    // Save .cvs
    const csvpath = String.raw`C:\adrian\Electron\test.csv`; 
    await saveFileCSV(df.objects(), csvpath, "utf-8"); 

    // Save .xlsx
    const excelpath = String.raw`C:\adrian\Electron\test.xlsx`; 
    await saveFileExcel(df.objects(), excelpath);    
    
    // Get the table
    const totabletable = await arquero_pipeline.toTable(rows); 
    totabletable.print();
    console.log("Table has: ", totabletable.numRows()); 
    console.log("Table columns: ", totabletable.columnNames());

    // const a = aq.from(exceljson);
    // console.log(a); 
    // console.log(objjson);
    // const jsonstring = JSON.stringify(a.objects());
    // console.log("tipo:", typeof jsonstring);
    // const ob = JSON.parse(jsonstring); 

    // const table = aq.from(exceljson);
    // const filepath = "C:/Users/Defta/Desktop/Electron/test.json"
    // await saveFileJSON(table.objects(), filepath);   

    // console.log(csvjson); 

    // console.log(rows); 
    


    // // Update the table.
    // const queryupdate = await db.dynamicUpdate(tablename_update, setvalues, updatefilters); 
    // // await db.executeMySQL(conn, )
    // console.log(queryupdate); 
    // await db.executeMySQL(conn, queryupdate, false);
    // console.log("JOB DONE!!!");\\
    
    console.log("Process finished");    
}

main()
