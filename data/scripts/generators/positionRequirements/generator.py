from pathlib import Path

import pandas as pd 
import sys
import os

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from helpers.dataframes import remove_duplicates_by_subset, filter_by_field, concat_dataframes
from helpers.generics import get_common_list_values, get_uncommon_list_values
    

def get_position_id(positions_df: pd.DataFrame, filtering_instructions: dict):
    df = positions_df.copy()
    df = filter_by_field(df, filtering_instructions)

    if len(df) == 0:
        fallback_instructions = {
            'plantCode': filtering_instructions['plantCode'],
            'positionName': filtering_instructions['positionName'],
        }
        df = filter_by_field(positions_df.copy(), fallback_instructions)
        if len(df) == 1:
            print(
                "Using position match without department: "
                f"{fallback_instructions}"
            )

    if (len(df) == 0):
        raise ValueError(f"No position found for filtering instructions: {filtering_instructions}")
    if (len(df) > 1):
        raise ValueError(f"Multiple positions found for filtering instructions: {filtering_instructions}")

    return df.iloc[0]['positionId']


def add_position_id_to_df(requiredScores_df: pd.DataFrame, positions_df: pd.DataFrame) -> pd.DataFrame:
    rs_df = requiredScores_df.copy()
    p_df = positions_df.copy()

    for (index, row) in rs_df.iterrows():
        filtering_instructions = {
            'departmentName': row['departmentName'],
            'plantCode': row['plantCode'],
            'positionName': row['positionName']
        }
        print(f"Position for {index}: {filtering_instructions}")
        positionId = get_position_id(p_df, filtering_instructions)
        print("Position ID: ", positionId)
        rs_df.at[index, 'positionId'] = positionId

    return rs_df


def restructure_position_requirements_dataframe(base_columns, new_df): 
    """
    Restructures the new dataframe to match the base dataframe format, adding employeeId and renaming the employee columns with 'requiredScore'.

    Args:
        base_columns (list[str]): list of column names of the base dataframe without the position requirement columns
        new_df (pd.DataFrame): dataframe with the position requirement columns included
       
    Returns:
        pd.DataFrame: restructured dataframe with employeeId and score columns
    """
    # get the columns of the new dataframe
    new_columns = new_df.columns.to_list()
    
    # get the uncommon values
    uncommon_columns = get_uncommon_list_values(new_columns, base_columns)

    # define a variable with the mod df's
    mod_dfs = []

    # iterate over the new columns
    for col in uncommon_columns:
        # target columns 
        target_columns = base_columns + [col]

        mod_df = new_df.copy()
        mod_df = mod_df[target_columns]

        # rename the employee col to score
        mod_df.rename(columns={col: 'requiredScore'}, inplace=True)
        mod_df.loc[:, 'positionName'] = col

        print("mod_df:")
        print(mod_df)

        # append the filtered df to the mod_dfs list
        mod_dfs.append(mod_df)

    print(f"mods_df len: {len(mod_dfs)}")
    # concatenate the mod_dfs list into a single dataframe
    restructured_df = concat_dataframes(mod_dfs)

    return restructured_df


