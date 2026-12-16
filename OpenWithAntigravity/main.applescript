on showError(errorMessage)
	set alertScript to "display alert \"Open with Antigravity\" message (item 1 of argv) as critical"
	set alertCommand to "/usr/bin/osascript -e " & quoted form of "on run argv" & " -e " & quoted form of alertScript & " -e " & quoted form of "end run" & " " & quoted form of errorMessage
	try
		«event sysoexec» alertCommand
	end try
end showError

on run
	set targetPath to ""
	try
		tell application "Finder"
			set selectedItems to selection
			if (count of selectedItems) is 1 then
				set targetItem to (item 1 of selectedItems) as alias
			else
				set targetItem to («class cfol» of the front «class brow») as alias
			end if
			set targetPath to POSIX path of targetItem
		end tell
	on error errorMessage
		my showError(errorMessage)
		return
	end try
	try
		set shellCommand to "APP_EXEC=$(/bin/ps -p $PPID -o command=); APP_RESOURCES=$(/usr/bin/dirname \"$(/usr/bin/dirname \"$APP_EXEC\")\")/Resources; /usr/bin/osascript -l JavaScript \"$APP_RESOURCES/open_folder.js\" " & quoted form of targetPath
		«event sysoexec» shellCommand
	on error errorMessage
		my showError(errorMessage)
	end try
	return
end run
