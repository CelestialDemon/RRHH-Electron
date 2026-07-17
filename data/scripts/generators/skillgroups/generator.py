from pathlib import Path
import sys

import pandas as pd


sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from helpers.transformations import add_plants
from helpers.dataframes import remove_duplicates_by_subset

def main():
    base_dir = Path(__file__).resolve().parent

    # path
    filepath = base_dir / "AllSkillGroups.xlsx"
    # read the excel with the skill groups  
    AllSkillGroups = pd.read_excel(filepath)

    # get the non repeated skill groups
    skillGroups = remove_duplicates_by_subset(AllSkillGroups, ['skillGroup'], "first", True)

    # save the excel file.
    skillGroups.to_excel(base_dir / "skillGroups.xlsx", index=False)


if __name__ == "__main__":
    main()

