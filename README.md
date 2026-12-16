![](screenshot.png)

# Finder Toolbar Utilities

A collection of tiny applications designed to enhance your Finder toolbar and boost productivity when working with files and folders.

## Installation

1. Copy the desired app (the file with the `.app` extension, e.g. `NewTxtFile.app`) to your `Applications` folder.
2. ⌘ + drag the app to Finder's toolbar.
3. (Optional) Open System Preferences > Security & Privacy > Privacy > Accessibility and add the app to the list.

## Available Utilities

### NewTxtFile
Create a new markdown file in the current folder with one click.
[Learn more](https://herrkaefer.com/2018/03/14/create-new-text-file-from-finder-toolbar/)

### OpenWithST
Open selected folder or file with [Sublime Text](https://www.sublimetext.com/) instantly.
[Learn more](https://herrkaefer.com/2020/01/19/open-folder-or-file-with-sublime-text-from-finder-toolbar/)

### CDTo
Open [iTerm2](https://iterm2.com/) and change to the current Finder directory.

### OpenWithCursor
Open selected folder or file with [Cursor](https://www.cursor.com/) in one click.

### OpenWithAntigravity
Open the selected folder, or the selected file's project, in Antigravity.

### OpenWithVSCode
Open selected folder or file with [Visual Studio Code](https://code.visualstudio.com/) instantly.
**Note:** Requires [installation of `code` command line tool](https://code.visualstudio.com/docs/setup/mac#:~:text=You%20can%20also%20run%20VS%20Code%20from%20the%20terminal%20by%20typing%20%27code%27%20after%20adding%20it%20to%20the%20path%3A).

### OpenWithPi
Open the current Finder directory in a terminal and start the [pi coding agent](https://pi.dev) there.
Uses iTerm2 when installed, otherwise falls back to Terminal.app.
**Note:** Requires the `pi` command to be installed.

### OpenWithCodex
Open the current Finder directory in the [Codex](https://developers.openai.com/codex/) desktop app as a local project.
Uses `codex app`, falling back to the app's `codex://threads/new?path=...` deep link.
**Note:** Requires the Codex desktop app (installed as `ChatGPT.app`).
