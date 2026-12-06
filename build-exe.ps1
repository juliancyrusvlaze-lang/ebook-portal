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

# 1. Generate Vibrant JHS Story-Quest App Icon (Open Colorful Book + Golden Star on Indigo Squircle)
Add-Type -AssemblyName System.Drawing

function New-RoundedRectPath {
    param([float]$X, [float]$Y, [float]$W, [float]$H, [float]$R)
    $d = $R * 2.0
    $p = New-Object System.Drawing.Drawing2D.GraphicsPath
    $p.AddArc($X, $Y, $d, $d, 180, 90)
    $p.AddArc($X + $W - $d, $Y, $d, $d, 270, 90)
    $p.AddArc($X + $W - $d, $Y + $H - $d, $d, $d, 0, 90)
    $p.AddArc($X, $Y + $H - $d, $d, $d, 90, 90)
    $p.CloseFigure()
    return $p
}

function New-SintAklatCrestBitmap {
    param([int]$Size, [bool]$TransparentBg = $false)

    $bmp = New-Object System.Drawing.Bitmap($Size, $Size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.Clear([System.Drawing.Color]::Transparent)

    $s = $Size / 256.0
    $g.ScaleTransform($s, $s)

    $inkColor = [System.Drawing.Color]::FromArgb(255, 30, 41, 59)
    $indigoStart = [System.Drawing.Color]::FromArgb(255, 79, 70, 229)
    $violetEnd = [System.Drawing.Color]::FromArgb(255, 124, 58, 237)
    $skyColor = [System.Drawing.Color]::FromArgb(255, 56, 189, 248)
    $yellowColor = [System.Drawing.Color]::FromArgb(255, 253, 224, 71)
    $goldColor = [System.Drawing.Color]::FromArgb(255, 251, 191, 36)

    if (-not $TransparentBg) {
        # Tactile 3D dark-ink drop shadow + Indigo-Violet rounded squircle
        $shadowPath = New-RoundedRectPath -X 16 -Y 22 -W 224 -H 220 -R 56
        $inkBrush = New-Object System.Drawing.SolidBrush($inkColor)
        $g.FillPath($inkBrush, $shadowPath)
        $shadowPath.Dispose()

        $bgPath = New-RoundedRectPath -X 16 -Y 14 -W 224 -H 220 -R 56
        $bgGrad = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
            (New-Object System.Drawing.PointF(16, 14)),
            (New-Object System.Drawing.PointF(240, 234)),
            $indigoStart,
            $violetEnd
        )
        $inkPenBg = New-Object System.Drawing.Pen($inkColor, 9)
        $g.FillPath($bgGrad, $bgPath)
        $g.DrawPath($inkPenBg, $bgPath)
        $bgPath.Dispose()
        $bgGrad.Dispose()
        $inkPenBg.Dispose()
        $inkBrush.Dispose()
    }

    # Left Sky-Blue Book Page
    $leftPage = New-Object System.Drawing.Drawing2D.GraphicsPath
    $leftPage.AddLine(48, 184, 48, 86)
    $leftPage.AddBezier(48, 76, 56, 68, 68, 68, 108, 68)
    $leftPage.AddBezier(108, 68, 120, 68, 128, 76, 128, 88)
    $leftPage.AddLine(128, 194, 128, 194)
    $leftPage.AddBezier(128, 194, 112, 182, 78, 182, 48, 184)
    $leftPage.CloseFigure()

    # Right Sunny-Yellow Book Page
    $rightPage = New-Object System.Drawing.Drawing2D.GraphicsPath
    $rightPage.AddLine(208, 184, 208, 86)
    $rightPage.AddBezier(208, 76, 200, 68, 188, 68, 148, 68)
    $rightPage.AddBezier(148, 68, 136, 68, 128, 76, 128, 88)
    $rightPage.AddLine(128, 194, 128, 194)
    $rightPage.AddBezier(128, 194, 144, 182, 178, 182, 208, 184)
    $rightPage.CloseFigure()

    $skyBrush = New-Object System.Drawing.SolidBrush($skyColor)
    $yellowBrush = New-Object System.Drawing.SolidBrush($yellowColor)
    $whitePen = New-Object System.Drawing.Pen([System.Drawing.Color]::White, 10)
    $whitePen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $whitePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $whitePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round

    $g.FillPath($skyBrush, $leftPage)
    $g.DrawPath($whitePen, $leftPage)
    $g.FillPath($yellowBrush, $rightPage)
    $g.DrawPath($whitePen, $rightPage)

    # White Base Shelf Line
    $basePen = New-Object System.Drawing.Pen([System.Drawing.Color]::White, 13)
    $basePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $basePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawLine($basePen, 38, 204, 218, 204)

    # Golden 5-Point Star Above Book
    $starPts = New-Object 'System.Drawing.PointF[]' 10
    $cx = 128.0; $cy = 48.0; $rOut = 28.0; $rIn = 12.5
    for ($i = 0; $i -lt 10; $i++) {
        $ang = (-90.0 + $i * 36.0) * [Math]::PI / 180.0
        $rad = if ($i % 2 -eq 0) { $rOut } else { $rIn }
        $starPts[$i] = New-Object System.Drawing.PointF(($cx + [float]([Math]::Cos($ang) * $rad)), ($cy + [float]([Math]::Sin($ang) * $rad)))
    }
    $goldBrush = New-Object System.Drawing.SolidBrush($goldColor)
    $starPen = New-Object System.Drawing.Pen([System.Drawing.Color]::White, 5.5)
    $starPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $g.FillPolygon($goldBrush, $starPts)
    $g.DrawPolygon($starPen, $starPts)

    $leftPage.Dispose()
    $rightPage.Dispose()
    $skyBrush.Dispose()
    $yellowBrush.Dispose()
    $whitePen.Dispose()
    $basePen.Dispose()
    $goldBrush.Dispose()
    $starPen.Dispose()
    $g.Dispose()
    return $bmp
}

