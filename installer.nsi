Unicode true
Name "MoldStudio"
OutFile "dist\MoldStudio-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\MoldStudio"
RequestExecutionLevel user
SetCompressor /SOLID lzma

!include "MUI2.nsh"
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Turkish"

Section "MoldStudio"
    SetShellVarContext current
    SetOutPath "$INSTDIR"
    File /r "dist\MoldStudio\*"
    WriteUninstaller "$INSTDIR\Uninstall.exe"
    CreateDirectory "$SMPROGRAMS\MoldStudio"
    CreateShortcut "$SMPROGRAMS\MoldStudio\MoldStudio.lnk" "$INSTDIR\MoldStudio.exe"
    CreateShortcut "$SMPROGRAMS\MoldStudio\Uninstall.lnk" "$INSTDIR\Uninstall.exe"
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MoldStudio" "DisplayName" "MoldStudio"
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MoldStudio" "DisplayVersion" "0.10.0-dev"
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MoldStudio" "Publisher" "Vita Gratia"
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MoldStudio" "UninstallString" '"$INSTDIR\Uninstall.exe"'
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MoldStudio" "DisplayIcon" "$INSTDIR\MoldStudio.exe"
    WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MoldStudio" "NoModify" 1
    WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MoldStudio" "NoRepair" 1
SectionEnd

Section "Uninstall"
    SetShellVarContext current
    Delete "$SMPROGRAMS\MoldStudio\MoldStudio.lnk"
    Delete "$SMPROGRAMS\MoldStudio\Uninstall.lnk"
    RMDir "$SMPROGRAMS\MoldStudio"
    Delete "$INSTDIR\MoldStudio.exe"
    Delete "$INSTDIR\THIRD-PARTY-NOTICES.txt"
    RMDir /r "$INSTDIR\_internal"
    Delete "$INSTDIR\Uninstall.exe"
    RMDir "$INSTDIR"
    DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MoldStudio"
SectionEnd
