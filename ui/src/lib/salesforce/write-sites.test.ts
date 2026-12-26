// Structural guard, TS counterpart of tests/test_read_only_paths.py:
// the only Salesforce write allowed in ui/src is the ContentVersion create in upload.ts.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..", "..");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(SRC)
  // handlers/helpers.ts is test-only scaffolding (Request builders), not app code.
  .filter((p) => /\.(ts|tsx)$/.test(p) && !/\.test\.ts$/.test(p) && !/handlers[\\/]helpers\.ts$/.test(p))
  .map((p) => ({ path: relative(SRC, p).split(sep).join("/"), text: readFileSync(p, "utf8") }));

const where = (re: RegExp) => files.filter((f) => re.test(f.text)).map((f) => f.path);

describe("Salesforce write sites", () => {
  it("never uses PUT, PATCH or DELETE", () => {
    expect(where(/method:\s*["'](PUT|PATCH|DELETE)["']/)).toEqual([]);
  });
  it("only upload.ts touches sobjects/ContentVersion paths", () => {
    expect(where(/\/sobjects\//)).toEqual(["lib/salesforce/upload.ts"]);
  });
  it("POST to Salesforce is limited to the read-only client, the upload and the token endpoint", () => {
    expect(where(/method:\s*["']POST["']/).sort()).toEqual(
      [
        "lib/api-client.ts", // browser -> our own BFF routes, never Salesforce
        "lib/salesforce/client.ts",
        "lib/salesforce/upload.ts",
        "lib/sf-oauth.ts",
      ].sort(),
    );
  });
  it("only the files handler calls the upload, and it requires a confirmation field", () => {
    const callers = where(/uploadContentVersion\(/).filter((p) => p !== "lib/salesforce/upload.ts");
    expect(callers).toEqual(["lib/handlers/files.ts"]);
    const handler = files.find((f) => f.path === "lib/handlers/files.ts")!;
    expect(handler.text).toMatch(/confirmed/);
    expect(handler.text).toMatch(/NOT_CONFIRMED/);
  });
});
