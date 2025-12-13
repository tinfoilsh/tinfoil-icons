const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const SOURCE_DIR = path.join(__dirname, '../svg');

console.log('Syncing SVG files...\n');

if (!fs.existsSync(SOURCE_DIR)) {
  console.error(`Error: Source directory not found: ${SOURCE_DIR}`);
  process.exit(1);
}

const svgFiles = fs.readdirSync(SOURCE_DIR).filter(file => file.endsWith('.svg'));

if (svgFiles.length === 0) {
  console.error(`Error: No SVG files found in ${SOURCE_DIR}`);
  process.exit(1);
}

console.log(`Found ${svgFiles.length} SVG files in svg/`);

console.log('\nRegenerating icon components from SVG files...');
execSync('npm run generate', { stdio: 'inherit', cwd: path.join(__dirname, '..') });

console.log('\n✅ Sync complete! Icon components regenerated from SVG files.');
