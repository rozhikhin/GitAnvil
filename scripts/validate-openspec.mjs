import { readdir, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const rootDir = resolve(process.cwd());
const openspecDir = join(rootDir, 'openspec');

const errors = [];

async function assertFileExists(filePath, label) {
  try {
    const info = await stat(filePath);
    if (!info.isFile()) {
      errors.push(`${label} is not a file: ${filePath}`);
      return null;
    }
    return await readFile(filePath, 'utf8');
  } catch {
    errors.push(`Missing required ${label}: ${filePath}`);
    return null;
  }
}

function validateSpecMarkdown(content, label) {
  if (!/(SHALL|MUST)/.test(content)) {
    errors.push(`${label} must contain RFC 2119 requirement keywords (SHALL or MUST)`);
  }
  if (!/####\s+Scenario:/i.test(content)) {
    errors.push(`${label} must contain at least one '#### Scenario:' block`);
  }
  for (const keyword of ['GIVEN', 'WHEN', 'THEN']) {
    if (!new RegExp(`\\*\\*${keyword}\\*\\*`).test(content)) {
      errors.push(`${label} must contain '**${keyword}**' in scenario definitions`);
    }
  }
}

async function validateChangeDirectory(baseDir, displayName) {
  await assertFileExists(join(baseDir, '.openspec.yaml'), `change ${displayName} .openspec.yaml`);
  await assertFileExists(join(baseDir, 'proposal.md'), `change ${displayName} proposal.md`);
  await assertFileExists(join(baseDir, 'design.md'), `change ${displayName} design.md`);
  await assertFileExists(join(baseDir, 'tasks.md'), `change ${displayName} tasks.md`);

  const deltaSpecsDir = join(baseDir, 'specs');
  try {
    const deltaCaps = await readdir(deltaSpecsDir, { withFileTypes: true });
    for (const cap of deltaCaps.filter((e) => e.isDirectory())) {
      const deltaPath = join(deltaSpecsDir, cap.name, 'spec.md');
      const content = await assertFileExists(deltaPath, `delta spec (${displayName}/${cap.name})`);
      if (content !== null) {
        if (!/##\s+(ADDED|MODIFIED|REMOVED)\s+Requirements/.test(content)) {
          errors.push(
            `${displayName}/specs/${cap.name}/spec.md must declare ADDED/MODIFIED/REMOVED Requirements`,
          );
        }
        validateSpecMarkdown(content, `${displayName}/specs/${cap.name}/spec.md`);
      }
    }
  } catch {
    errors.push(`change ${displayName} is missing specs/ directory`);
  }
}

async function run() {
  await assertFileExists(join(openspecDir, 'config.yaml'), 'openspec/config.yaml');
  await assertFileExists(join(openspecDir, 'project.md'), 'openspec/project.md');
  await assertFileExists(join(openspecDir, 'AGENTS.md'), 'openspec/AGENTS.md');

  const specsDir = join(openspecDir, 'specs');
  const specEntries = await readdir(specsDir, { withFileTypes: true });
  const capabilities = specEntries.filter((entry) => entry.isDirectory());

  if (capabilities.length === 0) {
    errors.push('openspec/specs must contain at least one capability directory');
  }

  for (const cap of capabilities) {
    const specPath = join(specsDir, cap.name, 'spec.md');
    const content = await assertFileExists(specPath, `canonical spec (${cap.name})`);
    if (content !== null) {
      validateSpecMarkdown(content, `openspec/specs/${cap.name}/spec.md`);
    }
  }

  const changesDir = join(openspecDir, 'changes');
  const changeEntries = await readdir(changesDir, { withFileTypes: true });
  const activeChanges = changeEntries.filter(
    (entry) => entry.isDirectory() && entry.name !== 'archive',
  );

  for (const change of activeChanges) {
    await validateChangeDirectory(join(changesDir, change.name), `changes/${change.name}`);
  }

  let archivedChanges = [];
  const archiveDir = join(changesDir, 'archive');
  try {
    const archiveEntries = await readdir(archiveDir, { withFileTypes: true });
    archivedChanges = archiveEntries.filter((entry) => entry.isDirectory());
    for (const archived of archivedChanges) {
      await validateChangeDirectory(
        join(archiveDir, archived.name),
        `changes/archive/${archived.name}`,
      );
    }
  } catch {
    // Archive directory is optional before first archived change
  }

  if (errors.length > 0) {
    console.error('OpenSpec validation failed:');
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `OpenSpec validation passed: ${capabilities.length} canonical spec(s), ${activeChanges.length} active change(s), ${archivedChanges.length} archived change(s).`,
  );
}

run().catch((err) => {
  console.error('OpenSpec validation crashed:', err);
  process.exit(1);
});
