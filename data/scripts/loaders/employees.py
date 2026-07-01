import sys
import pandas as pd

from pathlib import Path
from helpers.DBHelper import DB, generateDynamicQuery

# path of the excel folder
FILE_DIR = r"C:\Users\diego.SPLELAP133\Desktop\github\RRHH\data\excels"

# database information
database_info = {
    'database': 'RRHH',
    'password': 'root',
    'host': '127.0.0.1',
    'user': 'root',
    'charset': 'utf8',
    'port': 3306
}


def main():
    # make the connection object to the database
    database =  DB(database_info)
    tableName = "employees"

    colsToSkip = ['category  (not real table column)']

    # read the file
    df = pd.read_excel(Path(FILE_DIR).joinpath("employees.xlsx"))
    df = df.drop(columns=colsToSkip, errors='ignore')
    [query, params] = generateDynamicQuery(tableName, df)

    database.execute_many(query, params)

    print(df)

    return

if __name__ == "__main__":
    main()
