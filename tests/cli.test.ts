import assert from "node:assert/strict";
import { mkdir, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test, withTempDir } from "./helpers.js";
import { buildPiArgs, isDirectCliInvocation, isPiManagementInvocation } from "../src/cli-args.js";

await test("injects the pie extension before normal pi args", () => {
  assert.deepEqual(
    buildPiArgs({ piArgs: ["-p", "hello"], extensionPath: "/pkg/extensions/pie.ts", injectExtension: true }),
    ["-e", "/pkg/extensions/pie.ts", "-p", "hello"],
  );
});

await test("does not inject when disabled", () => {
  assert.deepEqual(
    buildPiArgs({ piArgs: ["-p", "hello"], extensionPath: "/pkg/extensions/pie.ts", injectExtension: false }),
    ["-p", "hello"],
  );
});

await test("does not inject for pi management invocations", () => {
  assert.equal(isPiManagementInvocation(["install", "npm:@furbyhaxx/pi-pie"]), true);
  assert.equal(isPiManagementInvocation(["--help"]), true);
  assert.equal(isPiManagementInvocation(["--version"]), true);
  assert.equal(isPiManagementInvocation(["--list-models"]), true);
  assert.equal(isPiManagementInvocation(["-p", "hello"]), false);
  assert.deepEqual(
    buildPiArgs({ piArgs: ["install", "npm:x"], extensionPath: "/pkg/extensions/pie.ts", injectExtension: true }),
    ["install", "npm:x"],
  );
});

await test("detects direct CLI invocation when the path needs URL escaping", () => {
  const cliPath = join("/tmp", "with space", "dist", "cli.js");
  assert.equal(isDirectCliInvocation(pathToFileURL(cliPath).href, cliPath), true);
});

await test("detects direct CLI invocation through an npm bin symlink", async () => {
  await withTempDir(async (dir) => {
    const target = join(dir, "pkg", "dist", "cli.js");
    const link = join(dir, "bin", "pie");
    await mkdir(join(dir, "pkg", "dist"), { recursive: true });
    await mkdir(join(dir, "bin"), { recursive: true });
    await writeFile(target, "#!/usr/bin/env node\n", "utf8");
    await symlink(target, link);

    assert.equal(isDirectCliInvocation(pathToFileURL(target).href, link), true);
  });
});
