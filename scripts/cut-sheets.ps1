# Cuts data/sheets/sheet-NN.png into monster portraits and hero-NN.png into hero portraits,
# piece-NN.png into pixel characters for the map, ground-NN.png into map textures, item-NN.png into item pictures and spell-NN.png into spell pictures, using the ids in the -prompts.md files.
# Run on Windows from the project folder: npm run portraits
# Only one kind: npm run portraits -- piece
param([string]$only)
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
$kinds.piece = @{ out = Join-Path $root 'data/uploads/pieces'; prompts = [IO.File]::ReadAllText((Join-Path $root 'piece-prompts.md')); cut = $true; pixels = 75 }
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
  // One picture of a 4 x 4 sheet, on a real grid of n x n pixels. Characters stand on the bottom row, webs hang in the top left corner, other things sit in the middle.
  public static Bitmap Piece(Bitmap sheet, int index, int n, string id) {
    int w = sheet.Width / 4, h = sheet.Height / 4, x0 = index % 4 * w, y0 = index / 4 * h;
    var d = sheet.LockBits(new Rectangle(x0, y0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    var p = new byte[d.Stride * h]; for (int y = 0; y < h; y++) Marshal.Copy(d.Scan0 + y * d.Stride, p, y * d.Stride, w * 4);
    int stride = d.Stride; sheet.UnlockBits(d);
    // Each new pixel is the middle colour of the block it stands for, so soft edges between blocks do not smear it.
    var c = new Color[n, n]; var full = new bool[n, n];
    for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) {
      var some = new System.Collections.Generic.List<int[]>(); int all = 0;
      for (int j = y * h / n; j < (y + 1) * h / n; j++) for (int i = x * w / n; i < (x + 1) * w / n; i++) {
        int k = j * stride + i * 4, b = p[k], g = p[k + 1], r = p[k + 2]; all++;
        if (Math.Min(r, b) - g > 105 && r > 130 && b > 130) continue;
        some.Add(new[] { r, g, b, r * 3 + g * 6 + b });
      }
      if (some.Count * 2 <= all) continue;
      some.Sort((a, b) => a[3] - b[3]); var m = some[some.Count / 2];
      // Pink that bled into a dark edge goes grey.
      if (Math.Min(m[0], m[2]) - m[1] > 60 && m[1] < 60) m[0] = m[2] = m[1] + 12;
      full[x, y] = true; c[x, y] = Color.FromArgb(Math.Min(255, m[0] / 8 * 8 + 4), Math.Min(255, m[1] / 8 * 8 + 4), Math.Min(255, m[2] / 8 * 8 + 4));
    }
    // Crumbs of a neighbour that reach over the side go.
    var seen = new bool[n, n]; int l = n, rr = -1, top = n, bottom = -1;
    for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) {
      if (!full[x, y] || seen[x, y]) continue;
      var part = new System.Collections.Generic.List<Point>(); var todo = new System.Collections.Generic.Stack<Point>(); todo.Push(new Point(x, y)); seen[x, y] = true; bool side = false;
      while (todo.Count > 0) { var q = todo.Pop(); part.Add(q); side |= q.X == 0 || q.Y == 0 || q.X == n - 1 || q.Y == n - 1;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { int a = q.X + i, b = q.Y + j; if (a >= 0 && b >= 0 && a < n && b < n && full[a, b] && !seen[a, b]) { seen[a, b] = true; todo.Push(new Point(a, b)); } } }
      if (part.Count < 4 || (side && part.Count < 60)) { foreach (var q in part) full[q.X, q.Y] = false; continue; }
      foreach (var q in part) { l = Math.Min(l, q.X); rr = Math.Max(rr, q.X); top = Math.Min(top, q.Y); bottom = Math.Max(bottom, q.Y); }
    }
    var made = new Bitmap(n, n, PixelFormat.Format32bppArgb); if (bottom < 0) return made;
    int dx = (n - (rr - l + 1)) / 2 - l, dy = n - 1 - bottom;
    if (id.EndsWith("-decor-web")) { dx = -l; dy = -top; } else if (id.Contains("-prop-") || id.Contains("-decor-")) dy = (n - (bottom - top + 1)) / 2 - top;
    // Characters get room round them for a pale rim. Things keep their size and get the dark line only.
    bool thing = id.Contains("-prop-") || id.Contains("-decor-"); int room = thing ? 0 : 4, m2 = n + 2 * room;
    if (id.EndsWith("-decor-web")) { for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) if (full[x, y]) made.SetPixel(x + dx, y + dy, c[x, y]); return made; }
    made.Dispose(); made = new Bitmap(m2, m2, PixelFormat.Format32bppArgb);
    Func<int, int, bool> on = (x, y) => { x -= dx + room; y -= dy + room; return x >= 0 && y >= 0 && x < n && y < n && full[x, y]; };
    for (int y = 0; y < m2; y++) for (int x = 0; x < m2; x++) {
      if (on(x, y)) {
        // Light from the top left: brighter near that side, darker near the other, so the shape looks round.
        double k = 1; for (int s = 6; s > 1; s--) { if (!on(x - s, y - s)) k = 1 + (8 - s) * 0.035; } for (int s = 7; s > 1; s--) { if (!on(x + s, y + s)) { k = 1 - (9 - s) * 0.05; } }
        var q = c[x - dx - room, y - dy - room]; made.SetPixel(x, y, Color.FromArgb((int)Math.Min(255, q.R * k), (int)Math.Min(255, q.G * k), (int)Math.Min(255, q.B * k))); continue;
      }
      double near = 99; for (int j = -4; j <= 4; j++) for (int i = -4; i <= 4; i++) if (on(x + i, y + j)) near = Math.Min(near, Math.Sqrt(i * i + j * j));
      if (near < 1.2) made.SetPixel(x, y, Color.FromArgb(24, 16, 20)); else if (!thing && near < 2.5) made.SetPixel(x, y, Color.FromArgb(255, 244, 214));
    }
    return made;
  }
}
'@
foreach ($kind in $kinds.Values) { New-Item -ItemType Directory -Force $kind.out | Out-Null }
$jpeg = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$quality = New-Object Drawing.Imaging.EncoderParameters 1
$quality.Param[0] = New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality), 90L

foreach ($file in Get-ChildItem (Join-Path $root 'data/sheets') -File) {
  if ($file.Name -notmatch '^(sheet|hero|ground|item|prop|spell|decor|piece)-(\d\d)\.(png|jpe?g)$') { Write-Host "Skipped $($file.Name): name it like sheet-02.png or hero-02.png"; continue }
  $word = $Matches[1]; $number = $Matches[2]; if ($only -and $word -ne $only) { continue } $out = $kinds[$word].out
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
      if ($kinds[$word].pixels) { $tile = [Pink]::Piece($sheet, $i, $kinds[$word].pixels, $ids[$i]); $tile.Save($path, [Drawing.Imaging.ImageFormat]::Png); $tile.Dispose(); $made++; continue }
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
