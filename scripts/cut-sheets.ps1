# Cuts data/sheets/sheet-NN.png into monster portraits and hero-NN.png into hero portraits,
# ground-NN.png into map textures and item-NN.png into item pictures, using the ids in the -prompts.md files.
# Run on Windows from the project folder: npm run portraits
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot
$kinds = @{
  sheet = @{ out = Join-Path $root 'data/uploads/monsters'; prompts = [IO.File]::ReadAllText((Join-Path $root 'portrait-prompts.md')) }
  hero = @{ out = Join-Path $root 'data/uploads/heroes'; prompts = [IO.File]::ReadAllText((Join-Path $root 'hero-prompts.md')) }
  ground = @{ out = Join-Path $root 'data/uploads/ground'; prompts = [IO.File]::ReadAllText((Join-Path $root 'map-prompts.md')) }
  item = @{ out = Join-Path $root 'data/uploads/items'; prompts = [IO.File]::ReadAllText((Join-Path $root 'item-prompts.md')); max = 192 }
}
foreach ($kind in $kinds.Values) { New-Item -ItemType Directory -Force $kind.out | Out-Null }
$jpeg = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$quality = New-Object Drawing.Imaging.EncoderParameters 1
$quality.Param[0] = New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality), 90L

foreach ($file in Get-ChildItem (Join-Path $root 'data/sheets') -File) {
  if ($file.Name -notmatch '^(sheet|hero|ground|item)-(\d\d)\.(png|jpe?g)$') { Write-Host "Skipped $($file.Name): name it like sheet-02.png or hero-02.png"; continue }
  $word = $Matches[1]; $number = $Matches[2]; $out = $kinds[$word].out
  if ($kinds[$word].prompts -notmatch "## $word $number\b[^\r\n]*\s+<!-- ([a-z0-9 -]+?) -->") { Write-Host "Skipped $($file.Name): no such sheet"; continue }
  $ids = $Matches[1] -split ' '
  $sheet = [Drawing.Image]::FromFile($file.FullName)
  try {
    if ([Math]::Abs($sheet.Width - $sheet.Height) -gt $sheet.Width * 0.02) { Write-Host "Skipped $($file.Name): it is not square"; continue }
    $w = $sheet.Width / 3; $h = $sheet.Height / 3
    $trim = $w * 0.012 # drops the thin line ChatGPT draws between squares
    $size = [int][Math]::Min($(if ($kinds[$word].max) { $kinds[$word].max } else { 512 }), $w - 2 * $trim)
    $made = 0
    for ($i = 0; $i -lt $ids.Count; $i++) {
      $path = Join-Path $out "$($ids[$i]).jpg"
      # Leave pictures that are newer than the sheet alone.
      if ((Test-Path $path) -and (Get-Item $path).LastWriteTime -gt $file.LastWriteTime) { continue }
      $tile = New-Object Drawing.Bitmap $size, $size
      $g = [Drawing.Graphics]::FromImage($tile)
      $g.InterpolationMode = 'HighQualityBicubic'
      $g.PixelOffsetMode = 'HighQuality'
      $from = New-Object Drawing.RectangleF (($i % 3) * $w + $trim), ([Math]::Floor($i / 3) * $h + $trim), ($w - 2 * $trim), ($h - 2 * $trim)
      $to = New-Object Drawing.RectangleF 0, 0, $size, $size
      $g.DrawImage($sheet, $to, $from, [Drawing.GraphicsUnit]::Pixel)
      $tile.Save($path, $jpeg, $quality)
      $g.Dispose(); $tile.Dispose(); $made++
    }
    Write-Host "$($file.Name): $made new pictures"
  } finally { $sheet.Dispose() }
}
Write-Host 'Restart DoR to see them.'
