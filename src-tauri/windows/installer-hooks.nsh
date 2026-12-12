!macro NODIR_REGISTER_EXT EXT FILECLASS
  WriteRegStr SHCTX "Software\Classes\.${EXT}\OpenWithProgids" "${FILECLASS}" ""
  WriteRegStr SHCTX "Software\noDir\Capabilities\FileAssociations" ".${EXT}" "${FILECLASS}"
!macroend

!macro NODIR_UNREGISTER_EXT EXT FILECLASS
  DeleteRegValue SHCTX "Software\Classes\.${EXT}\OpenWithProgids" "${FILECLASS}"
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ; Register application capabilities so Windows Default Apps & "Open with -> Always"
  ; bind directly to each category ProgID and display its custom DefaultIcon.
  WriteRegStr SHCTX "Software\noDir\Capabilities" "ApplicationName" "${PRODUCTNAME}"
  WriteRegStr SHCTX "Software\noDir\Capabilities" "ApplicationDescription" "Local-first workspace for Markdown, PDF, spreadsheets, documents, notebooks, code, and media."
  WriteRegStr SHCTX "Software\RegisteredApplications" "${PRODUCTNAME}" "Software\noDir\Capabilities"

  ; Set category-specific DefaultIcons from bundled resources
  WriteRegStr SHCTX "Software\Classes\Markdown Document\DefaultIcon" "" "$\"$INSTDIR\icons\file-types\md.ico$\""
  WriteRegStr SHCTX "Software\Classes\Text Document\DefaultIcon" "" "$\"$INSTDIR\icons\file-types\txt.ico$\""
  WriteRegStr SHCTX "Software\Classes\PDF Document\DefaultIcon" "" "$\"$INSTDIR\icons\file-types\pdf.ico$\""
  WriteRegStr SHCTX "Software\Classes\Spreadsheet Document\DefaultIcon" "" "$\"$INSTDIR\icons\file-types\sheets.ico$\""
  WriteRegStr SHCTX "Software\Classes\Office Document\DefaultIcon" "" "$\"$INSTDIR\icons\file-types\docs.ico$\""
  WriteRegStr SHCTX "Software\Classes\Jupyter Notebook\DefaultIcon" "" "$\"$INSTDIR\icons\file-types\ipynb.ico$\""
  WriteRegStr SHCTX "Software\Classes\YouTube Note\DefaultIcon" "" "$\"$INSTDIR\icons\file-types\yt.ico$\""
  WriteRegStr SHCTX "Software\Classes\Source Code File\DefaultIcon" "" "$\"$INSTDIR\icons\file-types\code.ico$\""
  WriteRegStr SHCTX "Software\Classes\Image File\DefaultIcon" "" "$\"$INSTDIR\icons\file-types\image.ico$\""
  WriteRegStr SHCTX "Software\Classes\Video File\DefaultIcon" "" "$\"$INSTDIR\icons\file-types\video.ico$\""
  WriteRegStr SHCTX "Software\Classes\Audio File\DefaultIcon" "" "$\"$INSTDIR\icons\file-types\music.ico$\""

  ; Markdown
  !insertmacro NODIR_REGISTER_EXT "md" "Markdown Document"
  !insertmacro NODIR_REGISTER_EXT "markdown" "Markdown Document"

  ; Text
  !insertmacro NODIR_REGISTER_EXT "txt" "Text Document"
  !insertmacro NODIR_REGISTER_EXT "log" "Text Document"

  ; PDF
  !insertmacro NODIR_REGISTER_EXT "pdf" "PDF Document"

  ; Spreadsheets
  !insertmacro NODIR_REGISTER_EXT "xlsx" "Spreadsheet Document"
  !insertmacro NODIR_REGISTER_EXT "xls" "Spreadsheet Document"
  !insertmacro NODIR_REGISTER_EXT "xlsm" "Spreadsheet Document"
  !insertmacro NODIR_REGISTER_EXT "xlsb" "Spreadsheet Document"
  !insertmacro NODIR_REGISTER_EXT "ods" "Spreadsheet Document"
  !insertmacro NODIR_REGISTER_EXT "csv" "Spreadsheet Document"
  !insertmacro NODIR_REGISTER_EXT "tsv" "Spreadsheet Document"

  ; Docs & Presentations
  !insertmacro NODIR_REGISTER_EXT "docx" "Office Document"
  !insertmacro NODIR_REGISTER_EXT "doc" "Office Document"
  !insertmacro NODIR_REGISTER_EXT "pptx" "Office Document"
  !insertmacro NODIR_REGISTER_EXT "ppt" "Office Document"
  !insertmacro NODIR_REGISTER_EXT "ppsx" "Office Document"
  !insertmacro NODIR_REGISTER_EXT "pps" "Office Document"
  !insertmacro NODIR_REGISTER_EXT "odp" "Office Document"

  ; Jupyter Notebooks
  !insertmacro NODIR_REGISTER_EXT "ipynb" "Jupyter Notebook"

  ; YouTube Notes
  !insertmacro NODIR_REGISTER_EXT "yt" "YouTube Note"
  !insertmacro NODIR_REGISTER_EXT "ytvd" "YouTube Note"
  !insertmacro NODIR_REGISTER_EXT "ytpy" "YouTube Note"

  ; Source Code
  !insertmacro NODIR_REGISTER_EXT "py" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "js" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "ts" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "tsx" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "jsx" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "json" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "html" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "css" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "rs" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "java" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "cpp" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "c" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "sql" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "xml" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "yaml" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "yml" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "toml" "Source Code File"
  !insertmacro NODIR_REGISTER_EXT "sh" "Source Code File"

  ; Images
  !insertmacro NODIR_REGISTER_EXT "png" "Image File"
  !insertmacro NODIR_REGISTER_EXT "jpg" "Image File"
  !insertmacro NODIR_REGISTER_EXT "jpeg" "Image File"
  !insertmacro NODIR_REGISTER_EXT "gif" "Image File"
  !insertmacro NODIR_REGISTER_EXT "svg" "Image File"
  !insertmacro NODIR_REGISTER_EXT "webp" "Image File"
  !insertmacro NODIR_REGISTER_EXT "bmp" "Image File"
  !insertmacro NODIR_REGISTER_EXT "ico" "Image File"

  ; Videos
  !insertmacro NODIR_REGISTER_EXT "mp4" "Video File"
  !insertmacro NODIR_REGISTER_EXT "webm" "Video File"
  !insertmacro NODIR_REGISTER_EXT "mov" "Video File"
  !insertmacro NODIR_REGISTER_EXT "mkv" "Video File"
  !insertmacro NODIR_REGISTER_EXT "avi" "Video File"
  !insertmacro NODIR_REGISTER_EXT "m4v" "Video File"

  ; Audio
  !insertmacro NODIR_REGISTER_EXT "mp3" "Audio File"
  !insertmacro NODIR_REGISTER_EXT "wav" "Audio File"
  !insertmacro NODIR_REGISTER_EXT "ogg" "Audio File"
  !insertmacro NODIR_REGISTER_EXT "flac" "Audio File"
  !insertmacro NODIR_REGISTER_EXT "m4a" "Audio File"
  !insertmacro NODIR_REGISTER_EXT "aac" "Audio File"
  !insertmacro NODIR_REGISTER_EXT "opus" "Audio File"
  !insertmacro NODIR_REGISTER_EXT "wma" "Audio File"
  !insertmacro NODIR_REGISTER_EXT "weba" "Audio File"

  ; Refresh Windows Explorer icon cache
  !insertmacro UPDATEFILEASSOC
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  DeleteRegValue SHCTX "Software\RegisteredApplications" "${PRODUCTNAME}"
  DeleteRegKey SHCTX "Software\noDir"

  !insertmacro NODIR_UNREGISTER_EXT "md" "Markdown Document"
  !insertmacro NODIR_UNREGISTER_EXT "markdown" "Markdown Document"
  !insertmacro NODIR_UNREGISTER_EXT "txt" "Text Document"
  !insertmacro NODIR_UNREGISTER_EXT "log" "Text Document"
  !insertmacro NODIR_UNREGISTER_EXT "pdf" "PDF Document"
  !insertmacro NODIR_UNREGISTER_EXT "xlsx" "Spreadsheet Document"
  !insertmacro NODIR_UNREGISTER_EXT "xls" "Spreadsheet Document"
  !insertmacro NODIR_UNREGISTER_EXT "xlsm" "Spreadsheet Document"
  !insertmacro NODIR_UNREGISTER_EXT "xlsb" "Spreadsheet Document"
  !insertmacro NODIR_UNREGISTER_EXT "ods" "Spreadsheet Document"
  !insertmacro NODIR_UNREGISTER_EXT "csv" "Spreadsheet Document"
  !insertmacro NODIR_UNREGISTER_EXT "tsv" "Spreadsheet Document"
  !insertmacro NODIR_UNREGISTER_EXT "docx" "Office Document"
  !insertmacro NODIR_UNREGISTER_EXT "doc" "Office Document"
  !insertmacro NODIR_UNREGISTER_EXT "pptx" "Office Document"
  !insertmacro NODIR_UNREGISTER_EXT "ppt" "Office Document"
  !insertmacro NODIR_UNREGISTER_EXT "ppsx" "Office Document"
  !insertmacro NODIR_UNREGISTER_EXT "pps" "Office Document"
  !insertmacro NODIR_UNREGISTER_EXT "odp" "Office Document"
  !insertmacro NODIR_UNREGISTER_EXT "ipynb" "Jupyter Notebook"
  !insertmacro NODIR_UNREGISTER_EXT "yt" "YouTube Note"
  !insertmacro NODIR_UNREGISTER_EXT "ytvd" "YouTube Note"
  !insertmacro NODIR_UNREGISTER_EXT "ytpy" "YouTube Note"
  !insertmacro NODIR_UNREGISTER_EXT "py" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "js" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "ts" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "tsx" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "jsx" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "json" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "html" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "css" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "rs" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "java" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "cpp" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "c" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "sql" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "xml" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "yaml" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "yml" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "toml" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "sh" "Source Code File"
  !insertmacro NODIR_UNREGISTER_EXT "png" "Image File"
  !insertmacro NODIR_UNREGISTER_EXT "jpg" "Image File"
  !insertmacro NODIR_UNREGISTER_EXT "jpeg" "Image File"
  !insertmacro NODIR_UNREGISTER_EXT "gif" "Image File"
  !insertmacro NODIR_UNREGISTER_EXT "svg" "Image File"
  !insertmacro NODIR_UNREGISTER_EXT "webp" "Image File"
  !insertmacro NODIR_UNREGISTER_EXT "bmp" "Image File"
  !insertmacro NODIR_UNREGISTER_EXT "ico" "Image File"
  !insertmacro NODIR_UNREGISTER_EXT "mp4" "Video File"
  !insertmacro NODIR_UNREGISTER_EXT "webm" "Video File"
  !insertmacro NODIR_UNREGISTER_EXT "mov" "Video File"
  !insertmacro NODIR_UNREGISTER_EXT "mkv" "Video File"
  !insertmacro NODIR_UNREGISTER_EXT "avi" "Video File"
  !insertmacro NODIR_UNREGISTER_EXT "m4v" "Video File"
  !insertmacro NODIR_UNREGISTER_EXT "mp3" "Audio File"
  !insertmacro NODIR_UNREGISTER_EXT "wav" "Audio File"
  !insertmacro NODIR_UNREGISTER_EXT "ogg" "Audio File"
  !insertmacro NODIR_UNREGISTER_EXT "flac" "Audio File"
  !insertmacro NODIR_UNREGISTER_EXT "m4a" "Audio File"
  !insertmacro NODIR_UNREGISTER_EXT "aac" "Audio File"
  !insertmacro NODIR_UNREGISTER_EXT "opus" "Audio File"
  !insertmacro NODIR_UNREGISTER_EXT "wma" "Audio File"
  !insertmacro NODIR_UNREGISTER_EXT "weba" "Audio File"

  !insertmacro UPDATEFILEASSOC
!macroend