# Save 512x512 icon.png and 64x64 favicon.png to assets/, www/assets/, root, and electron/assets/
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

        # Adaptive foreground with safe margin (~68% inner book+star mark on transparent background)
        $fgBmp = New-Object System.Drawing.Bitmap($px, $px)
        $fgG = [System.Drawing.Graphics]::FromImage($fgBmp)
        $fgG.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $fgG.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $fgG.Clear([System.Drawing.Color]::Transparent)
        $innerPx = [int][Math]::Round($px * 0.68)
        $offset = [int][Math]::Round(($px - $innerPx) / 2.0)
        $innerCrest = New-SintAklatCrestBitmap -Size $innerPx -TransparentBg $true
        $fgG.DrawImage($innerCrest, $offset, $offset, $innerPx, $innerPx)
        $innerCrest.Dispose()
        $fgG.Dispose()
        $fgBmp.Save((Join-Path $targetDir "ic_launcher_foreground.png"), [System.Drawing.Imaging.ImageFormat]::Png)
        $fgBmp.Dispose()
    }
}

# Save multi-size (16, 32, 48, 64, 128, 256 px) PNG-compressed ICO into desktop/app.ico and electron/assets/appIcon.ico
$icoSizes = @(16, 32, 48, 64, 128, 256)
$icoEntries = @()
foreach ($sz in $icoSizes) {
    $bmpSz = New-SintAklatCrestBitmap -Size $sz
    $msSz = New-Object System.IO.MemoryStream
    $bmpSz.Save($msSz, [System.Drawing.Imaging.ImageFormat]::Png)
    $icoEntries += [pscustomobject]@{
        Size  = $sz
        Bytes = $msSz.ToArray()
    }
    $msSz.Dispose()
    $bmpSz.Dispose()
}

