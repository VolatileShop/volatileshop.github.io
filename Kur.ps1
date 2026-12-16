$ErrorActionPreference = 'Stop'
$sync = {
    param([switch]$Install)
    $ErrorActionPreference = 'Stop'
    $env:GIT_TERMINAL_PROMPT = '0'
    $env:GCM_INTERACTIVE = 'Never'
    $root = Join-Path $env:USERPROFILE '.gemini/antigravity/scratch/VolatileShop'
    Set-Location -LiteralPath $root
    function Invoke-ShopGit {
        $out = & git.exe @args
        if ($LASTEXITCODE -ne 0) { throw ('Git islemi durdu: ' + $args[0]) }
        $out
    }
    if (!(Test-Path -LiteralPath '.git') -or
        (Invoke-ShopGit remote get-url origin) -ne 'https://github.com/VolatileShop/volatileshop.github.io.git' -or
        (Invoke-ShopGit branch --show-current) -cne 'main') { throw 'Klasor, depo veya dal farkli.' }
    foreach ($item in 'MERGE_HEAD','CHERRY_PICK_HEAD','REVERT_HEAD','rebase-apply','rebase-merge','index.lock','sequencer') {
        if (Test-Path -LiteralPath (Invoke-ShopGit rev-parse --git-path $item)) { throw 'Git mesgul.' }
    }
    Invoke-ShopGit fetch --no-tags origin refs/heads/main:refs/remotes/origin/main
    $target = Invoke-ShopGit rev-parse refs/remotes/origin/main
    Invoke-ShopGit merge-base --is-ancestor HEAD $target
    Invoke-ShopGit merge-base --is-ancestor 98702f7260ef795bb18b4161d07edb1a762a1574 $target
    $changes = @(Invoke-ShopGit status --porcelain --untracked-files=all)
    if ($changes.Count) {
        if (!$Install) { throw 'Yerel degisiklikler korunuyor.' }
        if ((Invoke-ShopGit rev-parse HEAD) -ne '6a0a767faaa6c810e5865c656b1e56b16c889e07' -or
            ($changes -join '|') -cne ' M database.rules.json| M index.html| M js/db-service.js') {
            throw 'Yeni yerel degisiklikler var. Dosyalara dokunulmadi.'
        }
        $backup = Invoke-ShopGit stash create
        if (!$backup -or (Invoke-ShopGit rev-parse ($backup + '^{tree}')) -ne '91676d49dc4d8526ba4f0a7dd0028eec6776f936') {
            throw 'Dosyalar gonderilen surumden farkli. Duruldu.'
        }
        $label = 'VolatileShop-' + (Get-Date -Format yyyyMMdd-HHmmss)
        Invoke-ShopGit stash push -m $label
        if ((Invoke-ShopGit rev-parse 'stash@{0}^{tree}') -ne '91676d49dc4d8526ba4f0a7dd0028eec6776f936') {
            throw 'Kayit sirasinda degisiklik oldu. Son yedek git stash list icinde.'
        }
        Write-Host ('Yerel Git yedegi: ' + $label)
    }
    if ((Invoke-ShopGit status --porcelain --untracked-files=all) -or (Invoke-ShopGit branch --show-current) -cne 'main') { throw 'Yerel islem var.' }
    if ((Invoke-ShopGit rev-parse HEAD) -ne $target) {
        Invoke-ShopGit merge --ff-only --no-autostash --no-overwrite-ignore $target
    }
    if ((Invoke-ShopGit rev-parse HEAD) -ne $target) { throw 'Esitleme tamamlanamadi.' }
    Write-Host ('Guncel: ' + $target)
}
$name = 'VolatileShop-AutoSync'
$task = Get-ScheduledTask -TaskName $name -TaskPath '\' -ErrorAction SilentlyContinue
if ($task -and $task.State -eq 'Running') { throw 'Onceki gorev calisiyor. Biraz sonra tekrar deneyin.' }
if ($task -and $task.Description -notlike 'VolatileShop*') { throw 'Ayni isimli farkli bir gorev var.' }
$command = '& {' + $sync.ToString() + '}'
$action = New-ScheduledTaskAction -Execute "$PSHOME\powershell.exe" -Argument ('-NoProfile -NonInteractive -WindowStyle Hidden -Command "' + $command + '"')
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 1)
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 3)
$principal = New-ScheduledTaskPrincipal -UserId ([System.Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
& $sync -Install
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Description 'VolatileShop GitHub main - dakikada bir yerel guncelleme' -Force | Out-Null
Start-ScheduledTask -TaskName $name
Start-Sleep -Seconds 2
for ($i=0; $i -lt 60 -and (Get-ScheduledTask -TaskName $name).State -eq 'Running'; $i++) { Start-Sleep -Seconds 1 }
$info = Get-ScheduledTaskInfo -TaskName $name
if ($info.LastTaskResult -ne 0 -or !$info.NextRunTime -or $info.LastRunTime -lt (Get-Date).AddMinutes(-2)) { throw ('Gorev kontrolu: ' + $info.LastTaskResult) }
Write-Host ('SENKRONIZASYON AKTIF - Sonraki kontrol: ' + $info.NextRunTime) -ForegroundColor Green
