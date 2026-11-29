$ErrorActionPreference = 'Stop'
$workspaceRoot = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$reportDir = Join-Path $workspaceRoot 'qa-results/finance-tax-odoo'
$downloadDir = Join-Path $PSScriptRoot 'test-artifacts/finance-downloads'
$manifest = Get-Content -LiteralPath (Join-Path $reportDir 'ui-results.json') -Raw -Encoding UTF8 | ConvertFrom-Json
if ($manifest.results | Where-Object { $_.result -ne 'PASS' }) { throw 'Finish the UI suite before opening its exports.' }
$excel = $null
$results = @()
try {
    $excel = New-Object -ComObject Excel.Application
    $excel.Visible = $false
    $excel.DisplayAlerts = $false
    $excel.AutomationSecurity = 3
    foreach ($download in $manifest.downloads) {
        $filePath = [IO.Path]::GetFullPath((Join-Path $downloadDir $download.filename))
        if (!$filePath.StartsWith([IO.Path]::GetFullPath($downloadDir) + [IO.Path]::DirectorySeparatorChar)) { throw 'Invalid export path.' }
        $book = $null
        try {
            $book = $excel.Workbooks.Open($filePath, 0, $true)
            if ($book.FileFormat -ne 51) { throw 'Expected an XLSX workbook.' }
            if ($book.RepairMode) { throw 'Excel repaired the workbook while opening.' }
            if ($book.Worksheets.Count -ne $download.sheets.Count) { throw 'Incorrect worksheet count.' }
            $sheets = @()
            for ($index = 1; $index -le $book.Worksheets.Count; $index++) {
                $sheet = $book.Worksheets.Item($index)
                $title = [string]$sheet.Range('A1').Value2
                if (!$title.StartsWith('S' + [char]0x1ED5 + ' ')) { throw 'Vietnamese workbook title did not round-trip.' }
                if ($sheet.Range('A3').Value2 -ne 'STT') { throw 'Missing table header.' }
                $sheets += $sheet.Name
                [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($sheet)
            }
            $results += [pscustomobject]@{ filename = $download.filename; result = 'PASS'; sheets = $sheets; repaired = $false }
            Write-Output "PASS Excel opened $($download.filename) without repair"
        } finally {
            if ($null -ne $book) { $book.Close($false); [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($book) }
        }
    }
    [pscustomobject]@{ at = [DateTime]::UtcNow.ToString('o'); excelVersion = $excel.Version; results = $results } | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $reportDir 'excel-results.json') -Encoding UTF8
} finally {
    if ($null -ne $excel) { $excel.Quit(); [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($excel) }
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
}
