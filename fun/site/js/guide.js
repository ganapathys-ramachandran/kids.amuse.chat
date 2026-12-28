// A step-by-step chat with no code of its own: Kitchen, Feelings, Festivals and others. Its table has rows of topic, who, say
// and tap. The `hello` rows open the chat and the `bye` rows close every topic; both end with a button per topic.
(function (root) {
  "use strict";
  const { tables: [ROWS], say } = root.FunChat.start();
  const rows = (topic) => ROWS.filter((r) => r.topic === topic);
  const TOPICS = root.FunLogic.groups(ROWS, "topic").filter((t) => t !== "hello" && t !== "bye");
  const hello = rows("hello");
  const host = hello[hello.length - 1].who;
  // Buttons that fit a phone: short ones sit two in a row. A longer list comes a page at a time.
  const MOST = TOPICS.join("").length <= 160 ? 14 : 10;
  const PAGE = 8;
  function topics(but, from = 0) {
    const list = TOPICS.filter((t) => t !== but);
    const page = list.length > MOST ? list.slice(from, from + PAGE) : list;
    const buttons = page.map((t) => [t, () => walk(rows(t), () => walk(rows("bye"), null, t))]);
    if (page.length === list.length) return buttons;
    const next = from + PAGE < list.length ? from + PAGE : 0;
    return [...buttons, ["🔽 More of them", () => say([[host, "I've got plenty. How about one of these?"]], topics(but, next))]];
  }
  const menu = ["↩ Something else", () => say([[host, "Of course. What would you like?"]], topics())];

  // Says the rows one at a time. After the last one: `then`, or a button per topic.
  function walk(list, then, but) {
    const [row, ...rest] = list;
    if (!rest.length && !then) return say([[row.who, row.say]], topics(but));
    const go = [row.tap, () => (rest.length ? walk(rest, then, but) : then())];
    return say([[row.who, row.say]], row.topic === "hello" ? [go] : [go, menu]);
  }
  walk(hello, null);
})(window);
