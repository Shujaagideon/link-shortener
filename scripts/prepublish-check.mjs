import { execSync } from "node:child_process";

const isCi = process.env.CI === "true";

if (isCi) {
  console.log(
    "CI detected: skipping `npm whoami` to support npm trusted publishing.",
  );
  process.exit(0);
}

try {
  execSync("npm whoami", { stdio: "inherit" });
} catch {
  console.error("npm authentication is missing.");
  console.error(
    "Run `npm run npm:login:token` (with NPM_TOKEN set) or `npm adduser --auth-type=web`.",
  );
  process.exit(1);
}
