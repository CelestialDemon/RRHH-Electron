import sys
import pandas as pd

from pathlib import Path
PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from helpers.DBHelper import DB, generateDynamicQuery

# path of the excel folder
FILE_DIR = Path(__file__).resolve().parents[3] / "data" / "excels"

# database information
database_info = {
    'database': 'newdatabase',
    'password': 'root',
    'host': '127.0.0.1',
    'user': 'root',
    'charset': 'utf8',
    'port': 3306
}


database_info_cloud = {
    'database': 'defta_Skills',
    'password': 'AsjE5T?39)7$',
    'host': 'vl28119.dinaserver.com',
    'user': 'SkillsRW', 
    'port': 3306,
    'charset': 'utf8'
}


def main():
    # make the connection object to the database
    database =  DB(database_info_cloud)
    tableName = "employeePositions"

    # colsToSkip = [
    #     'Nombre Completo', 
    #     'Apellido', 
    #     'Nombre', 
    #     'Categoria', 
    #     'categoryId', 
    #     'Departamento', 
    #     'Puesto', 
    #     'Puesto especifico', 
    #     'country', 
    #     'plantCode', 
    #     'departmentId'
    # ]

    colsToKeep = [
        'employeeId',
        'positionId', 
        'specifications'
    ]

    # read the file
    df = pd.read_excel(Path(FILE_DIR).joinpath("employeepositions.xlsx"))
    # df = df.drop(columns=colsToSkip, errors='ignore')
    df = df[colsToKeep]
    df['specifications'] = df['specifications'].fillna('')

    
    
    [query, params] = generateDynamicQuery(tableName, df)

    database.execute_many(query, params)

    print(df)

    return

if __name__ == "__main__":
    main()
