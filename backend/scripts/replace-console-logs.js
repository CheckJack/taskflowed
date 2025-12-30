#!/usr/bin/env node

/**
 * Script to replace console.error, console.log, console.warn with logger
 * Usage: node scripts/replace-console-logs.js
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const routesDir = path.join(__dirname, '../src/routes');

function replaceConsoleInFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let modified = false;

  // Check if file already imports logger
  const hasLoggerImport = content.includes("import { logger } from '../utils/logger'") ||
                         content.includes('import { logger } from "../utils/logger"');

  // Add logger import if not present and file has console calls
  if (!hasLoggerImport && (content.includes('console.error') || content.includes('console.log') || content.includes('console.warn'))) {
    // Find the last import statement
    const importMatch = content.match(/(import .+ from .+;\n)+/);
    if (importMatch) {
      const lastImport = importMatch[0].split('\n').filter(l => l.trim()).pop();
      const importIndex = content.lastIndexOf(lastImport) + lastImport.length;
      content = content.slice(0, importIndex) + 
                "\nimport { logger } from '../utils/logger';" + 
                content.slice(importIndex);
      modified = true;
    }
  }

  // Replace console.error with logger.error
  if (content.includes('console.error')) {
    content = content.replace(
      /console\.error\((['"`])([^'"`]+)\1\s*,\s*error\)/g,
      "logger.error('$2', { error: error.message, stack: error.stack })"
    );
    content = content.replace(
      /console\.error\(([^)]+)\)/g,
      (match, args) => {
        // Handle different console.error patterns
        if (args.includes('error:')) {
          return match.replace('console.error', 'logger.error').replace(/\s*error:\s*/g, "', { error: ");
        }
        return `logger.error(${args})`;
      }
    );
    modified = true;
  }

  // Replace console.warn with logger.warn
  if (content.includes('console.warn')) {
    content = content.replace(/console\.warn\(/g, 'logger.warn(');
    modified = true;
  }

  // Replace console.log with logger.info (for route files)
  if (content.includes('console.log') && !content.includes('migration')) {
    // Skip migration files
    content = content.replace(/console\.log\(/g, 'logger.info(');
    modified = true;
  }

  if (modified) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Updated: ${path.relative(routesDir, filePath)}`);
    return true;
  }
  return false;
}

// Find all route files
const routeFiles = execSync(`find "${routesDir}" -name "*.ts"`, { encoding: 'utf8' })
  .trim()
  .split('\n')
  .filter(Boolean);

let updatedCount = 0;
routeFiles.forEach(file => {
  if (replaceConsoleInFile(file)) {
    updatedCount++;
  }
});

console.log(`\n✅ Updated ${updatedCount} files`);
