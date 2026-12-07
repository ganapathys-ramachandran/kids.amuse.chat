// Tests only: let the page ask for a download (the spy records it), but don't really save a file.
// A real download in headless Chrome can hang the test run on some machines (it did in CI on Linux).
document.addEventListener("click", (e) => {
  if (e.target instanceof HTMLAnchorElement && e.target.hasAttribute("download")) e.preventDefault();
}, true);