def main():
    # path to the data folder
    folderpath = os.path.dirname(os.path.abspath(__file__))
    positionsFilepath = os.path.join(folderpath, "POSITIONS.xlsx")

    # read the employee data 
    positions = pd.read_excel(positionsFilepath)
    positions.columns = positions.columns.str.strip()
    for column in ['positionName', 'plantCode', 'departmentName']:
        positions.loc[:, column] = positions[column].astype(str).str.strip()
    print(positions)

    # plant that we want to recalculate to get the tables from 
    plantCodes = ['DEFTAESP', 'Group', '2100', '6000', 'GNM', '7000' ]

    # dictionary to rename the file name to the real department name
    file_rename_dict = {
        'PLANT_MANAGER': 'Plant Manager', 
        'IT': 'IT', 
        'PURCHASING': 'Purchasing', 
        'FINANCES': 'Finance', 
        'FINANCE': 'Finance',
        'SALES': 'Sales', 
        'QUALITY': 'Quality', 
        'RRHH': 'HR',
        'SALES': 'Sales',
        'SALE': 'Sales',
        'ENGINEERING': 'Project Engineering', 
        'PROJECT_ENGINEERING': 'Project Engineering',
        'HR': 'HR', 
        'PLANT_ENGINEERING': 'Production', 
        'OPERATIONS_PLANT_ENGINEERING': 'Production',
        'OPERATIONS_MANAGER': 'Operations Management', 
        'PRODUCTION': 'Production', 
        'TOOLING': 'Tooling', 
        'MAINTENANCE': 'Maintenance', 
        'SUPPLY CHAIN': 'Supply Chain',
        'SUPPLY_CHAIN': 'Supply Chain',
        'PrCc Tooling': 'PrCc Tooling', 
        'PrCc  INDUSTRIALIZATION AND AUTOMATION ENGINEERING': 'PrCc  Industrialization And Automation Engineering', 
        'Health And Safety': 'Health And Safety', 
        'SAFETY': 'Health And Safety', 
        'Plant Engineering': 'Plant Engineering', 
        'PRCC': 'PrCc  Industrialization And Automation Engineering', 
        'TOOLING_PRCC': 'PrCc Tooling',
    }

    # iterate over the plant folders
    for plantCode in plantCodes:
        # get the folderpath 
        plantFolderPath = os.path.join(folderpath, plantCode)
        # get all the filenames in the folder
        filenames = [
            filename
            for filename in os.listdir(plantFolderPath)
            if filename.endswith('.xlsx')
            and not filename.startswith('POSITION_REQUIRED_SCORES_')
        ]
        
        # re-structured dataframes
        restructured_dfs = []
        # iterate over the filenames
        for filename in filenames:
            # get the filepath
            filepath = os.path.join(plantFolderPath, filename)
            # read the excel file
            new_df = pd.read_excel(filepath)
            new_df.columns = new_df.columns.str.strip()
            new_df = new_df.rename(columns={'Operations Management': 'Operations Manager'})
            # get the department name from the file_rename_dict
            departmentName = file_rename_dict.get(filename.replace('.xlsx', ''))

            # add the department name and plant code to the new df
            new_df.loc[:, 'departmentName'] = departmentName
            new_df.loc[:, 'plantCode'] = plantCode

            # get the base columns from the new df
            base_columns = [col for col in new_df.columns if col not in positions['positionName'].values]
            print(f"{departmentName}:{filename}")
            # restructure the new df
            restructured_df = restructure_position_requirements_dataframe(base_columns, new_df)
            restructured_dfs.append(restructured_df)    

        # concatenate the restructured dataframes into a single dataframe
        final_df = pd.concat(restructured_dfs, ignore_index=True)
        final_df = add_position_id_to_df(final_df, positions)

        # save the final dataframe to a new excel file
        final_filepath = os.path.join(plantFolderPath, f"POSITION_REQUIRED_SCORES_{plantCode}.xlsx")
        final_df.to_excel(final_filepath, index=False)

    # join the dataframes from the different plants into a single dataframe
    all_final_dfs = []
    for plantCode in plantCodes:
        # get the folderpath 
        plantFolderPath = os.path.join(folderpath, plantCode)
        # get the final filepath
        final_filepath = os.path.join(plantFolderPath, f"POSITION_REQUIRED_SCORES_{plantCode}.xlsx")
        # read the final excel file
        final_df = pd.read_excel(final_filepath)
        all_final_dfs.append(final_df)

    # concatenate all the final dataframes into a single dataframe
    all_final_df = pd.concat(all_final_dfs, ignore_index=True)
    # drop posibly duplicated values
    all_final_df = remove_duplicates_by_subset(all_final_df, ['positionId', 'skillId'])
    
    # save the concatenated dataframe to a new excel file
    all_final_filepath = os.path.join(folderpath, f"ALL_POSITION_REQUIRED_SCORES_{'_'.join(plantCodes)}.xlsx")
    all_final_df.to_excel(all_final_filepath, index=False)


if __name__ == "__main__":
    main()
    