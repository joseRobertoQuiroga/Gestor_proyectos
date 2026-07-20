param(
    [string]$SourceDir = "C:\proyectos\Gestor_proyectos\memoria raga 1600",
    [string]$OutputDir = "C:\proyectos\Gestor_proyectos\scripts\txt-raw"
)

if (-not (Test-Path -LiteralPath $OutputDir)) {
    New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
}

Add-Type -AssemblyName System.IO.Compression.FileSystem

function Get-DocxText {
    param([string]$Path)
    try {
        $zip = [System.IO.Compression.ZipFile]::OpenRead($Path)
        $entry = $zip.GetEntry("word/document.xml")
        if (-not $entry) {
            $zip.Dispose()
            return "ERROR_NO_DOCUMENT_XML"
        }
        $reader = New-Object System.IO.StreamReader($entry.Open())
        $xml = $reader.ReadToEnd()
        $reader.Close()
        $zip.Dispose()

        $xmlDoc = [System.Xml.XmlDocument]::new()
        $xmlDoc.LoadXml($xml)
        $ns = New-Object System.Xml.XmlNamespaceManager($xmlDoc.NameTable)
        $ns.AddNamespace("w", "http://schemas.openxmlformats.org/wordprocessingml/2006/main")
        $paragraphs = $xmlDoc.SelectNodes("//w:p", $ns)
        $lines = @()
        foreach ($p in $paragraphs) {
            $textNodes = $p.SelectNodes(".//w:t", $ns)
            $line = ""
            foreach ($t in $textNodes) {
                $line += $t.InnerText
            }
            if ($line.Trim() -ne "") {
                $lines += $line
            }
        }
        return $lines -join "`n"
    }
    catch {
        return "ERROR_EXTRACT_FAILED: $($_.Exception.Message)"
    }
}

$totalFiles = 0
$successFiles = 0

Get-ChildItem -LiteralPath $SourceDir -Recurse -Filter "*.docx" | ForEach-Object {
    $totalFiles++
    $relativePath = $_.FullName.Substring($SourceDir.Length).TrimStart("\")
    $outputName = $relativePath -replace '\.docx$', '.txt'
    $outputName = $outputName -replace '\\', '-'
    $outputPath = Join-Path -Path $OutputDir -ChildPath $outputName
    
    $content = Get-DocxText -Path $_.FullName
    $isError = $content.StartsWith("ERROR_")
    if (-not $isError) {
        $content | Out-File -FilePath $outputPath -Encoding utf8
        $successFiles++
        Write-Host "[OK] $($_.Name) -> $outputName (length=$($content.Length))"
    } else {
        Write-Host "[FAIL] $($_.Name) -> $content"
    }
}

Write-Host "=== Extraction complete ==="
Write-Host "Total DOCX files: $totalFiles"
Write-Host "Successfully extracted: $successFiles"
Write-Host "Output directory: $OutputDir"
