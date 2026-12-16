ObjC.import("AppKit");
ObjC.import("Foundation");
ObjC.import("stdlib");

function unwrap(value) {
  return ObjC.unwrap(value);
}

function homeDirectory() {
  const environment = $.NSProcessInfo.processInfo.environment;
  const envHome = environment.objectForKey("HOME");
  return envHome.isNil() ? unwrap($.NSHomeDirectory()) : unwrap(envHome);
}

function canonicalPath(path) {
  const standardized = unwrap(
    $.NSString.stringWithString(path).stringByStandardizingPath,
  );
  const resolved = unwrap(
    $.NSURL.fileURLWithPath(standardized)
      .URLByResolvingSymlinksInPath.URLByStandardizingPath.path,
  );
  const result = resolved || standardized;
  return result.length > 1 ? result.replace(/\/+$/, "") : result;
}

function fileUriForPath(path) {
  let uri = unwrap($.NSURL.fileURLWithPath(path).absoluteString);
  if (uri.length > "file:///".length && uri.endsWith("/")) {
    uri = uri.slice(0, -1);
  }
  return uri;
}

function pathForFileUri(uri) {
  if (typeof uri !== "string" || !uri.startsWith("file://")) {
    return null;
  }

  const url = $.NSURL.URLWithString(uri);
  if (!url.isNil() && !url.path.isNil()) {
    return canonicalPath(unwrap(url.path));
  }

  try {
    return canonicalPath(decodeURIComponent(uri.slice("file://".length)));
  } catch (_error) {
    return null;
  }
}

function readText(path) {
  const text = $.NSString.stringWithContentsOfFileEncodingError(
    path,
    $.NSUTF8StringEncoding,
    $(),
  );
  return text.isNil() ? null : unwrap(text);
}

function pathExists(path) {
  return $.NSFileManager.defaultManager.fileExistsAtPath(path);
}

function isDirectory(path) {
  const isDirectory = Ref();
  const exists = $.NSFileManager.defaultManager.fileExistsAtPathIsDirectory(
    path,
    isDirectory,
  );
  return exists && isDirectory[0];
}

function parentPath(path) {
  return canonicalPath(
    unwrap(
      $.NSString.stringWithString(path).stringByDeletingLastPathComponent,
    ),
  );
}

function writeText(path, content) {
  const text = $(content);
  if (
    !text.writeToFileAtomicallyEncodingError(
      path,
      true,
      $.NSUTF8StringEncoding,
      $(),
    )
  ) {
    throw new Error(`Cannot write ${path}`);
  }
}

function loadProjects(projectsDir) {
  const fileManager = $.NSFileManager.defaultManager;
  if (!fileManager.fileExistsAtPath(projectsDir)) {
    return [];
  }

  const listing = fileManager.contentsOfDirectoryAtPathError(projectsDir, $());
  if (listing.isNil()) {
    return [];
  }

  const projects = [];
  for (const filename of ObjC.deepUnwrap(listing)) {
    if (!filename.endsWith(".json")) {
      continue;
    }

    const file = `${projectsDir}/${filename}`;
    const text = readText(file);
    if (text === null) {
      continue;
    }

    try {
      const project = JSON.parse(text);
      if (project && typeof project === "object") {
        projects.push({ file, project });
      }
    } catch (_error) {
      // An unrelated malformed project should not block opening another one.
    }
  }
  return projects;
}

function folderUriOfResource(resource) {
  if (!resource || typeof resource !== "object") {
    return null;
  }
  if (typeof resource.folderUri === "string") {
    return resource.folderUri;
  }
  if (
    resource.gitFolder &&
    typeof resource.gitFolder.folderUri === "string"
  ) {
    return resource.gitFolder.folderUri;
  }
  return null;
}

function resolveGitDirectory(folderPath) {
  const dotGitPath = `${folderPath}/.git`;
  if (!pathExists(dotGitPath)) {
    return null;
  }
  if (isDirectory(dotGitPath)) {
    return dotGitPath;
  }

  const text = readText(dotGitPath);
  const match = text && text.trim().match(/^gitdir:\s*(.+)$/);
  if (!match) {
    return null;
  }

  const gitDirectory = match[1].trim();
  return canonicalPath(
    gitDirectory.startsWith("/")
      ? gitDirectory
      : `${folderPath}/${gitDirectory}`,
  );
}

