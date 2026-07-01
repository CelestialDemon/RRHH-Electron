import mysql.connector


class DB:
    def __init__(self, database_info):
        self.database_info = database_info

        self.conn = mysql.connector.connect(
            database=database_info['database'],
            host=database_info['host'],
            user=database_info['user'],
            port=database_info['port'],
            password=database_info['password']
        )

        self.cursor = self.conn.cursor()

    def execute(self, query, params=None):
        self.cursor.execute(query, params)
        self.conn.commit()

    def execute_many(self, query, params_list):
        self.cursor.executemany(query, params_list)
        self.conn.commit()

    def close(self):
        self.cursor.close()
        self.conn.close()



def _quote_identifier(identifier):
    """Quote a table/column identifier for MySQL."""
    return f"`{str(identifier).replace('`', '``')}`"


def generateDynamicQuery(table_name, df):
    """
    Function to generate the query params for the insertion of a dataframe into a database table. 
    Args:
        table_name (str): The name of the table where the data will be inserted.
        df (pandas.DataFrame): The dataframe containing the data to be inserted.

    returns (list): A list with the query that contains the placeholders for the values and a list of lists with the values to be inserted.
    """
    # Drop Excel-generated index columns such as "Unnamed: 0".
    filtered_df = df.drop(
        columns=[
            column for column in df.columns
            if isinstance(column, str) and column.strip().lower().startswith("unnamed:")
        ],
        errors="ignore"
    )

    # get the columns
    columns = filtered_df.columns.tolist()
    if not columns:
        raise ValueError("No valid columns found to build INSERT query.")

    # get the placeholders for the values
    placeholders = ', '.join(['%s'] * len(columns))
    # generate the query
    quoted_columns = ', '.join(_quote_identifier(column) for column in columns)
    query = f"INSERT INTO {_quote_identifier(table_name)} ({quoted_columns}) VALUES ({placeholders})"
    # get the rows of the dataframe as a list of lists
    params = filtered_df.values.tolist()
    # return the query and the parameters
    return [query, params]

