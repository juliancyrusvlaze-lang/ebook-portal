$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$desktopDir = Join-Path $root "desktop"
$assetsDir = Join-Path $root "assets"
$wwwAssetsDir = Join-Path $root "www\assets"
foreach ($dir in @($desktopDir, $assetsDir, $wwwAssetsDir)) {
    if (-not (Test-Path $dir)) {
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
    }
}

# 1. Generate Unified Royal Blue & Gold Ionic Pillar + Open Book Crest (PNG & ICO)
Add-Type -AssemblyName System.Drawing

function New-SintAklatCrestBitmap {
    param([int]$Size)

    $bmp = New-Object System.Drawing.Bitmap($Size, $Size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.Clear([System.Drawing.Color]::Transparent)

    $s = $Size / 256.0
    $g.ScaleTransform($s, $s)

    $abyssBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 8, 18, 46))
    $deepBlueBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 13, 30, 82))
    $royalBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 20, 43, 110))
    $darkFluteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 5, 12, 33))
    $goldBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 242, 194, 26))
    $brightGoldBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 232, 117))
    $goldPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 242, 194, 26), 7)
    $thinGoldPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 242, 194, 26), 4.5)
    $whitePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(190, 255, 255, 255), 3.5)
    $whitePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $whitePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round

    # Outer & Inner Beveled Medallion Rings
    $g.FillEllipse($abyssBrush, 8, 8, 240, 240)
    $g.DrawEllipse($goldPen, 12, 12, 232, 232)
    $g.FillEllipse($royalBrush, 24, 24, 208, 208)
    $g.DrawEllipse($thinGoldPen, 28, 28, 200, 200)

    # Lower Fluted Ionic Pillar Shaft & Stepped Base
    $g.FillRectangle($royalBrush, 92, 166, 72, 48)
    $g.DrawRectangle($thinGoldPen, 92, 166, 72, 48)
    $g.FillRectangle($darkFluteBrush, 102, 174, 12, 36)
    $g.FillRectangle($darkFluteBrush, 122, 174, 12, 36)
    $g.FillRectangle($darkFluteBrush, 142, 174, 12, 36)

    $g.FillRectangle($deepBlueBrush, 76, 214, 104, 14)
    $g.DrawRectangle($thinGoldPen, 76, 214, 104, 14)

    # Twin Ionic Volute Capital
    $g.FillRectangle($deepBlueBrush, 72, 146, 112, 22)
    $g.DrawRectangle($thinGoldPen, 72, 146, 112, 22)

    $g.FillEllipse($abyssBrush, 54, 138, 38, 38)
    $g.DrawEllipse($goldPen, 54, 138, 38, 38)
    $g.FillEllipse($brightGoldBrush, 68, 152, 10, 10)

    $g.FillEllipse($abyssBrush, 164, 138, 38, 38)
    $g.DrawEllipse($goldPen, 164, 138, 38, 38)
    $g.FillEllipse($brightGoldBrush, 178, 152, 10, 10)

    # Open Book / Scroll Above Ionic Capital
    $bookPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $bookPath.AddBezier(56, 80, 80, 70, 108, 74, 128, 86)
    $bookPath.AddBezier(128, 86, 148, 74, 176, 70, 200, 80)
    $bookPath.AddLine(200, 80, 200, 140)
    $bookPath.AddBezier(200, 140, 176, 130, 148, 134, 128, 146)
    $bookPath.AddBezier(128, 146, 108, 134, 80, 130, 56, 140)
    $bookPath.CloseFigure()
    $g.FillPath($royalBrush, $bookPath)
    $g.DrawPath($goldPen, $bookPath)
    $g.DrawLine($goldPen, 128, 86, 128, 146)

    # Crisp Book Text Lines
    $g.DrawLine($whitePen, 72, 96, 114, 100)
    $g.DrawLine($whitePen, 72, 114, 114, 118)
    $g.DrawLine($whitePen, 184, 96, 142, 100)
    $g.DrawLine($whitePen, 184, 114, 142, 118)

    # Torch Flame of Wisdom at Top
    $flamePath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $flamePath.AddBezier(128, 28, 142, 44, 145, 58, 136, 68)
    $flamePath.AddBezier(136, 68, 131, 74, 125, 74, 120, 68)
    $flamePath.AddBezier(120, 68, 111, 58, 114, 44, 128, 28)
    $flamePath.CloseFigure()
    $g.FillPath($goldBrush, $flamePath)
    $g.FillEllipse($brightGoldBrush, 123, 52, 10, 14)

    $bookPath.Dispose()
    $flamePath.Dispose()
    $abyssBrush.Dispose()
    $deepBlueBrush.Dispose()
    $royalBrush.Dispose()
    $darkFluteBrush.Dispose()
    $goldBrush.Dispose()
    $brightGoldBrush.Dispose()
    $goldPen.Dispose()
    $thinGoldPen.Dispose()
    $whitePen.Dispose()
    $g.Dispose()
    return $bmp
}

