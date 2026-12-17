// HURRICANE HUNCH: the questions and their answers.
//
// Each question has four lists, from the answers most people will give to the ones almost nobody will:
//   common    -> HALLWAY TALK   (10 pts)
//   uncommon  -> HONOR ROLL     (25 pts)
//   rare      -> DEAN'S LIST    (50 pts)
//   legendary -> VALEDICTORIAN  (100 pts, keep this to one or two answers)
//
// Write other ways of saying the same answer after a "|": "Chicken nuggets|nuggets|chicken nuggs".
// Capitals, punctuation, "Mr./Mrs./Ms./Dr." and a leading "AP" don't matter, and small typos are forgiven.
//
// The cafeteria and AP lists below are a first draft: check them against what the school really has.
// The two teacher questions are empty on purpose: fill in real names (a question with no answers is skipped).

window.HH_QUESTIONS = [
  {
    prompt: "Name something you can buy in the school cafeteria",
    common: [
      "Pizza|pizza slice|slice of pizza",
      "Chicken nuggets|nuggets|chicken nuggs",
      "French fries|fries",
      "Cookie|cookies|chocolate chip cookie",
      "Chips|bag of chips",
    ],
    uncommon: [
      "Salad|garden salad|caesar salad",
      "Bagel|bagels",
      "Chicken tenders|tenders|chicken fingers|chicken strips",
      "Water|bottled water|water bottle",
      "Burger|hamburger|cheeseburger",
      "Sandwich|sandwiches|sub|hero",
      "Ice cream",
      "Milk|chocolate milk",
    ],
    rare: [
      "Pasta|mac and cheese|macaroni and cheese",
      "Wrap|chicken wrap",
      "Gatorade|sports drink",
      "Juice|apple juice|orange juice",
      "Pretzel|soft pretzel",
      "Muffin",
      "Yogurt|parfait|yogurt parfait",
      "Hot dog",
      "Grilled cheese",
    ],
    legendary: [
      "Fruit cup|apple|banana|fruit",
    ],
  },
  {
    prompt: "Name a teacher who has been working here the longest",
    // Add the longest-serving teachers here, e.g. "Jane Smith|Smith|Mrs Smith".
    common: [],
    uncommon: [],
    rare: [],
    legendary: [],
  },
  {
    prompt: "Name an AP class you can take at our school",
    common: [
      "Calculus AB|calc ab|calculus|calc",
      "Biology|bio",
      "English Language and Composition|english language|lang|ap lang|language and composition",
      "Chemistry|chem",
    ],
    uncommon: [
      "Calculus BC|calc bc",
      "Statistics|stats|stat",
      "English Literature and Composition|english literature|lit|ap lit|literature",
      "Psychology|psych",
      "US History|united states history|apush|american history",
      "Environmental Science|apes|enviro|environmental",
    ],
    rare: [
      "Physics|physics 1|physics c",
      "World History|world",
      "US Government|government|gov|us gov|government and politics",
      "Spanish|spanish language",
      "Precalculus|pre calc|precalc|pre-calculus",
      "Computer Science|computer science principles|csp|comp sci",
    ],
    legendary: [
      "Seminar|ap seminar",
    ],
  },
  {
    prompt: "Name a teacher or staff member who is retired",
    // Add retired teachers and staff here, e.g. "John Doe|Doe|Mr Doe".
    common: [],
    uncommon: [],
    rare: [],
    legendary: [],
  },
];
