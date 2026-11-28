/**
 * Xcode 27 removed Simulator.app. Device Hub lives at
 * Xcode.app/Contents/Applications/DeviceHub.app. RN CLI 19 still opens the
 * old Simulator.app path and run-ios dies before the build starts.
 */
const fs = require('fs');
const path = require('path');

const file = path.join(
  __dirname,
  '..',
  'node_modules',
  '@react-native-community',
  'cli-platform-apple',
  'build',
  'commands',
  'runCommand',
  'runOnSimulator.js',
);

if (!fs.existsSync(file)) {
  process.exit(0);
}

const MARKER = 'AP_XCODE27_DEVICEHUB_V2';
let source = fs.readFileSync(file, 'utf8');
if (source.includes(MARKER)) {
  process.exit(0);
}

const replacement = `  // ${MARKER}
  const _fs = require('fs');
  const _path = require('path');
  const simulatorApp = _path.join(activeDeveloperDir, 'Applications', 'Simulator.app');
  const deviceHubApp = _path.join(activeDeveloperDir, '..', 'Applications', 'DeviceHub.app');
  if (_fs.existsSync(deviceHubApp)) {
    _child_process().default.spawnSync('open', ['-a', deviceHubApp], { stdio: 'ignore' });
  } else if (_fs.existsSync(simulatorApp)) {
    _child_process().default.spawnSync('open', [simulatorApp, '--args', '-CurrentDeviceUDID', simulator.udid], { stdio: 'ignore' });
  }`;

const patterns = [
  / {2}\/\/ AP_XCODE27_DEVICEHUB[\s\S]*?_child_process\(\)\.default\.execFileSync\('open', \[`devices:\/\/device\/open\?id=\$\{simulator\.udid\}`\]\);\n {2}\}/,
  / {2}_child_process\(\)\.default\.execFileSync\('open', \[`\$\{activeDeveloperDir\}\/Applications\/Simulator\.app`, '--args', '-CurrentDeviceUDID', simulator\.udid\]\);/,
];

for (const pattern of patterns) {
  if (pattern.test(source)) {
    fs.writeFileSync(file, source.replace(pattern, replacement));
    process.exit(0);
  }
}

process.stderr.write('patch-xcode27-devicehub: expected Simulator.app launch line was not found\n');