# Save 512x512 icon.png and 64x64 favicon.png to assets/, www/assets/, and electron/assets/
$icon512 = New-SintAklatCrestBitmap -Size 512
$icon512.Save((Join-Path $assetsDir "icon.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$icon512.Save((Join-Path $wwwAssetsDir "icon.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$electronAssetsDir = Join-Path $root "electron\assets"
if (Test-Path $electronAssetsDir) {
    $icon512.Save((Join-Path $electronAssetsDir "appIcon.png"), [System.Drawing.Imaging.ImageFormat]::Png)
}
$icon512.Dispose()

$fav64 = New-SintAklatCrestBitmap -Size 64
$fav64.Save((Join-Path $assetsDir "favicon.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$fav64.Save((Join-Path $wwwAssetsDir "favicon.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$fav64.Dispose()

# Save Android mipmap-* launcher icons (mdpi..xxxhdpi)
$androidResDir = Join-Path $root "android\app\src\main\res"
$mipmapSizes = @{
    "mipmap-mdpi"    = 48
    "mipmap-hdpi"    = 72
    "mipmap-xhdpi"   = 96
    "mipmap-xxhdpi"  = 144
    "mipmap-xxxhdpi" = 192
}
foreach ($density in $mipmapSizes.Keys) {
    $targetDir = Join-Path $androidResDir $density
    if (Test-Path $targetDir) {
        $px = $mipmapSizes[$density]
        $launcherBmp = New-SintAklatCrestBitmap -Size $px
        $launcherBmp.Save((Join-Path $targetDir "ic_launcher.png"), [System.Drawing.Imaging.ImageFormat]::Png)
        $launcherBmp.Save((Join-Path $targetDir "ic_launcher_round.png"), [System.Drawing.Imaging.ImageFormat]::Png)
        $launcherBmp.Dispose()

        # Adaptive foreground with safe 14% margin on each side (~72% inner crest)
        $fgBmp = New-Object System.Drawing.Bitmap($px, $px)
        $fgG = [System.Drawing.Graphics]::FromImage($fgBmp)
        $fgG.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $fgG.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $fgG.Clear([System.Drawing.Color]::Transparent)
        $innerPx = [int][Math]::Round($px * 0.72)
        $offset = [int][Math]::Round(($px - $innerPx) / 2.0)
        $innerCrest = New-SintAklatCrestBitmap -Size $innerPx
        $fgG.DrawImage($innerCrest, $offset, $offset, $innerPx, $innerPx)
        $innerCrest.Dispose()
        $fgG.Dispose()
        $fgBmp.Save((Join-Path $targetDir "ic_launcher_foreground.png"), [System.Drawing.Imaging.ImageFormat]::Png)
        $fgBmp.Dispose()
    }
}

# Save 256x256 PNG inside desktop/app.ico and electron/assets/appIcon.ico
$bmpIco = New-SintAklatCrestBitmap -Size 256
$icoPath = Join-Path $desktopDir "app.ico"
$msPng = New-Object System.IO.MemoryStream
$bmpIco.Save($msPng, [System.Drawing.Imaging.ImageFormat]::Png)
$pngBytes = $msPng.ToArray()
$msPng.Dispose()
$bmpIco.Dispose()

foreach ($targetIco in @($icoPath, (Join-Path $electronAssetsDir "appIcon.ico"))) {
    $targetParent = Split-Path -Parent $targetIco
    if (Test-Path $targetParent) {
        $fsIco = New-Object System.IO.FileStream($targetIco, [System.IO.FileMode]::Create)
        $bw = New-Object System.IO.BinaryWriter($fsIco)
        $bw.Write([uint16]0)   # Reserved
        $bw.Write([uint16]1)   # Type: 1 = Icon
        $bw.Write([uint16]1)   # Count: 1 image
        $bw.Write([byte]0)     # Width: 0 means 256
        $bw.Write([byte]0)     # Height: 0 means 256
        $bw.Write([byte]0)     # ColorCount
        $bw.Write([byte]0)     # Reserved
        $bw.Write([uint16]1)   # Planes
        $bw.Write([uint16]32)  # BitCount
        $bw.Write([uint32]$pngBytes.Length)
        $bw.Write([uint32]22)
        $bw.Write($pngBytes)
        $bw.Flush()
        $bw.Close()
        $fsIco.Close()
    }
}

# Clear stale LocalAppData Chromium taskbar favicon cache if present
$favCacheDir = Join-Path $env:LOCALAPPDATA "SintAklat-sanayan\window-profile\Default"
if (Test-Path $favCacheDir) {
    Remove-Item -Path (Join-Path $favCacheDir "Favicons*") -Force -ErrorAction SilentlyContinue
}

# 2. Compile SintAklat-sanayan.exe using csc.exe
$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$outExe = Join-Path $root "SintAklat-sanayan.exe"
$csFile = Join-Path $desktopDir "Program.cs"

$iconAsset = Join-Path $assetsDir "icon.png"

$argsList = @(
    "/target:winexe",
    "/optimize+",
    "/out:$outExe",
    "/win32icon:$icoPath",
    "/resource:`"$(Join-Path $root 'index.html')`",index.html",
    "/resource:`"$(Join-Path $root 'css\style.css')`",style.css",
    "/resource:`"$(Join-Path $root 'js\app.js')`",app.js",
    "/resource:`"$(Join-Path $root 'js\modules_data.js')`",modules_data.js",
    "/resource:`"$(Join-Path $assetsDir 'favicon.png')`",favicon.png",
    "/resource:`"$iconAsset`",icon.png",
    "`"$csFile`""
)

& $csc $argsList

if ($LASTEXITCODE -eq 0 -and (Test-Path $outExe)) {
    $sizeKB = [math]::Round((Get-Item $outExe).Length / 1KB, 1)
    Write-Host "Successfully built SintAklat-sanayan.exe ($sizeKB KB)" -ForegroundColor Green
} else {
    throw "Failed to compile SintAklat-sanayan.exe"
}
