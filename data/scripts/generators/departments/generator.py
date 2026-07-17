from pathlib import Path
import sys

import pandas as pd


sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from helpers.transformations import add_plants


def main():
    base_dir = Path(__file__).resolve().parent

    # path
    filepath = base_dir / "baseDepartments.xlsx"
    # read the excel with the departments
    departmentNames = pd.read_excel(filepath)
    plantCodes = ['DEFTAESP', '6000', '7000', '2100', 'GNM']
    plantDepartments = add_plants(departmentNames, plantCodes)
    
    # read the global departments
    globalDepartments = pd.DataFrame(
        {
            'departmentName': ['Group Direction', 'PrCc Tooling', 'PrCc  Industrialization And Automation Engineering'], 
            'plantCode' : ['Group', 'Group', 'Group']
        }
    )

    # concat the plant departments with the globald direction]
    departments = pd.concat([plantDepartments, globalDepartments], ignore_index=True)
    # save the excel file.
    departments.to_excel(base_dir / "departments.xlsx", index=False)


if __name__ == "__main__":
    main()

