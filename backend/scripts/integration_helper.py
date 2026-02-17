import pyodbc
import json
import decimal
import datetime
import sys
import argparse

# Helper to serialize complex types
class CustomEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, decimal.Decimal):
            return float(obj)
        if isinstance(obj, (datetime.date, datetime.datetime)):
            return obj.isoformat()
        return super(CustomEncoder, self).default(obj)

def main():
    parser = argparse.ArgumentParser(description='MS Access Integration Helper')
    parser.add_argument('--path', required=True, help='Path to the .accde/.accdb file')
    parser.add_argument('--password', required=True, help='Password for the database')
    parser.add_argument('--action', choices=['test', 'list_tables', 'fetch'], required=True, help='Action to perform')
    parser.add_argument('--table', help='Table name for fetch action')
    parser.add_argument('--limit', type=int, default=100, help='Limit for fetch action')

    args = parser.parse_args()

    conn_str = (
        r"DRIVER={Microsoft Access Driver (*.mdb, *.accdb)};"
        f"DBQ={args.path};"
        f"PWD={args.password};"
    )

    try:
        conn = pyodbc.connect(conn_str)
        cursor = conn.cursor()

        if args.action == 'test':
            print(json.dumps({"status": "success", "message": "Connection successful"}))

        elif args.action == 'list_tables':
            tables = [table.table_name for table in cursor.tables(tableType='TABLE')]
            print(json.dumps({"status": "success", "tables": tables}))

        elif args.action == 'fetch':
            if not args.table:
                print(json.dumps({"status": "error", "message": "Table name is required for fetch action"}))
                return

            columns = [column.column_name for column in cursor.columns(table=args.table)]
            cursor.execute(f"SELECT TOP {args.limit} * FROM [{args.table}]")
            rows = []
            result = cursor.fetchall()
            if result:
                for row in result:
                    row_dict = dict(zip(columns, row))
                    rows.append(row_dict)
            
            print(json.dumps({"status": "success", "columns": columns, "data": rows}, cls=CustomEncoder))

        conn.close()

    except Exception as e:
        print(json.dumps({"status": "error", "message": str(e)}))

if __name__ == "__main__":
    main()
