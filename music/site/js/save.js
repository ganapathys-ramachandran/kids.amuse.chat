// Save my song: hands a finished sound file to the browser's own download, on this device.
// The file is made in the page from the loop (nothing is uploaded, stored or sent), so this is the one
// place that makes a link: to a local blob: URL, revoked soon after. tests/test_site.py keeps it that way.
(function (root) {
  "use strict";
  const doc = root.document;

  /** Download `bytes` as `name` (a WAV file). Returns true if the browser could do it. */
  function saveFile(bytes, name) {
    const URLs = root.URL;
    if (!URLs || !URLs.createObjectURL || !root.Blob) return false;
    const blob = new root.Blob([bytes], { type: "audio/wav" });
    const url = URLs.createObjectURL(blob);
    const a = doc.createElement("a");
    a.download = name;
    a.href = url;
    a.hidden = true;
    doc.body.append(a);
    a.click();
    a.remove();
    root.setTimeout(() => URLs.revokeObjectURL(url), 30000); // long enough for slow phones to start it
    return true;
  }

  root.AmuseSave = { saveFile };
})(this);
