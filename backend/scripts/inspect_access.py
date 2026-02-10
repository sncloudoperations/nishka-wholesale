import pyodbc
import json
import decimal
import datetime

# Helper to serialize complex types
class CustomEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, decimal.Decimal):
            return float(obj)
        if isinstance(obj, (datetime.date, datetime.datetime)):
            return obj.isoformat()
        return super(CustomEncoder, self).default(obj)

conn_str = (
    r"DRIVER={Microsoft Access Driver (*.mdb, *.accdb)};"
    r"DBQ=D:\TESTING DATABASES\Whole Sale\Database365\Inventory365.accde;"
    r"PWD=9847271498;"
)

try:
    conn = pyodbc.connect(conn_str)
    cursor = conn.cursor()

    # Get column info
    columns = [column.column_name for column in cursor.columns(table='Purchasedetails')]
    
    # Get sample data
    # Get rows with relevant charges for reverse engineering
    cursor.execute("SELECT TOP 5 * FROM Purchasedetails WHERE Makingcharge > 0 OR Stonecharge > 0 OR TDSAmount > 0")
    rows = []
    
    # Fetch rows and convert to dict
    result = cursor.fetchall()
    if result:
        for row in result:
            row_dict = dict(zip(columns, row))
            rows.append(row_dict)

    output = {
        "columns": columns,
        "sample_data": rows
    }
    
    print(json.dumps(output, cls=CustomEncoder, indent=2))

    conn.close()

except Exception as e:
    print(json.dumps({"error": str(e)}, indent=2))
