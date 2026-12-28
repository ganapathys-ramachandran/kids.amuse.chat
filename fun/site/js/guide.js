// A step-by-step chat with no code of its own: Kitchen, Feelings and Festivals. Its table has rows of topic, who, say
// and tap. The `hello` rows open the chat and the `bye` rows close every topic; both end with a button per topic.
(function (root) {
  "use strict";
  const { tables: [ROWS], say } = root.FunChat.start();
  const rows = (topic) => ROWS.filter((r) => r.topic === topic);
  const TOPICS = root.FunLogic.groups(ROWS, "topic").filter((t) => t !== "hello" && t !== "bye");
  const hello = rows("hello");
  const topics = (but) => TOPICS.filter((t) => t !== but).map((t) => [t, () => walk(rows(t), () => walk(rows("bye"), null, t))]);
  const menu = ["↩ Something else", () => say([[hello[hello.length - 1].who, "Of course. What would you like?"]], topics())];

  // Says the rows one at a time. After the last one: `then`, or a button per topic.
  function walk(list, then, but) {
    const [row, ...rest] = list;
    if (!rest.length && !then) return say([[row.who, row.say]], topics(but));
    const go = [row.tap, () => (rest.length ? walk(rest, then, but) : then())];
    return say([[row.who, row.say]], row.topic === "hello" ? [go] : [go, menu]);
  }
  walk(hello, null);
})(window);
