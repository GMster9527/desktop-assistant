; Shared by the per-user installer and electron-builder's NSIS hooks.
!include "LogicLib.nsh"
!include "Win\COM.nsh"
!define BH_VERB "Software\Classes\lnkfile\shell\com.ruiku.desktop-assistant.uninstall"
!define BH_RUN "Software\Microsoft\Windows\CurrentVersion\Run"
!define BH_APPROVED "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run"

; Inspect the saved target without resolving or launching the shortcut. Result in $4.
!macro BHReadShortcut link
  StrCpy $4 ""
  ${If} ${FileExists} "${link}"
    !insertmacro ComHlpr_CreateInProcInstance ${CLSID_ShellLink} ${IID_IShellLink} r0 ""
    ${If} $0 P<> 0
      ${IUnknown::QueryInterface} $0 '("${IID_IPersistFile}",.r1)'
      ${If} $1 P<> 0
        StrCpy $3 "${link}"
        ${IPersistFile::Load} $1 '(r3,0).r2'
        ${If} $2 = 0
          ${IShellLink::GetPath} $0 '(.r4,${NSIS_MAX_STRLEN},0,0).r2'
          ${If} $2 != 0
            StrCpy $4 ""
          ${EndIf}
        ${EndIf}
        ${IUnknown::Release} $1 ""
      ${EndIf}
      ${IUnknown::Release} $0 ""
    ${EndIf}
  ${EndIf}
!macroend

!macro BHRegisterDesktopUninstall link exe
  !insertmacro BHReadShortcut "${link}"
  ${If} $4 == "${exe}"
    ; Write the exact desktop path and non-default flag before publishing the verb.
    ClearErrors
    WriteRegStr HKCU "${BH_VERB}" "AppliesTo" 'System.ItemPathDisplay:="${link}"'
    WriteRegStr HKCU "${BH_VERB}" "NeverDefault" ""
    WriteRegStr HKCU "${BH_VERB}" "MultiSelectModel" "Single"
    WriteRegStr HKCU "${BH_VERB}" "MUIVerb" "卸载黑洞助理"
    WriteRegStr HKCU "${BH_VERB}" "Icon" '"${exe}",0'
    ${IfNot} ${Errors}
      WriteRegStr HKCU "${BH_VERB}\command" "" '"${exe}" --uninstall'
    ${Else}
      DeleteRegKey HKCU "${BH_VERB}"
    ${EndIf}
    System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  ${EndIf}
!macroend

!macro BHUnregisterDesktopUninstall exe
  ReadRegStr $0 HKCU "${BH_VERB}\command" ""
  ${If} $0 == '"${exe}" --uninstall'
    DeleteRegKey HKCU "${BH_VERB}"
    System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  ${EndIf}
!macroend

; Match an entire executable path, allowing quotes and optional arguments.
!macro BHMatchRunTarget exe
  StrCpy $5 "${exe}"
  StrCpy $6 $3 1
  ${If} $6 == '"'
    StrCpy $5 '"$5"'
  ${EndIf}
  StrLen $6 $5
  StrCpy $7 $3 $6
  ${If} $7 == $5
    StrCpy $7 $3 1 $6
    ${If} $7 == ""
    ${OrIf} $7 == " "
    ${OrIf} $7 == "$\t"
      Goto bhDeleteRun
    ${EndIf}
  ${EndIf}
!macroend

!macro BHRemoveStartup exe
  StrCpy $1 0
  bhCheckRun:
    ClearErrors
    EnumRegValue $2 HKCU "${BH_RUN}" $1
    IfErrors bhDoneRun
    ReadRegStr $3 HKCU "${BH_RUN}" "$2"
    IfErrors bhNextRun
    !insertmacro BHMatchRunTarget "${exe}"
    !insertmacro BHMatchRunTarget "$INSTDIR\桌面私人助理.exe"
  bhNextRun:
    IntOp $1 $1 + 1
    Goto bhCheckRun
  bhDeleteRun:
    DeleteRegValue HKCU "${BH_RUN}" "$2"
    IfErrors bhNextRun
    DeleteRegValue HKCU "${BH_APPROVED}" "$2"
    ; The next entry moves into the deleted entry's slot.
    Goto bhCheckRun
  bhDoneRun:
    ClearErrors
!macroend

!macro customInstall
  ${If} $installMode == "CurrentUser"
  ${AndIfNot} ${isNoDesktopShortcut}
    !insertmacro BHRegisterDesktopUninstall "$newDesktopLink" "$appExe"
  ${EndIf}
!macroend

!macro customUnInstall
  ${If} $installMode == "CurrentUser"
    !insertmacro BHUnregisterDesktopUninstall "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    ${IfNot} ${isUpdated}
      !insertmacro BHRemoveStartup "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    ${EndIf}
  ${EndIf}
!macroend
