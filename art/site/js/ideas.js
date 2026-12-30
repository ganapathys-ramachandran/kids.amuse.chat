// 🎲 Ideas for the Draw pad, for a child who doesn't know what to draw. To add one, add a line: at most 60 letters, something a
// small child can try with a few lines, kind to everybody, and only vegetarian food. tests/art.test.js checks them.
(function (root) {
  "use strict";
  const IDEAS = [
    "A cat in rain boots",
    "An idli on a skateboard",
    "A fish who's afraid of water",
    "Your breakfast, with faces",
    "A house shaped like a shoe",
    "A cloud having a nap",
    "The world's longest dog",
    "An elephant hiding behind a flower",
    "A rocket made of vegetables",
    "What's under the bed? Something nice!",
    "A snail with a castle on its back",
    "The Sun on holiday",
    "A robot watering plants",
    "A banana telling a joke",
    "Your family as fruits",
    "A dragon blowing out birthday candles",
    "An octopus wearing eight socks",
    "A tree that grows balloons",
    "A mango in love with the Moon",
    "The silliest hat in the world",
    "A bird's umbrella",
    "A monster who's scared of mice",
    "A door in the sky. Who opens it?",
    "Your hand. Now turn it into an animal",
    "A penguin at the beach",
    "A samosa playing the drums",
    "A crocodile at the dentist",
    "A bicycle for a giraffe",
    "The map of a treasure island",
    "What the Moon sees at night",
    "A teapot that's really a whale",
    "Yourself, when you're a hundred",
    "A cow jumping over a rainbow",
    "Two snowmen eating ice cream",
    "A lion with a very bad haircut",
    "A caterpillar with twenty shoes",
    "A spaceship that looks like a dosa",
    "A peacock with a new kind of tail",
    "A mouse driving a bus",
    "A flower nobody has ever seen",
    "Somebody you love, laughing",
    "An owl in pyjamas",
    "A tiny town inside a teacup",
    "A scribble, eyes closed. Now what is it?",
    "One line, without lifting your finger",
    "A sock looking for its brother",
    "A lighthouse for lost bees",
    "A turtle with a skate park on its shell",
    "A queue of ants buying ice cream",
    "A pillow fort as big as a hill",
    "The inside of a friendly volcano",
    "A letter to somebody, with no words",
    "What a tree dreams about in winter",
    "A frog in a hot-air balloon",
    "The first day on a brand-new planet",
    "👫 Two of you: one draws a head, the other a body",
    "👫 Two of you: take turns, one line each",
    "👫 Two of you: one scribbles, the other finds an animal",
    "👫 Two of you: draw each other. No peeking!",
    "🌈 Rainbow paint: a very fancy snake",
    "🌈 Rainbow paint: fireworks for tonight",
    "🪞 Mirror: a butterfly with moustaches",
    "🪞 Mirror: a monster's face",
    "🪞 Mirror: a castle with two towers",
    "✳️ Kaleidoscope: a snowflake for summer",
    "✳️ Kaleidoscope: a kolam for your door",
  ];

  // Deals every idea once, in a mixed order, before any comes again; and never the same one twice in a row.
  function dealer(list, rand) {
    let deck = [];
    let last = null;
    return () => {
      if (!deck.length) {
        deck = list.slice();
        for (let i = deck.length - 1; i > 0; i--) {
          const j = Math.floor(rand() * (i + 1));
          [deck[i], deck[j]] = [deck[j], deck[i]];
        }
        if (deck.length > 1 && deck[deck.length - 1] === last) deck.unshift(deck.pop());
      }
      return (last = deck.pop());
    };
  }

  const api = { IDEAS, dealer };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArtIdeas = api;
})(typeof window !== "undefined" ? window : globalThis);
