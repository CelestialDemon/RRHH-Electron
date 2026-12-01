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

    def close(self):
        self.cursor.close()
        self.conn.close()

