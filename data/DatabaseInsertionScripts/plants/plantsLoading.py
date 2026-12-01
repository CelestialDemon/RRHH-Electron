from pathlib import Path
import sys

import pandas as pd

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from DBHelper import DB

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

    database =  DB(database_info)

    # read the file
    df = pd.read_excel(Path(__file__).with_name("PLANTS.xlsx"))
    query = "INSERT INTO plants (plantCode, plantName, country, city) VALUES (%s, %s, %s, %s)"

    skillGroups = df.to_numpy()

    for skillGroup in skillGroups:
        database.execute(query, tuple(skillGroup))
        print(skillGroup)
        print(type(skillGroup))
    print(df)

    return

if __name__ == "__main__":
    main()
