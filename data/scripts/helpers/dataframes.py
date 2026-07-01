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
