import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { CallToolResult, ListToolsResult } from "@modelcontextprotocol/sdk/types.js";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

async function runGitCommand(command: string, cwd?: string): Promise<string> {
  try {
    const { stdout } = await execAsync(command, { cwd: cwd || process.cwd() });
    return stdout.trim();
  } catch (error) {
    const stderr = (error as any).stderr;
    const message = stderr ? stderr.toString() : (error as Error).message;
    throw new Error(`Git command failed: ${command}\n${message}`);
  }
}

async function gitStatus(cwd?: string): Promise<string> {
  const output = await runGitCommand("git status", cwd);
  return `Git Status:\n${output}`;
}

async function gitLog(cwd?: string, maxCount = 10, format = "--oneline"): Promise<string> {
  const output = await runGitCommand(`git log ${format} -n ${maxCount}`, cwd);
  return `Git Log (last ${maxCount} commits):\n${output}`;
}

async function gitBranch(cwd?: string): Promise<string> {
  const output = await runGitCommand("git branch -a", cwd);
  return `Git Branches:\n${output}`;
}

async function gitAdd(cwd?: string, files?: string[], all = false): Promise<string> {
  let command = "git add";
  if (all) command += " -A";
  else if (files && files.length > 0) command += ` ${files.join(" ")}`;
  else command += " .";

  const output = await runGitCommand(command, cwd);
  return `Git Add:\n${output || "Files staged successfully"}`;
}

async function gitCommit(cwd?: string, message?: string): Promise<string> {
  if (!message) throw new Error("Commit message is required");
  const output = await runGitCommand(`git commit -m "${message}"`, cwd);
  return `Git Commit:\n${output}`;
}

async function gitPush(cwd?: string, remote = "origin", branch = "main", force = false): Promise<string> {
  const forceFlag = force ? " -f" : "";
  const output = await runGitCommand(`git push${forceFlag} ${remote} ${branch}`, cwd);
  return `Git Push:\n${output}`;
}

async function gitPull(cwd?: string, remote = "origin", branch = "main"): Promise<string> {
  const output = await runGitCommand(`git pull ${remote} ${branch}`, cwd);
  return `Git Pull:\n${output}`;
}

async function gitInit(cwd?: string, bare = false): Promise<string> {
  const bareFlag = bare ? " --bare" : "";
  const output = await runGitCommand(`git init${bareFlag}`, cwd);
  return `Git Init:\n${output}`;
}

async function gitClone(url: string, cwd?: string, depth?: number): Promise<string> {
  let command = "git clone";
  if (depth) command += ` --depth ${depth}`;
  command += ` ${url}`;
  if (cwd) command += ` ${cwd}`;

  const output = await runGitCommand(command, cwd);
  return `Git Clone:\n${output}`;
}

async function gitDiff(cwd?: string, cached = false, fromCommit?: string, toCommit?: string): Promise<string> {
  let command = "git diff";
  if (cached) command += " --cached";
  if (fromCommit && toCommit) command += ` ${fromCommit}..${toCommit}`;
  else if (fromCommit) command += ` ${fromCommit}`;

  const output = await runGitCommand(command, cwd);
  return `Git Diff:\n${output || "No differences found"}`;
}

async function gitRemote(cwd?: string, action = "list", name?: string, url?: string, newName?: string): Promise<string> {
  let command = "git remote";
  switch (action) {
    case "list": command += " -v"; break;
    case "add": 
      if (!name || !url) throw new Error("Remote name and URL required for add");
      command += ` add ${name} ${url}`;
      break;
    case "remove":
      if (!name) throw new Error("Remote name required for remove");
      command += ` remove ${name}`;
      break;
    case "rename":
      if (!name || !newName) throw new Error("Old and new remote names required");
      command += ` rename ${name} ${newName}`;
      break;
    case "set-url":
      if (!name || !url) throw new Error("Remote name and URL required");
      command += ` set-url ${name} ${url}`;
      break;
  }
  const output = await runGitCommand(command, cwd);
  return `Git Remote (${action}):\n${output}`;
}

async function gitReset(cwd?: string, mode = "mixed", commit?: string): Promise<string> {
  let command = `git reset --${mode}`;
  if (commit) command += ` ${commit}`;
  const output = await runGitCommand(command, cwd);
  return `Git Reset:\n${output}`;
}

