/*
node build.ts
*/

import * as FS from "node:fs/promises";
import * as Path from "node:path";

import { Open } from "unzipper";

import { build } from "esbuild";

import {
	API,
	formatDiagnosticsWithColorAndContext,
	ModuleKind,
	ModuleResolutionKind,
} from "typescript/sync";

import {
	ScriptTarget,
} from "typescript/ast";


await FS.rm("src", { recursive: true, force: true });
await FS.mkdir("src");

const zipBuffer = Buffer.from(await (await fetch(
	"https://github.com/capricorn86/happy-dom/archive/refs/heads/master.zip"
)).arrayBuffer());

const dir = await Open.buffer(zipBuffer);

const rootPath = "happy-dom-master/packages/happy-dom/src/";

for (const entry of dir.files) {
	if (!entry.path.startsWith(rootPath)) continue;

	const path = Path.join("src", entry.path.slice(rootPath.length));

	if (entry.type === "Directory") {
		await FS.mkdir(path, { recursive: true });
	} else {
		await FS.writeFile(path, await entry.buffer());
	}
}


// Load tsconfig.json

const tsconfig = JSON.parse(await (await fetch(
	"https://raw.githubusercontent.com/capricorn86/happy-dom/master/packages/happy-dom/tsconfig.json"
)).text());

tsconfig.compilerOptions ??= {};


// Build JavaScript bundle

await FS.rm("dist", { recursive: true, force: true });
await FS.mkdir("dist");

tsconfig.compilerOptions.target = "ESNext";
tsconfig.compilerOptions.module = "NodeNext";
tsconfig.compilerOptions.moduleResolution = "NodeNext";

await build({
	entryPoints: [
		{
			in: "src/index.ts",
			out: "bundle",
		},
	],
	bundle: true,
	outdir: "dist",
	platform: "node",
	packages: "external",
	format: "esm",
	sourcemap: "linked",
	absWorkingDir: import.meta.dirname,
	tsconfigRaw: tsconfig,
});


// Generate TypeScript declaration files

tsconfig.compilerOptions.target = ScriptTarget.ESNext;
tsconfig.compilerOptions.module = ModuleKind.NodeNext;
tsconfig.compilerOptions.moduleResolution = ModuleResolutionKind.NodeNext;

tsconfig.compilerOptions.emitDeclarationOnly = true;
tsconfig.compilerOptions.declaration = true;
tsconfig.compilerOptions.declarationMap = false;
tsconfig.compilerOptions.noEmit = false;
tsconfig.compilerOptions.declarationDir = "lib";

await FS.rm("lib", { recursive: true, force: true });
await FS.mkdir("lib");

using api = new API();

using program = api.createProgram(
	["src/index.ts"],
	tsconfig.compilerOptions
);

const emitResult = program.emit();

if (emitResult.diagnostics.length > 0) {
	console.error(
		formatDiagnosticsWithColorAndContext(
			emitResult.diagnostics,
			api
		)
	);
}
