const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { autostartFile, setAutostart } = require('../autostart.js');

test('start on login adds and removes a Linux autostart entry', () => {
  const configDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-autostart-'));
  const file = autostartFile(configDir);
  setAutostart(false, { configDir, command: ['/x'] }); // nothing to remove yet
  setAutostart(true, { configDir, command: ['/home/me/My Apps/companion.AppImage'] });
  assert.match(fs.readFileSync(file, 'utf8'), /^Exec="\/home\/me\/My Apps\/companion\.AppImage"$/m);
  setAutostart(false, { configDir, command: ['/x'] });
  assert.equal(fs.existsSync(file), false);
});
