from typing import Iterable, Optional

import pandas as pd


def remove_duplicates_by_subset(
	df: pd.DataFrame,
	subset: Optional[Iterable[str]] = None,
	keep: str = "first",
	inplace: bool = False,
) -> pd.DataFrame:
	"""Remove duplicate rows from a DataFrame using an optional column subset.
     
	Args:
		df: Source DataFrame.
		subset: Column names to evaluate duplicates on. If None, all columns are used.
		keep: Which duplicates to keep: "first", "last", or False. 
		inplace: If True, mutates ``df`` and returns it.

	Returns:
		DataFrame with duplicates removed.
	"""
	if subset is not None:
		missing_columns = [column for column in subset if column not in df.columns]
		if missing_columns:
			raise KeyError(f"Columns not found in DataFrame: {missing_columns}")

	result = df.drop_duplicates(subset=subset, keep=keep, inplace=inplace)
	return df if inplace else result


def filter_by_field(
	dataframe: pd.DataFrame,
	filterInstruction: dict,
) -> pd.DataFrame: 
	"""Filter a DataFrame based on a field and a list of values.

	Args:
		dataframe: Source DataFrame.
		filterInstruction: Dictionary with keys 'field' and 'values' to filter by.
	Returns:
		Filtered DataFrame.
	"""
	# Make a copy of the dataframe to avoid modifying the original
	df = dataframe.copy()

	# Filter the dataframe based on the key-values
	for (field, value) in filterInstruction.items():
		if field not in df.columns:
			raise KeyError(f"Column '{field}' not found in DataFrame.")
		if type(value) is list:
			raise ValueError(f"Value for field '{field}' should be a single value, not a list.")

		df = df[df[field] == value]
	
	return df


def concat_dataframes(dataframes: list[pd.DataFrame]) -> pd.DataFrame:
	"""
	Concatenate a list of DataFrames into a single DataFrame.

	Args:
		dataframes (list[pd.DataFrame]): List of DataFrames to concatenate.

	Raises:
		ValueError: If the list of dataframes is empty.
		TypeError: If any item in the list is not a pandas DataFrame.

	Returns:
		pd.DataFrame: Concatenated DataFrame.
	"""
	if not dataframes:
		raise ValueError("The list of dataframes is empty.")
	if not all(isinstance(df, pd.DataFrame) for df in dataframes):
		raise TypeError("All items in dataframes must be pandas DataFrame objects.")

	return pd.concat(dataframes, ignore_index=True)
