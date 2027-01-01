// Electron's login items only work on macOS and Windows. On Linux, desktops start whatever is in ~/.config/autostart.
const fs = require('fs');
const path = require('path');

function autostartFile(configDir) {
  return path.join(configDir, 'autostart', 'desktop-companion.desktop');
}

// Exec values need quotes around paths, with these characters escaped; % starts a field code
function quote(arg) {
  return `"${arg.replace(/(["`$\\])/g, '\\$1').replace(/\\/g, '\\\\').replace(/%/g, '%%')}"`;
}

function setAutostart(on, { configDir, command }) {
  const file = autostartFile(configDir);
  if (!on) {
    fs.rmSync(file, { force: true });
    return;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, [
    '[Desktop Entry]',
    'Type=Application',
    'Name=Desktop Companion',
    `Exec=${command.map(quote).join(' ')}`,
    'X-GNOME-Autostart-enabled=true',
    '',
  ].join('\n'));
}

module.exports = { autostartFile, setAutostart };
