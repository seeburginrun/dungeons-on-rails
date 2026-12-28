# Cuts data/sheets/sheet-NN.png into monster portraits and hero-NN.png into hero portraits,
# ground-NN.png into map textures item-NN.png into item pictures and spell-NN.png into spell pictures, using the ids in the -prompts.md files.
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
$kinds.prop = @{ out = Join-Path $root 'data/uploads/props'; prompts = [IO.File]::ReadAllText((Join-Path $root 'prop-prompts.md')); cut = $true; max = 256 }
$kinds.decor = @{ out = Join-Path $root 'data/uploads/decor'; prompts = [IO.File]::ReadAllText((Join-Path $root 'decor-prompts.md')); cut = $true; max = 192 }
$kinds.spell = @{ out = Join-Path $root 'data/uploads/spells'; prompts = [IO.File]::ReadAllText((Join-Path $root 'spell-prompts.md')); max = 192 }
$world = [IO.File]::ReadAllText((Join-Path $root 'world-prompts.md'))
foreach ($k in 'sheet', 'hero', 'item') { $kinds[$k].prompts += $world }
# Turns the flat pink background see-through, and takes the pink tint off the edges.
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
public static class Pink {
  public static void Cut(Bitmap b) {
    var d = b.LockBits(new Rectangle(0, 0, b.Width, b.Height), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
    var p = new byte[d.Stride * b.Height]; Marshal.Copy(d.Scan0, p, 0, p.Length);
    for (int i = 0; i < p.Length; i += 4) {
      int pink = Math.Min(p[i], p[i + 2]) - p[i + 1];
      if (pink <= 40) continue;
      double keep = Math.Max(0, 1 - (pink - 40) / 150.0);
      p[i + 3] = (byte)(255 * keep);
      p[i] = (byte)Math.Min(p[i], p[i + 1] + 40); p[i + 2] = (byte)Math.Min(p[i + 2], p[i + 1] + 40);
    }
    Marshal.Copy(p, 0, d.Scan0, p.Length); b.UnlockBits(d);
  }
}
'@
foreach ($kind in $kinds.Values) { New-Item -ItemType Directory -Force $kind.out | Out-Null }
$jpeg = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$quality = New-Object Drawing.Imaging.EncoderParameters 1
$quality.Param[0] = New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality), 90L

foreach ($file in Get-ChildItem (Join-Path $root 'data/sheets') -File) {
  if ($file.Name -notmatch '^(sheet|hero|ground|item|prop|spell|decor)-(\d\d)\.(png|jpe?g)$') { Write-Host "Skipped $($file.Name): name it like sheet-02.png or hero-02.png"; continue }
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
      $path = Join-Path $out "$($ids[$i]).$(if ($kinds[$word].cut) { 'png' } else { 'jpg' })"
      # Leave pictures that are newer than the sheet alone.
      if ((Test-Path $path) -and (Get-Item $path).LastWriteTime -gt $file.LastWriteTime) { continue }
      $tile = New-Object Drawing.Bitmap $size, $size
      $g = [Drawing.Graphics]::FromImage($tile)
      $g.InterpolationMode = 'HighQualityBicubic'
      $g.PixelOffsetMode = 'HighQuality'
      $from = New-Object Drawing.RectangleF (($i % 3) * $w + $trim), ([Math]::Floor($i / 3) * $h + $trim), ($w - 2 * $trim), ($h - 2 * $trim)
      $to = New-Object Drawing.RectangleF 0, 0, $size, $size
      $g.DrawImage($sheet, $to, $from, [Drawing.GraphicsUnit]::Pixel)
      if ($kinds[$word].cut) { [Pink]::Cut($tile); $tile.Save($path, [Drawing.Imaging.ImageFormat]::Png) } else { $tile.Save($path, $jpeg, $quality) }
      $g.Dispose(); $tile.Dispose(); $made++
    }
    Write-Host "$($file.Name): $made new pictures"
  } finally { $sheet.Dispose() }
}
Write-Host 'Restart DoR to see them.'
