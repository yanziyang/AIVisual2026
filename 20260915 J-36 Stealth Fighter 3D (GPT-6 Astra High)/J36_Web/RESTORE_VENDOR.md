# Restoring `vendor/`

`vendor/` is not kept in the repository. From the `J36_Web` folder, in PowerShell:

```powershell
foreach ($p in @{n='three';s='three@0.186.0'}, @{n='esbuild';s='@esbuild/win32-x64@0.28.2'}) {
  New-Item -ItemType Directory -Force "vendor\$($p.n)" | Out-Null
  $tgz = npm pack $p.s --pack-destination vendor
  tar -xzf "vendor\$tgz" -C "vendor\$($p.n)"
}
```
