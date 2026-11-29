$global:Base = "http://127.0.0.1:8000/api"

function Masuk($email) {
  try {
    $global:r = Invoke-RestMethod -Method Post -Uri "$Base/login" -Headers @{Accept="application/json"} -Body @{email=$email; password="password"} -ErrorAction Stop
    $global:h = @{Accept="application/json"; Authorization="Bearer $($global:r.token)"}
    "Masuk sebagai: $email"
  } catch {
    $global:h = @{Accept="application/json"}
    "GAGAL MASUK ($email): " + $_.Exception.Message + " -- cek MySQL (XAMPP) dan php artisan serve"
  }
}

function Panggil($method, $path, $body) {
  try { Invoke-RestMethod -Method $method -Uri "$Base/$path" -Headers $global:h -Body $body }
  catch {
    $b = (New-Object IO.StreamReader($_.Exception.Response.GetResponseStream())).ReadToEnd()
    "DITOLAK: " + $_.Exception.Response.StatusCode.value__
    if ($b.TrimStart().StartsWith("{")) { $b.Substring(0, [Math]::Min(300, $b.Length)) } else { "(error server, cek storage\logs\laravel.log)" }
  }
}
