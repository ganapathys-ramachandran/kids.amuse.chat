// Save picture: hands a finished picture to the browser's own download, on this device. The picture is
// made in the page (nothing is uploaded, stored or sent), so this is the one place that makes a link:
// to a local blob: URL, revoked soon after. tests/test_site.py keeps it that way.
(function (root) {
  "use strict";
  const doc = root.document;

  function download(blob, name) {
    const URLs = root.URL;
    if (!blob || !URLs || !URLs.createObjectURL) return false;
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

  /** Save a drawing canvas as a PNG. Calls done(true/false) when finished. */
  function savePng(canvas, name, done) {
    if (!canvas || typeof canvas.toBlob !== "function") return done && done(false);
    canvas.toBlob((blob) => {
      const ok = !!blob && blob.type === "image/png" && download(blob, name);
      if (done) done(ok);
    }, "image/png");
  }

  /** Save a colouring page (SVG markup made from shapes, never from anything typed). */
  function saveSvg(svgText, name) {
    if (!root.Blob || typeof svgText !== "string" || !svgText.startsWith("<svg")) return false;
    return download(new root.Blob([svgText], { type: "image/svg+xml" }), name);
  }

  root.ArtSave = { savePng, saveSvg };
})(typeof window !== "undefined" ? window : this);
