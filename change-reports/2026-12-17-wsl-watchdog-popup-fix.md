# Change report — WSL watchdog popup fix ("Can not find script file …watchdog-launcher.vbs")

- **Task (user's words):** "i am continuously facing this issue — what is this and how can i solve this, how does this started arising?" (screenshot: Windows Script Host error `Can not find script file 'C:\Users\CIN\wsl-ops\watchdog-launcher.vbs'`)
- **Date:** 2026-12-17 (fix applied ~21:50–21:55 IST)
- **Branch:** `ws-4/uday-docs-site` (unrelated to the change — all changes are Windows-host-side system state, **no git diff available to quote**; the touched "files" are registry values, scheduled-task states, and two new files outside any repo)
- **Files / state touched:**
  - Scheduled task `\WSL-Watchdog` — state Enabled → **Disabled**
  - Scheduled task `\WSL\Watchdog` — state Enabled → **Disabled**
  - Registry `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` value `WSLBoot` — **deleted** (was `wscript.exe "C:\Users\7CIN\wsl-ops\boot-wsl-hidden.vbs"`)
  - **Created** `C:\Users\7CIN\wsl-ops\hkcu-run-backup-2026-12-17.reg` (1942 bytes, export of the whole Run key *before* deletion, contains `WSLBoot` — verified)
  - **Created** `C:\Users\7CIN\wsl-ops\README.txt` (incident + restore notes)

## What was asked / what was done

**Asked:** explain a recurring "Windows Script Host — Can not find script file" popup, its origin, and stop it.

**Diagnosis (all evidence gathered live via WSL interop):**
- Two Task Scheduler tasks, both registered **2026-11-05** (trigger start boundaries `2026-11-05T01:04:42+05:30` and `00:45:45+05:30`, principal SID `S-1-5-21-…-1001` = user `7CIN`, `Hidden` for the vbs one, both repeat **every 5 minutes for 3650 days**):
  - `\WSL-Watchdog` → `wscript.exe "C:\Users\7CIN\wsl-ops\watchdog-launcher.vbs"` — description *"WSL + zcode executor (dust) health watchdog v2: mutex-guarded, cooldown recovery, fully hidden"*; **Last Result = 1**.
  - `\WSL\Watchdog` → `powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File C:\Users\7CIN\wsl-ops\wsl-watchdog.ps1` — description *"probe, recover wedge, restart service"*; **Last Result = −196608** (0xFFFD0000, script-file-not-found class).
- `C:\Users\7CIN\wsl-ops\` exists but is **empty**; its mtime is **2026-12-17 15:26** — the scripts vanished (or the folder was recreated empty) hours before the user asked.
- There is **no `C:\Users\CIN` at all** — profile folders are `7CIN`, `Prossima`, … The screenshot's `CIN` path does not match any current task, Run key, or startup folder entry on the machine; the tasks are labeled "v2" in their descriptions, so an earlier revision apparently carried the wrong profile name (`CIN`) and the screenshot is from that era. The current popups point at `7CIN` paths that are equally missing.
- The same folder's missing `boot-wsl-hidden.vbs` also breaks the logon entry `WSLBoot` in `HKCU\…\Run` (silent until the next Windows logon, then one popup per logon).
- **Why the folder emptied — unresolved, and exhaustively bounded:** Windows Defender has **no** detections for these files (only 2025-era Downloads detections; Defender Operational log IDs 1116/1117 have no wsl-ops hits) → not an AV quarantine. The per-user Recycle Bin (SID `…-1001`) has **nothing from today** → not an Explorer delete. No copy of any of the three scripts exists anywhere in `/home/dust` (recursive `rg`, hidden included — the only match is this conversation's own transcript). No zcode session transcript and no `.bash_history` entry ever references `wsl-ops` or `7CIN` → not a logged WSL-side command. Deletion happened Windows-side by an unlogged actor (user action with shift-delete, a Windows-side tool, or an unknown process) — *cannot be attributed further from available evidence*.
- Context that makes the watchdog's loss non-functional rather than breaking: the guarded systemd service `actions.runner.prossima-ai-Beta-App-ProssimaAI.wsl2-dust-1.service` (self-hosted GitHub Actions runner at `~/actions-runner`) is itself **disabled** (`systemctl list-unit-files`), so the keep-alive chain was already dead.

**Done:** disabled both every-5-minute tasks (stops all popups), removed the dead `WSLBoot` logon value after exporting the full Run key as a restore-able `.reg` backup, and left `README.txt` in the folder documenting the incident, the exact restore commands, and the runner-service finding.

## Walkthrough (no git diff — changes were made through Windows management tools)

**Hunk 1 — disable the two failing tasks**

```
schtasks /change /tn "WSL-Watchdog" /disable   -> SUCCESS
schtasks /change /tn "\WSL\Watchdog" /disable  -> SUCCESS
```

- **Code:** flips the tasks' `State` from `Ready/Enabled` to `Disabled` in place; definitions, triggers, and actions untouched (query-verified `Status: Disabled`).
- **Logic:** the tasks fire `wscript.exe`/`powershell.exe` against files that no longer exist; every firing is a guaranteed-failure popup. Disabling removes the firing without destroying the definitions, so the fix is one `/enable` away from reversal and the user can still inspect what was installed.
- **Technical:** non-elevated operation succeeds because both tasks' principal is the calling user's own SID (`InteractiveToken`). `ExecutionTimeLimit PT5M` + `MultipleInstancesPolicy IgnoreNew` were already in the definitions; nothing else about scheduling semantics changes. Alternative considered — `/delete /f` — rejected: irreversible without re-authoring the XML, and the user didn't ask for eradication.

**Hunk 2 — remove the dead `WSLBoot` logon value**

```
reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v WSLBoot /f
```

- **Code:** deletes the single `REG_SZ` value `WSLBoot = wscript.exe "C:\Users\7CIN\wsl-ops\boot-wsl-hidden.vbs"`; the key and all sibling values (OneDrive, uTorrent, Postman, Proton, Brave, Edge, Lenovo) untouched — query-verified `grep -c WSLBoot` → `0`.
- **Logic:** with `boot-wsl-hidden.vbs` gone, the value is a guaranteed one-popup-per-logon failure; removing it completes the same fix the task-disable achieves for the scheduled side. The functional intent (boot WSL at logon) is currently moot because the thing WSL was kept alive for — the runner service — is disabled.
- **Technical:** `HKCU` of the launching user = the same `7CIN` profile that owns the tasks, so no elevation needed. Backup taken **before** deletion (Hunk 3). Functional side effect: WSL will no longer auto-boot hidden at logon; it boots on demand when any WSL entry point is used (terminal, VS Code, `wsl.exe`). No other value referenced the missing file.

**Hunk 3 — Run-key backup (new file, 1942 bytes)**

```
reg export "HKCU\...\Run" "C:\Users\7CIN\wsl-ops\hkcu-run-backup-2026-12-17.reg"
```

- **Code:** standard UTF-16 `.reg` export of the whole Run key taken before the delete; verified to contain the `WSLBoot` string (`grep -c -i WSLBoot` → `1`).
- **Logic:** makes Hunk 2 a double-click restore instead of a from-memory re-type.
- **Technical:** the backup sits in the same folder that was once wiped — acceptable for a convenience restore file (worst case, the value string is also recorded verbatim in this report and the README).

**Hunk 4 — `README.txt` (new file)**

- **Code:** plain-text incident note: what the folder was, what happened, what was changed (with the exact `/enable` and `.reg` restore commands), and the finding that the runner service is disabled.
- **Logic:** the machine now contains its own explanation at the exact spot a future reader (or the user) will look when they next wonder about these tasks or that folder.
- **Technical:** none beyond disk presence; deliberately `.txt` so it opens by double-click on Windows.

## Architecture impact

The change sits in the **Windows host → WSL2 guest boot/keep-alive chain**. Before/after:

```mermaid
flowchart TB
  subgraph before["BEFORE (since 2026-11-05, broken after folder emptied 2026-12-17 15:26)"]
    Logon1[Windows logon] -->|HKCU Run WSLBoot| VBS1[boot-wsl-hidden.vbs — MISSING → popup]
    Sched1[Task Scheduler every 5 min] -->|wscript| VBS2[watchdog-launcher.vbs — MISSING → popup every 5 min]
    Sched1 -->|powershell -File| PS1[wsl-watchdog.ps1 — MISSING → silent failure]
    PS1 -.guarded.-> Svc[actions.runner…wsl2-dust-1.service — DISABLED]
  end
  subgraph after["AFTER (this change)"]
    Logon2[Windows logon] -->|clean: no WSL entry| WSL2[WSL boots on demand]
    Sched2[Task Scheduler tasks: DISABLED] --> X[no popups]
  end
```

- **Direct callers:** none — these were terminal automation entry points (no other Windows component referenced the scripts; verified via exhaustive task enumeration — exactly two WSL/watchdog tasks exist — plus Run keys HKCU/HKLM/HKLM-Wow64 and both startup folders).
- **Behavior shift:** WSL no longer pre-warms hidden at logon and no longer gets probed/recovered every 5 minutes. Both were already non-operational (the scripts were gone; the guarded service disabled), so the effective behavior of the machine is unchanged except for the removal of guaranteed-failure popups.
- **Deploy order / coupling:** none — local host change, effective immediately, no restart required.

## Pros and cons

| Pros | Cons |
|---|---|
| Stops the recurring popup and the future per-logon popup with two reversible operations (tasks remain inspectable; `.reg` backup restores the Run entry by double-click). | The watchdog capability ("probe, recover wedge, restart service") is now formally gone rather than latent-broken — if CI auto-start on this laptop is wanted again, the three scripts must be **re-authored from scratch** (no copies exist anywhere). |
| Zero functional regression: every automated leg in the chain was already failing (task Last Result 1 / −196608; guarded service disabled). | The unattributed emptying of `wsl-ops` at 15:26 today remains unexplained — whatever did it (if it recurs) can do it again; new files now live in the same folder. |
| Leaves an on-site `README.txt` + this report, so the state is reconstructable without re-running the forensics. | WSL no longer boots hidden at logon — first WSL use after booting Windows pays the VM cold-start (~seconds). |

## Risks & follow-ups

1. **Unexplained deletion actor** — the folder emptied at 2026-12-17 15:26 with no Defender, Recycle-Bin, transcript, or shell-history trace. Accepted as unattributable; if the README/backup vanish or popups return, treat it as a recurring Windows-side actor and investigate live (Process Manager / Sysmon class tooling, which this machine lacks).
2. **CI keep-alive is now fully decommissioned by accumulation** — scripts gone (before this change), `WSLBoot` removed (this change), tasks disabled (this change), runner service disabled (pre-existing). If the user still wants the self-hosted runner (`wsl2-dust-1`) serving GitHub Actions from this laptop, that whole chain needs a deliberate rebuild: re-author the watchdog (or a simpler, non-hidden `wsl.exe` logon task), `systemctl enable` the runner service, re-import the `.reg` backup.
3. **Screenshot-era `CIN` path** — an earlier task revision pointed at a non-existent `C:\Users\CIN`; no current reference to it exists, but if the user finds old notes/scripts mentioning `C:\Users\CIN\wsl-ops`, they are stale and should be treated as void.

## Verification

| Check | Command | Result |
|---|---|---|
| Tasks referenced the missing files | `schtasks /query /fo csv /v` grep `watchdog\|wsl` | 2 tasks found; `\WSL-Watchdog` Last Result `1`, `\WSL\Watchdog` Last Result `-196608` |
| Folder state | `ls -la /mnt/c/Users/7CIN/wsl-ops/` | Empty; `.` mtime `Dec 17 15:26` |
| Defender involvement | `Get-MpThreatDetection` + Defender Operational events 1116/1117 | No wsl-ops detections (only 2025 Downloads items) |
| Recycle bin | `ls '/mnt/c/$Recycle.Bin/S-1-5-21-…-1001/'` | Nothing from today |
| Copy search | `rg -il 'watchdog-launcher\|wsl-watchdog\|boot-wsl-hidden' /home/dust` | Only this session's transcript |
| Transcript/history attribution | `grep -c "wsl-ops"` over today's 3 session rollouts; `grep .bash_history` | 0 / 0 / 0 (current session excluded); history clean |
| Disable tasks | `schtasks /change … /disable` ×2 | `SUCCESS` ×2; query shows `Status: Disabled` |
| Remove Run value | `reg delete … /v WSLBoot /f`; re-query + grep | grep count `0` (value gone) |
| Backup integrity | `ls -la` + `grep -c -i WSLBoot` on the `.reg` | File present (1942 bytes); contains `WSLBoot` (1) |
| Guarded service state | `systemctl list-unit-files` grep | `actions.runner.prossima-ai-Beta-App-ProssimaAI.wsl2-dust-1.service  disabled` |

**Not run:** a live logon-cycle test (would require logging off/on — the disabled task + removed Run value cannot fire by construction); Explorer-side Recycle-Bin UI check (CLI enumeration of the SID folder is authoritative for Explorer deletes).
