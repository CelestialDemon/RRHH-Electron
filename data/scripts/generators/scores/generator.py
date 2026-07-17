from pathlib import Path

import pandas as pd 
import sys
import os

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from helpers.dataframes import remove_duplicates_by_subset, filter_by_field, concat_dataframes
from helpers.generics import get_common_list_values, get_uncommon_list_values
    

def restructure_score_dataframe(base_columns, new_df, employee_df): 
    """
    Restructures the new dataframe to match the base dataframe format, adding employeeId and renaming the employee columns with to score.

    Args:
        base_columns (list[str]): list of column names of the base dataframe without the employee columns
        new_df (pd.DataFrame): dataframe with the employee columns included
        employee_df (pd.DataFrame): dataframe with the employee data, including the employee names and their corresponding IDs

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

        # filter the new df by the column
        employee_df_filtered = filter_by_field(employee_df, {'Nombre Completo': col})
        print(employee_df_filtered)
        employeeId = employee_df_filtered['Codigo'].iloc[0]

        # rename the employee col to score
        mod_df.rename(columns={col: 'score'}, inplace=True)
        mod_df.loc[:, 'employeeId'] = employeeId

        print("mod_df:")
        print(mod_df)

        # append the filtered df to the mod_dfs list
        mod_dfs.append(mod_df)


    # concatenate the mod_dfs list into a single dataframe
    restructured_df = concat_dataframes(mod_dfs)

    return restructured_df


def main():
    # path to the data folder
    folderpath = r"C:\Users\diego.SPLELAP133\Desktop\github\RRHH\data\scripts\generators\scores"
    employeeFilepath = os.path.join(folderpath, "EMPLOYEEDATA.xlsx")

    # read the employee data 
    employeeData = pd.read_excel(employeeFilepath)
    print(employeeData) 

    # plant that we want to recalculate to get the tables from 
    plantCodes = ['PrCc', 'DEFTAESP']

    # iterate over the plant folders
    for plantCode in plantCodes:
        # get the folderpath 
        plantFolderPath = os.path.join(folderpath, plantCode)
        
        # get all the filenames in the folder
        filenames = os.listdir(plantFolderPath)
        
        # re-structured dataframes
        restructured_dfs = []
        # iterate over the filenames
        for filename in filenames:
            # get the filepath
            filepath = os.path.join(plantFolderPath, filename)
            # read the excel file
            new_df = pd.read_excel(filepath)

            # get the base columns from the new df
            base_columns = [col for col in new_df.columns if col not in employeeData['Nombre Completo'].values]

            print(new_df)

            # restructure the new df
            restructured_df = restructure_score_dataframe(base_columns, new_df, employeeData)
            restructured_dfs.append(restructured_df)    

        # concatenate the restructured dataframes into a single dataframe
        final_df = pd.concat(restructured_dfs, ignore_index=True)
        # save the final dataframe to a new excel file
        final_filepath = os.path.join(plantFolderPath, f"ALL_SKILL_SCORES_{plantCode}.xlsx")
        final_df.to_excel(final_filepath, index=False)

    # join the dataframes from the different plants into a single dataframe
    all_final_dfs = []
    for plantCode in plantCodes:
        # get the folderpath 
        plantFolderPath = os.path.join(folderpath, plantCode)
        # get the final filepath
        final_filepath = os.path.join(plantFolderPath, f"ALL_SKILL_SCORES_{plantCode}.xlsx")
        # read the final excel file
        final_df = pd.read_excel(final_filepath)
        all_final_dfs.append(final_df)

    # concatenate all the final dataframes into a single dataframe
    all_final_df = pd.concat(all_final_dfs, ignore_index=True)
    # save the concatenated dataframe to a new excel file
    all_final_filepath = os.path.join(folderpath, f"ALL_SKILL_SCORES_{'_'.join(plantCodes)}.xlsx")
    all_final_df.to_excel(all_final_filepath, index=False)


if __name__ == "__main__":
    main()
    