async function gitStash(cwd?: string, action = "list", message?: string, includeUntracked = true): Promise<string> {
  let command = "git stash";
  switch (action) {
    case "push":
      command += " push";
      if (includeUntracked) command += " -u";
      if (message) command += ` -m "${message}"`;
      break;
    case "pop": command += " pop"; break;
    case "apply": command += " apply"; break;
    case "list": command += " list"; break;
    case "drop": command += " drop"; break;
  }
  const output = await runGitCommand(command, cwd);
  return `Git Stash (${action}):\n${output}`;
}

async function gitTag(cwd?: string, action = "list", name?: string, message?: string, target?: string): Promise<string> {
  let command = "git tag";
  switch (action) {
    case "list": break;
    case "create":
      if (!name) throw new Error("Tag name required");
      command = `git tag`;
      if (message) command += ` -a ${name} -m "${message}"`;
      else command += ` ${name}`;
      if (target) command += ` ${target}`;
      break;
    case "delete":
      if (!name) throw new Error("Tag name required");
      command += ` -d ${name}`;
      break;
    case "push": command += " push"; break;
  }
  const output = await runGitCommand(command, cwd);
  return `Git Tag (${action}):\n${output}`;
}

async function main() {
  const server = new Server(
    {
      name: "git-mcp-server",
      version: "0.1.0",
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  server.setRequestHandler("tools/list", async (): Promise<ListToolsResult> => {
    return {
      tools: [
        {
          name: "git_status",
          description: "Get the git status of a repository",
          inputSchema: {
            type: "object",
            properties: {
              cwd: { type: "string", description: "Working directory path" },
            },
            required: [],
          },
        },
        {
          name: "git_log",
          description: "Get git commit history",
          inputSchema: {
            type: "object",
            properties: {
              cwd: { type: "string", description: "Working directory path" },
              maxCount: { type: "number", description: "Maximum number of commits", default: 10 },
              format: { type: "string", description: "Git log format", default: "--oneline" },
            },
            required: [],
          },
        },
        {
          name: "git_branch",
          description: "List all git branches",
          inputSchema: {
            type: "object",
            properties: {
              cwd: { type: "string", description: "Working directory path" },
            },
            required: [],
          },
        },
        {
          name: "git_add",
          description: "Stage files for commit",
          inputSchema: {
            type: "object",
            properties: {
              cwd: { type: "string", description: "Working directory path" },
              files: { type: "array", items: { type: "string" }, description: "Files to stage" },
              all: { type: "boolean", description: "Stage all changes", default: false },
            },
            required: [],
          },
        },
        {
          name: "git_commit",
          description: "Create a new commit",
          inputSchema: {
            type: "object",
            properties: {
              cwd: { type: "string", description: "Working directory path" },
              message: { type: "string", description: "Commit message" },
            },
            required: ["message"],
          },
        },
        {
          name: "git_push",
          description: "Push commits to remote repository",
          inputSchema: {
            type: "object",
            properties: {
              cwd: { type: "string", description: "Working directory path" },
              remote: { type: "string", description: "Remote name", default: "origin" },
              branch: { type: "string", description: "Branch name", default: "main" },
              force: { type: "boolean", description: "Force push", default: false },
            },
            required: [],
          },
        },
        {
          name: "git_pull",
          description: "Pull changes from remote repository",
          inputSchema: {
            type: "object",
            properties: {
              cwd: { type: "string", description: "Working directory path" },
              remote: { type: "string", description: "Remote name", default: "origin" },
              branch: { type: "string", description: "Branch name", default: "main" },
            },
            required: [],
          },
        },
        {
          name: "git_init",
          description: "Initialize a new git repository",
          inputSchema: {
            type: "object",
            properties: {
              cwd: { type: "string", description: "Working directory path" },
              bare: { type: "boolean", description: "Create a bare repository", default: false },
            },
            required: [],
          },
        },
        {
          name: "git_clone",
          description: "Clone a remote repository",
          inputSchema: {
            type: "object",
            properties: {
              url: { type: "string", description: "Repository URL" },
              cwd: { type: "string", description: "Directory to clone into" },
              depth: { type: "number", description: "Clone depth (shallow clone)" },
            },
            required: ["url"],
          },
        },
        {
          name: "git_diff",
          description: "Show changes between commits",
          inputSchema: {
            type: "object",
            properties: {
              cwd: { type: "string", description: "Working directory path" },
              cached: { type: "boolean", description: "Show staged changes", default: false },
              fromCommit: { type: "string", description: "Start commit hash" },
              toCommit: { type: "string", description: "End commit hash" },
            },
            required: [],
          },
        },
        {
          name: "git_remote",
          description: "Manage git remotes",
          inputSchema: {
            type: "object",
            properties: {
              cwd: { type: "string", description: "Working directory path" },
              action: { type: "string", enum: ["list", "add", "remove", "rename", "set-url"], description: "Remote action" },
              name: { type: "string", description: "Remote name" },
              url: { type: "string", description: "Remote URL" },
              newName: { type: "string", description: "New remote name" },
            },
            required: ["action"],
          },
        },
        {
          name: "git_reset",
          description: "Reset current HEAD to a specified state",
          inputSchema: {
            type: "object",
            properties: {
              cwd: { type: "string", description: "Working directory path" },
              mode: { type: "string", enum: ["soft", "mixed", "hard"], description: "Reset mode", default: "mixed" },
              commit: { type: "string", description: "Commit to reset to" },
            },
            required: [],
          },
        },
        {
          name: "git_stash",
          description: "Manage git stash",
          inputSchema: {
            type: "object",
            properties: {
              cwd: { type: "string", description: "Working directory path" },
              action: { type: "string", enum: ["push", "pop", "apply", "list", "drop"], description: "Stash action" },
              message: { type: "string", description: "Stash message" },
              includeUntracked: { type: "boolean", description: "Include untracked files", default: true },
            },
            required: ["action"],
          },
        },
        {
          name: "git_tag",
          description: "Manage git tags",
          inputSchema: {
            type: "object",
            properties: {
              cwd: { type: "string", description: "Working directory path" },
              action: { type: "string", enum: ["list", "create", "delete", "push"], description: "Tag action" },
              name: { type: "string", description: "Tag name" },
              message: { type: "string", description: "Tag message" },
              target: { type: "string", description: "Commit target for tag" },
            },
            required: ["action"],
          },
        },
      ],
    };
  });

  server.setRequestHandler("tools/call", async (request: any): Promise<CallToolResult> => {
    const { name, arguments: args } = request.params;

    try {
      let result: string;
      switch (name) {
        case "git_status":
          result = await gitStatus(args?.cwd);
          break;
        case "git_log":
          result = await gitLog(args?.cwd, args?.maxCount, args?.format);
          break;
        case "git_branch":
          result = await gitBranch(args?.cwd);
          break;
        case "git_add":
          result = await gitAdd(args?.cwd, args?.files, args?.all);
          break;
        case "git_commit":
          result = await gitCommit(args?.cwd, args?.message);
          break;
        case "git_push":
          result = await gitPush(args?.cwd, args?.remote, args?.branch, args?.force);
          break;
        case "git_pull":
          result = await gitPull(args?.cwd, args?.remote, args?.branch);
          break;
        case "git_init":
          result = await gitInit(args?.cwd, args?.bare);
          break;
        case "git_clone":
          result = await gitClone(args?.url, args?.cwd, args?.depth);
          break;
        case "git_diff":
          result = await gitDiff(args?.cwd, args?.cached, args?.fromCommit, args?.toCommit);
          break;
        case "git_remote":
          result = await gitRemote(args?.cwd, args?.action, args?.name, args?.url, args?.newName);
          break;
        case "git_reset":
          result = await gitReset(args?.cwd, args?.mode, args?.commit);
          break;
        case "git_stash":
          result = await gitStash(args?.cwd, args?.action, args?.message, args?.includeUntracked);
          break;
        case "git_tag":
          result = await gitTag(args?.cwd, args?.action, args?.name, args?.message, args?.target);
          break;
        default:
          throw new Error(`Unknown tool: ${name}`);
      }

      return {
        content: [
          {
            type: "text",
            text: result,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error executing ${name}: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
        isError: true,
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("Server failed:", error);
  process.exit(1);
});