$icoPath = Join-Path $desktopDir "app.ico"
foreach ($targetIco in @($icoPath, (Join-Path $electronAssetsDir "appIcon.ico"))) {
    $targetParent = Split-Path -Parent $targetIco
    if (Test-Path $targetParent) {
        $fsIco = New-Object System.IO.FileStream($targetIco, [System.IO.FileMode]::Create)
        $bw = New-Object System.IO.BinaryWriter($fsIco)
        $bw.Write([uint16]0)                    # Reserved
        $bw.Write([uint16]1)                    # Type: 1 = Icon
        $bw.Write([uint16]$icoEntries.Count)    # Count: 6 images

        $offset = 6 + (16 * $icoEntries.Count)
        foreach ($entry in $icoEntries) {
            $dimByte = if ($entry.Size -ge 256) { [byte]0 } else { [byte]$entry.Size }
            $bw.Write($dimByte)                 # Width (0 means 256)
            $bw.Write($dimByte)                 # Height (0 means 256)
            $bw.Write([byte]0)                  # ColorCount
            $bw.Write([byte]0)                  # Reserved
            $bw.Write([uint16]1)                # Planes
            $bw.Write([uint16]32)               # BitCount
            $bw.Write([uint32]$entry.Bytes.Length)
            $bw.Write([uint32]$offset)
            $offset += $entry.Bytes.Length
        }
        foreach ($entry in $icoEntries) {
            $bw.Write($entry.Bytes)
        }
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

# 2. Compile SintAklat-sanayan.exe via TEMP staging (avoids Windows Desktop Controlled Folder lock on csc.exe)
$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$outExe = Join-Path $root "SintAklat-sanayan.exe"
$tempExe = Join-Path $env:TEMP ("SintAklat-sanayan-" + [guid]::NewGuid().ToString("N") + ".exe")
$csFile = Join-Path $desktopDir "Program.cs"

$iconAsset = Join-Path $assetsDir "icon.png"
$spriteAsset = Join-Path $assetsDir "characters_sprite.png"
$quizAudioDir = Join-Path $assetsDir "audio\quiz"

$argsList = @(
    "/target:winexe",
    "/optimize+",
    "/out:$tempExe",
    "/win32icon:$icoPath",
    "/resource:`"$(Join-Path $root 'index.html')`",index.html",
    "/resource:`"$(Join-Path $root 'manifest.json')`",manifest.json",
    "/resource:`"$(Join-Path $root 'css\style.css')`",style.css",
    "/resource:`"$(Join-Path $root 'js\app.js')`",app.js",
    "/resource:`"$(Join-Path $root 'js\modules_data.js')`",modules_data.js",
    "/resource:`"$(Join-Path $root 'js\vendor\qrcode.min.js')`",vendor/qrcode.min.js",
    "/resource:`"$(Join-Path $root 'js\vendor\jsQR.min.js')`",vendor/jsQR.min.js",
    "/resource:`"$(Join-Path $assetsDir 'favicon.png')`",favicon.png",
    "/resource:`"$(Join-Path $assetsDir 'icon-192.png')`",icon-192.png",
    "/resource:`"$iconAsset`",icon.png",
    "/resource:`"$spriteAsset`",characters_sprite.png"
)

if (Test-Path $quizAudioDir) {
    Get-ChildItem -Path $quizAudioDir -Filter "*.mp3" | ForEach-Object {
        $argsList += "/resource:`"$($_.FullName)`",quiz_audio/$($_.Name)"
    }
}

$argsList += "`"$csFile`""

& $csc $argsList

if ($LASTEXITCODE -eq 0 -and (Test-Path $tempExe)) {
    Copy-Item -Path $tempExe -Destination $outExe -Force
    Remove-Item -Path $tempExe -Force -ErrorAction SilentlyContinue
    $sizeKB = [math]::Round((Get-Item $outExe).Length / 1KB, 1)
    Write-Host "Successfully built SintAklat-sanayan.exe ($sizeKB KB)" -ForegroundColor Green
} else {
    throw "Failed to compile SintAklat-sanayan.exe"
}
