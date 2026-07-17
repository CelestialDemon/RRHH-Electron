from pathlib import Path
import sys
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from helpers.transformations import add_plants
from helpers.dataframes import concat_dataframes


def main():
    base_dir = Path(__file__).resolve().parent

    # path
    filepathPlantDepartmentSkills = base_dir / "skillsPerDepartmentName.xlsx"
    filepathGlobalSkills = base_dir / "PrcCDepartmentSkills.xlsx"
    # read the excel with the departments
    plantDepartmentSkills = pd.read_excel(filepathPlantDepartmentSkills)
    globalSkills = pd.read_excel(filepathGlobalSkills)

    plantCodes = ['DEFTAESP', '6000', '7000', '2100', 'GNM']
    plantDepartments = add_plants(plantDepartmentSkills, plantCodes)
    globalCodes = ['Group']
    globalDepartments = add_plants(globalSkills, globalCodes)
    
    print(globalDepartments)
    print(plantDepartments)

    # save the excel file.
    departmentSkills = concat_dataframes([plantDepartments, globalDepartments])
    departmentSkills.to_excel(base_dir / "departmentSkills.xlsx", index=False)


if __name__ == "__main__":
    main()

