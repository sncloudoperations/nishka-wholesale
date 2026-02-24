$dbPath = "D:\TESTING DATABASES\Whole Sale\Database365\Inventory365.accde"
$password = "9847271498"
$connString = "Provider=Microsoft.ACE.OLEDB.12.0;Data Source=$dbPath;Jet OLEDB:Database Password=$password;"
$outputPath = "d:\jewellery-\backend\scripts\access_schema.txt"

$output = @()

function Get-ADOType($typeCode) {
    switch ($typeCode) {
        3 { return "Integer" }
        4 { return "Single" }
        5 { return "Double" }
        6 { return "Currency" }
        7 { return "Date" }
        11 { return "Boolean" }
        17 { return "Byte" }
        72 { return "Guid" }
        129 { return "Char" }
        130 { return "WChar" }
        131 { return "Numeric" }
        135 { return "DateTime" }
        200 { return "VarChar" }
        202 { return "VarWChar (Text)" }
        203 { return "LongVarWChar (Memo)" }
        Default { return "Unknown ($typeCode)" }
    }
}

try {
    $conn = New-Object -ComObject ADODB.Connection
    $conn.Open($connString)
    
    $tables = @("Billdetails", "Customer", "Billpayment")
    
    foreach ($tableName in $tables) {
        $output += "`n================ TABLE: $tableName ================"
        try {
            $rs = $conn.Execute("SELECT TOP 1 * FROM [$tableName]")
            foreach ($field in $rs.Fields) {
                $typeName = Get-ADOType $field.Type
                $output += "Column: $($field.Name.PadRight(25)) | Type: $($typeName.PadRight(15)) | Size: $($field.DefinedSize)"
            }
            $rs.Close()
        } catch {
            $output += "Error reading table $tableName : $_"
        }
    }
    
    $conn.Close()
} catch {
    $output += "Connection Error: $_"
}

$output | Out-File -FilePath $outputPath -Encoding UTF8
Write-Host "Schema dumped to $outputPath"