function gitCommonDirectory(gitDirectory) {
  const commonDirectory = readText(`${gitDirectory}/commondir`);
  if (!commonDirectory || !commonDirectory.trim()) {
    return gitDirectory;
  }

  const relativePath = commonDirectory.trim();
  return canonicalPath(
    relativePath.startsWith("/")
      ? relativePath
      : `${gitDirectory}/${relativePath}`,
  );
}

function hasLocalBranch(commonDirectory, branch) {
  if (pathExists(`${commonDirectory}/refs/heads/${branch}`)) {
    return true;
  }

  const packedRefs = readText(`${commonDirectory}/packed-refs`);
  if (!packedRefs) {
    return false;
  }

  return packedRefs.split(/\r?\n/).some((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("^")) {
      return false;
    }
    const fields = trimmed.split(/\s+/);
    return fields.length > 1 && fields[1] === `refs/heads/${branch}`;
  });
}

function defaultBranchForFolder(folderPath) {
  const gitDirectory = resolveGitDirectory(folderPath);
  if (!gitDirectory) {
    return null;
  }

  const commonDirectory = gitCommonDirectory(gitDirectory);
  for (const branch of ["main", "master"]) {
    if (hasLocalBranch(commonDirectory, branch)) {
      return branch;
    }
  }
  return null;
}

function projectResourceForFolder(folderPath) {
  const folderUri = fileUriForPath(folderPath);
  if (!resolveGitDirectory(folderPath)) {
    return { folderUri };
  }

  const gitFolder = { folderUri };
  const defaultBranch = defaultBranchForFolder(folderPath);
  if (defaultBranch) {
    gitFolder.defaultBranch = defaultBranch;
  }
  return { gitFolder };
}

function findProjectForFolder(projects, folderPath) {
  for (const entry of projects) {
    const resources = entry.project.projectResources?.resources;
    if (!Array.isArray(resources)) {
      continue;
    }

    for (const resource of resources) {
      const resourcePath = pathForFileUri(folderUriOfResource(resource));
      if (resourcePath === folderPath) {
        return entry;
      }
    }
  }
  return null;
}

function isPathInside(path, root) {
  if (path === root) {
    return true;
  }
  if (root === "/") {
    return path.startsWith("/");
  }
  return path.startsWith(`${root}/`);
}

function findContainingProject(projects, filePath) {
  let match = null;
  let matchLength = -1;

  for (const entry of projects) {
    const resources = entry.project.projectResources?.resources;
    if (!Array.isArray(resources)) {
      continue;
    }

    for (const resource of resources) {
      const folderPath = pathForFileUri(folderUriOfResource(resource));
      if (
        folderPath &&
        isPathInside(filePath, folderPath) &&
        folderPath.length > matchLength
      ) {
        match = { entry, folderPath };
        matchLength = folderPath.length;
      }
    }
  }

  return match;
}

function findGitRoot(startPath) {
  let folderPath = startPath;
  while (true) {
    if (pathExists(`${folderPath}/.git`)) {
      return folderPath;
    }
    if (folderPath === "/") {
      return null;
    }
    const parent = parentPath(folderPath);
    if (parent === folderPath) {
      return null;
    }
    folderPath = parent;
  }
}

function uniqueProjectName(baseName, projects) {
  const usedNames = new Set();
  for (const entry of projects) {
    if (typeof entry.project.name === "string") {
      usedNames.add(entry.project.name.toLowerCase());
    }
  }

  let name = baseName;
  let suffix = 2;
  while (usedNames.has(name.toLowerCase())) {
    name = `${baseName} (${suffix})`;
    suffix += 1;
  }
  return name;
}

function displayNameForFolder(folderPath) {
  const fileManager = $.NSFileManager.defaultManager;
  const displayName = fileManager.displayNameAtPath(folderPath);
  if (!displayName.isNil()) {
    return unwrap(displayName);
  }
  return unwrap($.NSURL.fileURLWithPath(folderPath).lastPathComponent) || "Project";
}

