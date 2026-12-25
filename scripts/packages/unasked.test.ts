/**
 * Bun fetches no package that a script imports and nobody installed
 * (docs/specs/003-system-architecture/architecture.md#boundaries-and-trust).
 */
import { execFile, execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "../..");
const read = (path: string): string => readFileSync(join(ROOT, path), "utf8");
const git = (...args: string[]): string[] =>
  execFileSync("git", args, { cwd: ROOT, encoding: "utf8" })
    .split("\n")
    .filter((line) => line !== "");

describe("a script that imports a package nobody installed", () => {
  let registry: Server;
  let port: number;
  let asked: string[] = [];
  let folder: string;

  beforeAll(async () => {
    registry = createServer((request, response) => {
      asked.push(request.url ?? "");
      response.writeHead(404).end("{}");
    });
    await new Promise<void>((done) => registry.listen(0, "127.0.0.1", done));
    const address = registry.address();
    if (address === null || typeof address === "string") throw new Error("the registry has no port");
    port = address.port;
  });
  afterAll(() => registry.close());

  beforeEach(() => {
    asked = [];
    folder = mkdtempSync(join(tmpdir(), "citymap-unasked-"));
    writeFileSync(join(folder, "script.ts"), 'import "nobody-installed-this";\n');
  });
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  /** What Bun says of the script, with the test's registry in npm's place. */
  const run = (): Promise<string> =>
    new Promise((done) => {
      const env = {
        ...process.env,
        // What a shell of its own may have set already.
        BUN_OPTIONS: "",
        BUN_CONFIG_REGISTRY: `http://127.0.0.1:${port}`,
        BUN_INSTALL_CACHE_DIR: join(folder, "cache"),
      };
      execFile("bun", ["script.ts"], { cwd: folder, env }, (_error, stdout, stderr) => done(`${stdout}${stderr}`));
    });

  it("is one Bun asks the registry for, where nothing says otherwise", async () => {
    await run();

    expect(asked).toEqual(["/nobody-installed-this"]);
  });

  it("fails in the root, where Bun starts every script, and asks no registry", async () => {
    copyFileSync(join(ROOT, "bunfig.toml"), join(folder, "bunfig.toml"));

    const answer = await run();

    expect(answer).toContain("Cannot find package 'nobody-installed-this'");
    expect(asked).toEqual([]);
  });
});

describe("a name of our own", () => {
  it("is asked of an address where nothing can answer, never of npm", () => {
    const scopes = new Set(
      git("grep", "-hE", '^  "name": "@', "--", "*package.json").map((line) => /@[^/]+/.exec(line)?.[0]),
    );

    expect([...scopes]).toEqual(["@citymap"]);
    // RFC 6761: no name under `.invalid` ever resolves.
    expect(read("bunfig.toml")).toContain('[install.scopes]\n"@citymap" = "https://not-on-npm.invalid"\n');
  });
});

describe("a program a workflow or script starts by name", () => {
  it("is the installed one, or one exact version", () => {
    const started = git("grep", "-hE", "^[^#]*\\b(bunx|npx) ", "--", ".github", "*package.json", ".husky", "*.sh");

    expect(started).not.toEqual([]);
    expect(started.filter((line) => !/ --no-install |@\d+\.\d+\.\d+/.test(line))).toEqual([]);
  });
});
