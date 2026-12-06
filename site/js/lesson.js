// The lesson engine: turns a lesson's content (data built from content/<lesson>/*.md by
// tools/build_content.py, loaded as root.IdlyContent) into the conversation chat.js plays
// (root.IdlyFlow). Code only: every word kids see lives in the Markdown files.
(function (root) {
  "use strict";

  const KOFI_URL = "https://ko-fi.com/ganapathy";

  // Plain-data copy, so the flow can never change the loaded content (or the other way round).
  const copy = (x) => JSON.parse(JSON.stringify(x));

  function buildLesson(content) {
    if (!content || typeof content !== "object" || !content.scenes) throw new Error("lesson content is missing");
    const FLOW = copy(content.scenes);
    const chapters = copy(content.chapters || []).sort((a, b) => a.n - b.n);

    // What counter.js counts per chapter. A "solved" scene with a puzzle counts when the puzzle is won
    // ("<scene>:solved"); a plain scene counts when it's shown.
    const hasWidget = (id) => !!FLOW[id] && FLOW[id].say.some((item) => item && item.widget);
    const CHAPTERS = chapters.map((ch) => {
      const out = { n: ch.n, hub: ch.hub, ends: ch.ends };
      if (ch.solved.length) out.solved = ch.solved.map((id) => (hasWidget(id) ? `${id}:solved` : id));
      if (ch.secrets.length) out.secrets = ch.secrets;
      return out;
    });

    const WORDS = {};
    for (const ch of chapters) if (ch.words.length) WORDS[ch.n] = ch.words;

    return {
      LESSON: content.lesson,
      START: content.start,
      DEFAULT_WHO: content.narrator,
      CHARACTERS: copy(content.characters),
      FLOW,
      KOFI_URL,
      WIDGETS: copy(content.widgets),
      STORY: content.story ? copy(content.story) : undefined,
      COUNT_BASE: content.countBase,
      CHAPTERS,
      COUNT_EXTRA: content.graduated ? { [content.graduated]: "graduated" } : {},
      WORDS,
      LAST_LEVEL: chapters.length ? chapters[chapters.length - 1].n : 0,
      // Chapter details for tests and tools: number, title, hub, words and the scenes it contains.
      CHAPTER_INFO: chapters.map((ch) => ({ n: ch.n, title: ch.title, hub: ch.hub, words: ch.words, scenes: ch.scenes })),
    };
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { buildLesson, KOFI_URL };
  else root.IdlyFlow = buildLesson(root.IdlyContent);
})(typeof window !== "undefined" ? window : undefined);
