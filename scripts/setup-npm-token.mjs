import { execFileSync } from "node:child_process";

const token = process.env.NPM_TOKEN;

if (!token) {
  console.error("Missing NPM_TOKEN in environment.");
  console.error("Set NPM_TOKEN and rerun `npm run npm:login:token`.");
  process.exit(1);
}

try {
  execFileSync(
    "npm",
    [
      "config",
      "set",
      "//registry.npmjs.org/:_authToken",
      token,
      "--location=user",
    ],
    { stdio: "inherit" },
  );

  execFileSync("npm", ["whoami"], { stdio: "inherit" });
  console.log("npm publish token saved in user-level npm config.");
} catch {
  process.exit(1);
}
