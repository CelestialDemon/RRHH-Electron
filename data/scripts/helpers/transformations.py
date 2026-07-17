"""
Module will have methods to transform the dataframes
"""
import pandas as pd
import numpy as np

from loaders import departments


def add_plants(df, plantNames, colName = 'plantCode'):
    # get the dataframe columns 
    baseDataframe = df.copy()
    
    # generate the final columns list
    orig_cols = baseDataframe.columns.to_list()
    final_cols = orig_cols + [colName]

    # Use integer positions to avoid issues with duplicate column names
    baseDataframe.columns = range(len(orig_cols))
    plant_col_pos = len(orig_cols)

    # now we iterate over the plantNames
    frames = []
    for plant in plantNames:
        copy = baseDataframe.copy()
        copy[plant_col_pos] = plant
        frames.append(copy)

    if frames:
        result = pd.concat(frames, ignore_index=True)
    else:
        result = pd.DataFrame(columns=range(len(final_cols)))

    result.columns = final_cols
    result.reset_index(drop=True, inplace=True)

    return result