function findAntigravityApp(home) {
  const fileManager = $.NSFileManager.defaultManager;
  const candidates = [
    "/Applications/Antigravity.app",
    `${home}/Applications/Antigravity.app`,
  ];
  return candidates.find((candidate) => fileManager.fileExistsAtPath(candidate)) || null;
}

function openDeepLink(appPath, deepLink) {
  const task = $.NSTask.alloc.init;
  const errorPipe = $.NSPipe.pipe;
  task.launchPath = "/usr/bin/open";
  task.arguments = $(["-a", appPath, "-u", deepLink]);
  task.standardError = errorPipe;
  task.launch;
  task.waitUntilExit;

  if (task.terminationStatus !== 0) {
    const data = errorPipe.fileHandleForReading.readDataToEndOfFile;
    const detail = unwrap(
      $.NSString.alloc.initWithDataEncoding(data, $.NSUTF8StringEncoding),
    ).trim();
    throw new Error(detail || "Antigravity could not be opened.");
  }
}

function run(argv) {
  try {
    const dryRun = argv.includes("--dry-run");
    const inputs = argv.filter((arg) => arg !== "--dry-run");
    if (inputs.length !== 1 || !inputs[0]) {
      throw new Error("Expected one path.");
    }

    const inputPath = canonicalPath(inputs[0]);
    if (!pathExists(inputPath)) {
      throw new Error(`Path not found: ${inputPath}`);
    }

    const home = homeDirectory();
    const appPath = dryRun ? null : findAntigravityApp(home);
    if (!dryRun && !appPath) {
      throw new Error(
        "Antigravity.app is not installed in /Applications or ~/Applications.",
      );
    }

    const projectsDir = `${home}/.gemini/config/projects`;
    const projects = loadProjects(projectsDir);
    let folderPath = inputPath;
    let selectedFile = null;
    let existing = null;

    if (isDirectory(inputPath)) {
      existing = findProjectForFolder(projects, folderPath);
    } else {
      selectedFile = inputPath;
      const containing = findContainingProject(projects, inputPath);
      if (containing) {
        existing = containing.entry;
        folderPath = containing.folderPath;
      } else {
        const parent = parentPath(inputPath);
        folderPath = findGitRoot(parent) || parent;
      }
    }

    if (!existing) {
      existing = findProjectForFolder(projects, folderPath);
    }

    let projectId;
    let projectName;
    let projectFile;
    let created = false;

    if (existing) {
      projectId = existing.project.id;
      projectName = existing.project.name;
      projectFile = existing.file;
      if (typeof projectId !== "string" || !projectId) {
        throw new Error(`Project file has no id: ${projectFile}`);
      }
    } else {
      if (
        !$.NSFileManager.defaultManager
          .createDirectoryAtPathWithIntermediateDirectoriesAttributesError(
            projectsDir,
            true,
            $(),
            $(),
          )
      ) {
        throw new Error(`Cannot create ${projectsDir}`);
      }

      projectId = unwrap($.NSUUID.UUID.UUIDString).toLowerCase();
      projectName = uniqueProjectName(
        displayNameForFolder(folderPath),
        projects,
      );
      projectFile = `${projectsDir}/${projectId}.json`;
      const project = {
        id: projectId,
        name: projectName,
        projectResources: {
          resources: [projectResourceForFolder(folderPath)],
        },
        permissionGrants: { v2Migrated: true },
        settings: {},
        isWorkspaceOnly: false,
      };
      writeText(projectFile, `${JSON.stringify(project, null, 2)}\n`);
      created = true;
    }

    const deepLink = `antigravity://open?project=${encodeURIComponent(projectId)}`;
    if (dryRun) {
      const output = `${JSON.stringify({
        created,
        deepLink,
        folderPath,
        inputPath,
        projectFile,
        projectId,
        projectName,
        reused: !created,
        selectedFile,
      })}\n`;
      $.NSFileHandle.fileHandleWithStandardOutput.writeData(
        $(output).dataUsingEncoding($.NSUTF8StringEncoding),
      );
      return;
    }

    openDeepLink(appPath, deepLink);
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    const data = $(`${message}\n`).dataUsingEncoding($.NSUTF8StringEncoding);
    $.NSFileHandle.fileHandleWithStandardError.writeData(data);
    $.exit(1);
  }
}
