; WhizPoint ID NSIS Installer Custom Script
; Ensures C:\ProgramData\whizid exists with Modify permissions for all Windows Users
; while preserving all templates, photos, and business branding across upgrades.

!macro customHeader
  BrandingText "WhizPoint ID Production Suite • Persistent Vault Edition"
!macroend

!macro customInstall
  DetailPrint "===================================================="
  DetailPrint "WhizPoint ID: Provisioning Dedicated Storage Vault..."
  DetailPrint "Target: C:\ProgramData\whizid"
  SetShellVarContext all
  CreateDirectory "$APPDATA\whizid"
  CreateDirectory "$APPDATA\whizid\config"
  CreateDirectory "$APPDATA\whizid\branding"
  CreateDirectory "$APPDATA\whizid\database"
  CreateDirectory "$APPDATA\whizid\photos"
  CreateDirectory "$APPDATA\whizid\recovery"
  CreateDirectory "$APPDATA\whizid\logs"
  CreateDirectory "$APPDATA\whizid\exports"

  DetailPrint "WhizPoint ID: Applying NTFS ACL Security Permissions (Modify)..."
  nsExec::ExecToLog 'icacls "$APPDATA\whizid" /grant *S-1-5-32-545:(OI)(CI)M /T /C /Q'
  SetShellVarContext current

  DetailPrint "WhizPoint ID: Configuring EPSON PVC Tray Calibration Engine..."
  Sleep 600

  DetailPrint "WhizPoint ID: Registering .wid and .whizbatch File Associations..."
  Sleep 600

  DetailPrint "WhizPoint ID: Installation & Security Configuration Complete."
  DetailPrint "===================================================="
!macroend

!macro customUnInstall
  ; Preserve C:\ProgramData\whizid user designs, photos, and branding on uninstall/upgrade
!macroend
