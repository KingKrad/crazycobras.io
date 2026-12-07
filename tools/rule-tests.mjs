// Tests Wikidata rules the way a player's answer meets them: each answer goes through src/check.js's own
// query (checkQuery: entity search, then the rule) and its label filters (exclude, titleRx, the block list).
// Every rule in tools/audit-sources.mjs has a case here: at least five right answers it must accept and five
// plausible wrong ones it must reject.
//   node tools/rule-tests.mjs                   every case (the rule as written in tools/audit-sources.mjs)
//   node tools/rule-tests.mjs --only "Name a Ford model;Name a university"
//   node tools/rule-tests.mjs --generated       the rule as generated into src/*-classes.js instead
//   node tools/rule-tests.mjs --json out.json   also write the results
import fs from "node:fs";
import { execFile } from "node:child_process";
import { checkQuery, BLOCK_RE } from "../src/check.js";
import { AUDIT_SOURCES } from "./audit-sources.mjs";

export const TESTS = {
  // ---- food
  "Name a fast food chain": { pos: ["McDonald's", "Burger King", "KFC", "Wendy's", "Taco Bell", "Chick-fil-A", "Five Guys", "Popeyes"], neg: ["Toyota", "Walmart", "Coca-Cola", "pizza", "IKEA", "Big Mac", "Nike"] },
  "Name a nut or seed": { pos: ["cashew", "peanut", "sunflower seed", "pistachio", "hazelnut", "pumpkin seed", "macadamia"], neg: ["pizza", "apple", "carrot", "bread", "rice", "banana"] },
  // ---- animals
  "Name an animal you'd see on safari": { pos: ["lion", "elephant", "giraffe", "zebra", "hippopotamus", "cheetah", "wildebeest"], neg: ["penguin", "kangaroo", "polar bear", "llama", "panda", "car"] },
  "Name an animal at the zoo": { pos: ["lion", "elephant", "giraffe", "penguin", "gorilla", "flamingo", "meerkat"], neg: ["car", "pizza", "chair", "London", "football", "oak"] },
  "Name a bird of prey": { pos: ["golden eagle", "red-tailed hawk", "peregrine falcon", "osprey", "barn owl", "bald eagle", "kestrel"], neg: ["robin", "penguin", "parrot", "swan", "chicken", "pigeon"] },
  // ---- places
  "Name a country that borders China": { pos: ["India", "Russia", "Mongolia", "North Korea", "Vietnam", "Nepal", "Kazakhstan"], neg: ["Japan", "Thailand", "Australia", "South Korea", "Indonesia", "Brazil"] },
  "Name a country that borders Russia": { pos: ["China", "Ukraine", "Finland", "Norway", "Mongolia", "Georgia", "Kazakhstan"], neg: ["Germany", "Japan", "Sweden", "Canada", "Turkey", "Romania"] },
  "Name a country that borders Brazil": { pos: ["Argentina", "Colombia", "Peru", "Venezuela", "Bolivia", "Uruguay", "Paraguay"], neg: ["Chile", "Ecuador", "Mexico", "Portugal", "Cuba", "Spain"] },
  "Name a country that borders France": { pos: ["Spain", "Italy", "Germany", "Belgium", "Switzerland", "Luxembourg", "Andorra"], neg: ["Portugal", "Austria", "Ireland", "England", "Poland", "Denmark"] },
  "Name a country that borders Germany": { pos: ["France", "Poland", "Austria", "Denmark", "Netherlands", "Czech Republic", "Switzerland"], neg: ["Italy", "Spain", "Hungary", "Sweden", "Slovakia", "Norway"] },
  "Name a university": { pos: ["Harvard University", "Yale University", "University of Oxford", "Stanford University", "MIT", "Sorbonne", "University of Tokyo"], neg: ["Eton College", "Google", "London", "Hogwarts", "Phillips Exeter Academy", "Microsoft"] },
  "Name a famous ship": { pos: ["Titanic", "Mayflower", "HMS Victory", "Queen Mary 2", "Lusitania", "Bismarck", "Cutty Sark"], neg: ["Boeing 747", "Apollo 11", "Concorde", "Ford Mustang", "London", "Moby Dick"] },
  "Name a country where people drive on the left": { pos: ["United Kingdom", "Australia", "Japan", "India", "Ireland", "New Zealand", "Thailand"], neg: ["France", "United States", "Germany", "China", "Brazil", "Canada"] },
  "Name a country where Spanish is spoken": { pos: ["Spain", "Mexico", "Argentina", "Colombia", "Peru", "Chile", "Cuba"], neg: ["Brazil", "Portugal", "France", "Italy", "Philippines", "Haiti"] },
  "Name a country where French is spoken": { pos: ["France", "Canada", "Belgium", "Switzerland", "Senegal", "Haiti", "Madagascar"], neg: ["Spain", "Germany", "Brazil", "Mexico", "Italy", "Netherlands"] },
  "Name a country with no coastline": { pos: ["Switzerland", "Austria", "Bolivia", "Paraguay", "Nepal", "Mongolia", "Hungary"], neg: ["Italy", "Peru", "Chile", "Germany", "France", "Japan"] },
  "Name a country in the European Union": { pos: ["France", "Germany", "Italy", "Spain", "Poland", "Ireland", "Estonia"], neg: ["Switzerland", "Norway", "United Kingdom", "Turkey", "Iceland", "Serbia"] },
  "Name a city on the Mediterranean Sea": { pos: ["Barcelona", "Marseille", "Naples", "Alexandria", "Tel Aviv", "Beirut", "Valletta"], neg: ["Madrid", "Paris", "Rome", "Lisbon", "Cairo", "Milan"] },
  "Name a capital that isn't its country's biggest city": { pos: ["Canberra", "Ottawa", "Brasília", "Washington, D.C.", "Bern", "Ankara", "Abuja"], neg: ["Paris", "London", "Tokyo", "Madrid", "Moscow", "Sydney"] },
  "Name a US state capital that isn't the state's biggest city": { pos: ["Sacramento", "Albany", "Tallahassee", "Austin", "Harrisburg", "Springfield", "Olympia"], neg: ["Boston", "Denver", "Phoenix", "Los Angeles", "Atlanta", "Honolulu"] },
  "Name a Nordic country": { pos: ["Sweden", "Norway", "Denmark", "Finland", "Iceland"], neg: ["Germany", "Estonia", "Netherlands", "Russia", "Scotland", "Poland"] },
  "Name a country with a red and white flag": { pos: ["Canada", "Switzerland", "Denmark", "Austria", "Turkey", "Peru", "Indonesia"], neg: ["France", "Italy", "United States", "Germany", "Brazil", "Sweden"] },
  // ---- people and screen
  "Name a famous queen": { pos: ["Elizabeth II", "Cleopatra", "Queen Victoria", "Marie Antoinette", "Catherine the Great", "Mary, Queen of Scots", "Nefertiti"], neg: ["Freddie Mercury", "Beyoncé", "Henry VIII", "Madonna", "Napoleon", "Joan of Arc"] },
  "Name a famous detective": { pos: ["Sherlock Holmes", "Hercule Poirot", "Miss Marple", "Columbo", "Nancy Drew", "Philip Marlowe", "Inspector Clouseau"], neg: ["James Bond", "Harry Potter", "Batman", "Superman", "Darth Vader", "Frodo Baggins"] },
  "Name a Disney song": { pos: ["Let It Go", "Hakuna Matata", "Under the Sea", "A Whole New World", "Circle of Life", "Be Our Guest", "How Far I'll Go", "Colors of the Wind", "Part of Your World", "Remember Me"], neg: ["Bohemian Rhapsody", "Thriller", "Hey Jude", "Imagine", "Yesterday", "Hotel California"] },
  "Name a movie with an animal in the title": { pos: ["The Lion King", "The Silence of the Lambs", "Snakes on a Plane", "Black Swan", "Reservoir Dogs", "Raging Bull", "The Wolf of Wall Street"], neg: ["Titanic", "Avatar", "Inception", "Frozen", "The Godfather", "Casablanca"] },
  "Name a kids' TV show": { pos: ["SpongeBob SquarePants", "Peppa Pig", "Bluey", "Sesame Street", "Dora the Explorer", "Paw Patrol", "Blue's Clues"], neg: ["Breaking Bad", "The Sopranos", "Game of Thrones", "Friends", "The Office", "Toy Story"] },
  "Name a Disney character": { pos: ["Mickey Mouse", "Donald Duck", "Goofy", "Simba", "Ariel", "Elsa", "Buzz Lightyear"], neg: ["Bugs Bunny", "Shrek", "SpongeBob SquarePants", "Homer Simpson", "Superman", "Pikachu"] },
  "Name a Disney princess": { pos: ["Cinderella", "Ariel", "Belle", "Mulan", "Pocahontas", "Rapunzel", "Moana"], neg: ["Elsa", "Fiona", "Princess Peach", "Princess Leia", "Anastasia", "Zelda"] },
  "Name an NBA team": { pos: ["Los Angeles Lakers", "Chicago Bulls", "Boston Celtics", "Golden State Warriors", "Miami Heat", "San Antonio Spurs", "Toronto Raptors"], neg: ["New York Yankees", "Dallas Cowboys", "Manchester United", "Harlem Globetrotters", "Chicago Cubs", "Toronto Maple Leafs"] },
  "Name a football (soccer) position": { pos: ["goalkeeper", "striker", "defender", "midfielder", "sweeper", "winger", "full-back"], neg: ["quarterback", "pitcher", "point guard", "referee", "linebacker", "shortstop"] },
  "Name a school subject": { pos: ["mathematics", "history", "geography", "physics", "chemistry", "biology", "physical education"], neg: ["pizza", "football", "London", "teacher", "desk", "car"] },
  "Name a type of jewellery": { pos: ["necklace", "bracelet", "earring", "brooch", "tiara", "anklet", "pendant"], neg: ["hat", "shoe", "scarf", "glove", "sock", "belt"] },
  "Name a perfume": { pos: ["Chanel No. 5", "Shalimar", "Opium", "Angel", "J'adore", "CK One", "Poison"], neg: ["Coca-Cola", "Nike", "lipstick", "shampoo", "Toyota", "soap"] },
  "Name a zodiac sign": { pos: ["Leo", "Scorpio", "Aries", "Virgo", "Capricorn", "Pisces", "Sagittarius"], neg: ["Orion", "Ursa Major", "Mars", "Dragon", "Venus", "Cassiopeia"] },
  "Name a Frank Ocean, Khalid or Daniel Caesar song": { pos: ["Thinking Bout You", "Pink + White", "Nights", "Ivy", "Location", "Talk", "Best Part", "Novacane", "Young Dumb & Broke"], neg: ["Bohemian Rhapsody", "Blinding Lights", "Hotline Bling", "Shape of You", "Thriller", "Bad Guy"] },
  "Name a famous robot": { pos: ["R2-D2", "C-3PO", "Optimus Prime", "Bender", "Robby the Robot", "ASIMO", "Marvin the Paranoid Android", "Data"], neg: ["Darth Vader", "Superman", "Iron Man", "Pinocchio", "Frankenstein", "Spock"] },
  "Name a train": { pos: ["Orient Express", "Flying Scotsman", "Shinkansen", "Thomas the Tank Engine", "Hogwarts Express", "Eurostar", "TGV"], neg: ["Boeing 747", "Titanic", "Ford Model T", "Concorde", "London Underground station", "Grand Central Terminal"] },
  // ---- GEARHEAD
  "Name a German car brand": { pos: ["BMW", "Mercedes-Benz", "Audi", "Volkswagen", "Porsche", "Opel", "Maybach"], neg: ["Toyota", "Ferrari", "Ford", "Volvo", "Renault", "Fiat"] },
  "Name a British car brand": { pos: ["Rolls-Royce", "Bentley", "Aston Martin", "Jaguar", "Land Rover", "Lotus", "McLaren"], neg: ["BMW", "Ferrari", "Toyota", "Ford", "Volvo", "Peugeot"] },
  "Name an Italian car brand": { pos: ["Ferrari", "Lamborghini", "Fiat", "Alfa Romeo", "Maserati", "Lancia", "Pagani"], neg: ["BMW", "Toyota", "Ford", "Bugatti", "Renault", "Seat"] },
  "Name a Japanese car brand": { pos: ["Toyota", "Honda", "Nissan", "Mazda", "Subaru", "Mitsubishi Motors", "Lexus"], neg: ["Hyundai", "Kia", "Ford", "BMW", "Ferrari", "Tesla"] },
  "Name an American car brand": { pos: ["Ford", "Chevrolet", "Tesla", "Jeep", "Cadillac", "Dodge", "Buick"], neg: ["Toyota", "BMW", "Ferrari", "Volvo", "Honda", "Kia"] },
  "Name a car company founder": { pos: ["Henry Ford", "Enzo Ferrari", "Ferdinand Porsche", "Ferruccio Lamborghini", "Soichiro Honda", "Kiichiro Toyoda", "Louis Chevrolet"], neg: ["Bill Gates", "Steve Jobs", "Lewis Hamilton", "Albert Einstein", "Walt Disney", "Mark Zuckerberg"] },
  "Name a car designer or engineer": { pos: ["Ferdinand Porsche", "Giorgetto Giugiaro", "Gordon Murray", "Adrian Newey", "Ian Callum", "Marcello Gandini", "Battista Pininfarina"], neg: ["Lewis Hamilton", "Bill Gates", "Leonardo da Vinci", "Steve Jobs", "Michael Schumacher", "Albert Einstein"] },
  "Name a Ford model": { pos: ["Ford Mustang", "Ford F-150", "Ford Focus", "Ford Fiesta", "Ford Model T", "Ford Explorer", "Ford GT40"], neg: ["Chevrolet Camaro", "Toyota Corolla", "Honda Civic", "BMW M3", "Tesla Model S", "Dodge Viper"] },
  "Name a Chevrolet model": { pos: ["Chevrolet Corvette", "Chevrolet Camaro", "Chevrolet Silverado", "Chevrolet Impala", "Chevrolet Malibu", "Chevrolet Tahoe", "Chevrolet Bel Air"], neg: ["Ford Mustang", "Toyota Corolla", "Dodge Charger", "Honda Accord", "Ford F-150", "BMW X5"] },
  "Name a Toyota model": { pos: ["Toyota Camry", "Toyota Corolla", "Toyota Prius", "Toyota RAV4", "Toyota Supra", "Toyota Land Cruiser", "Toyota Hilux"], neg: ["Honda Civic", "Nissan Skyline", "Ford Focus", "Mazda MX-5", "Nissan Altima", "Subaru Impreza"] },
  "Name a Honda model": { pos: ["Honda Civic", "Honda Accord", "Honda CR-V", "Honda Odyssey", "Honda NSX", "Honda Jazz", "Honda S2000"], neg: ["Toyota Camry", "Nissan Altima", "Ford Focus", "Nissan Sentra", "Mazda 3", "Subaru Outback"] },
  "Name a BMW model": { pos: ["BMW 3 Series", "BMW 5 Series", "BMW M3", "BMW X5", "BMW i3", "BMW Z4", "BMW 7 Series"], neg: ["Audi A4", "Mercedes-Benz C-Class", "Mini Cooper", "Porsche 911", "Toyota Supra", "Volkswagen Golf"] },
  "Name a muscle car": { pos: ["Ford Mustang", "Chevrolet Camaro", "Dodge Challenger", "Dodge Charger", "Pontiac GTO", "Plymouth Road Runner", "Chevrolet Chevelle"], neg: ["Toyota Prius", "Honda Civic", "Ferrari F40", "Volkswagen Beetle", "Mini Cooper", "Tesla Model 3"] },
  "Name a minivan or people carrier": { pos: ["Honda Odyssey", "Toyota Sienna", "Chrysler Pacifica", "Dodge Grand Caravan", "Renault Espace", "Kia Carnival", "Volkswagen Sharan"], neg: ["Ford Mustang", "Porsche 911", "Toyota Corolla", "Jeep Wrangler", "Ford F-150", "Mazda MX-5"] },
  "Name an electric car brand or model": { pos: ["Tesla Model 3", "Nissan Leaf", "Tesla Model S", "Chevrolet Bolt", "BMW i3", "Rivian", "Polestar"], neg: ["Ford Mustang", "Toyota Corolla", "Ferrari F40", "Jeep Wrangler", "Volvo 240", "Dodge Viper"] },
  "Name a hybrid car": { pos: ["Toyota Prius", "Honda Insight", "Toyota Camry Hybrid", "Porsche 918 Spyder", "Chevrolet Volt", "BMW i8", "Lexus RX 400h"], neg: ["Ford Mustang", "Tesla Model 3", "Nissan Leaf", "Ferrari F40", "Jeep Wrangler", "Volkswagen Beetle"] },
  "Name a JDM car": { pos: ["Toyota Supra", "Nissan Skyline", "Mazda RX-7", "Honda NSX", "Mitsubishi Lancer Evolution", "Subaru Impreza WRX", "Nissan Silvia"], neg: ["Ford Mustang", "BMW M3", "Hyundai i30", "Volkswagen Golf", "Ferrari F40", "Chevrolet Corvette"] },
  "Name a car with an animal name": { pos: ["Ford Mustang", "Dodge Viper", "Plymouth Barracuda", "Chevrolet Impala", "AC Cobra", "Ford Bronco", "Volkswagen Rabbit"], neg: ["Toyota Corolla", "Honda Civic", "Ford Focus", "BMW 3 Series", "Ferrari F40", "Tesla Model S"] },
  "Name a Christmas movie character": { pos: ["the Grinch", "Kevin McCallister", "Buddy the Elf", "Ralphie Parker", "Clark Griswold", "Jack Skellington", "Scott Calvin"], neg: ["Harry Potter", "Darth Vader", "Shrek", "Simba", "James Bond", "Indiana Jones"] },
  "Name a Christmas food or treat": { pos: ["panettone", "stollen", "Christmas pudding", "mince pie", "gingerbread", "eggnog", "lebkuchen"], neg: ["pizza", "hamburger", "sushi", "taco", "spaghetti", "french fries"] },
  "Name something you hang on a Christmas tree": { pos: ["tinsel", "Christmas ornament", "Christmas lights", "bauble", "garland", "candy cane", "Christmas star"], neg: ["pizza", "car", "hammer", "chair", "shoe", "laptop"] },
  "Name a Formula 1 world champion": { pos: ["Lewis Hamilton", "Max Verstappen", "Michael Schumacher", "Ayrton Senna", "Alain Prost", "Niki Lauda", "Juan Manuel Fangio"], neg: ["Stirling Moss", "Charles Leclerc", "Valentino Rossi", "Dale Earnhardt", "Rubens Barrichello", "Mark Webber"] },
  "Name a motorsport series or famous race": { pos: ["Formula One", "NASCAR Cup Series", "IndyCar Series", "Indianapolis 500", "24 Hours of Le Mans", "Monaco Grand Prix", "World Rally Championship"], neg: ["Tour de France", "Wimbledon", "Super Bowl", "Boston Marathon", "Olympic Games", "Kentucky Derby"] },
  "Name a famous movie or TV car": { pos: ["Herbie", "KITT", "General Lee", "Batmobile", "Lightning McQueen", "Ecto-1", "Bumblebee"], neg: ["Ford Mustang", "Toyota Corolla", "Batman", "Titanic", "R2-D2", "Millennium Falcon"] },
  "Name a car TV show or channel": { pos: ["Top Gear", "The Grand Tour", "Pimp My Ride", "Fast N' Loud", "Wheeler Dealers", "Overhaulin'", "Car SOS"], neg: ["Breaking Bad", "Friends", "MasterChef", "The Simpsons", "Grey's Anatomy", "Survivor"] },
  "Name a type of fuel": { pos: ["gasoline", "diesel fuel", "hydrogen", "ethanol", "kerosene", "biodiesel", "liquefied petroleum gas"], neg: ["water", "oxygen", "engine oil", "brake fluid", "sand", "milk"] },
  "Name a part of an engine": { pos: ["piston", "spark plug", "crankshaft", "camshaft", "cylinder head", "connecting rod", "timing belt"], neg: ["steering wheel", "windshield", "tire", "seat belt", "bumper", "headlamp"] },
  // ---- CHRISTMAS
  "Name a Christmas carol": { pos: ["Silent Night", "Deck the Halls", "Joy to the World", "O Holy Night", "Hark! The Herald Angels Sing", "O Come, All Ye Faithful", "Away in a Manger"], neg: ["Bohemian Rhapsody", "Thriller", "Hey Jude", "Imagine", "Yesterday", "Let It Go"] },
  "Name a song about Santa": { pos: ["Santa Claus Is Comin' to Town", "Here Comes Santa Claus", "Santa Baby", "I Saw Mommy Kissing Santa Claus", "Santa Tell Me", "Up on the Housetop", "Rudolph the Red-Nosed Reindeer"], neg: ["Silent Night", "Jingle Bell Rock", "Bohemian Rhapsody", "Let It Snow", "Thriller", "Imagine"] },
  "Name a Christmas movie from the '80s or '90s": { pos: ["Home Alone", "Home Alone 2: Lost in New York", "National Lampoon's Christmas Vacation", "A Christmas Story", "Scrooged", "Jingle All the Way", "The Santa Clause"], neg: ["Elf", "The Polar Express", "Love Actually", "It's a Wonderful Life", "Holiday Inn", "Titanic"] },
  "Name a Christmas movie from 2000 or later": { pos: ["Elf", "The Polar Express", "Love Actually", "Klaus", "Arthur Christmas", "The Holiday", "Bad Santa"], neg: ["Home Alone", "A Christmas Story", "It's a Wonderful Life", "Scrooged", "Titanic", "Avatar"] },
  "Name a character in A Christmas Carol": { pos: ["Ebenezer Scrooge", "Tiny Tim", "Bob Cratchit", "Jacob Marley", "Ghost of Christmas Past", "Ghost of Christmas Present", "Fezziwig"], neg: ["Oliver Twist", "the Grinch", "Santa Claus", "Kevin McCallister", "Sherlock Holmes", "Harry Potter"] },
  "Name a character in The Nightmare Before Christmas": { pos: ["Jack Skellington", "Sally", "Oogie Boogie", "Zero", "Lock, Shock and Barrel", "Mayor of Halloween Town", "Dr. Finkelstein"], neg: ["the Grinch", "Edward Scissorhands", "Beetlejuice", "Mickey Mouse", "Shrek", "Coraline"] },
  "Name a character in Home Alone": { pos: ["Kevin McCallister", "Harry Lyme", "Marv Murchins", "Kate McCallister", "Buzz McCallister", "Old Man Marley", "Peter McCallister"], neg: ["Buddy", "the Grinch", "Ebenezer Scrooge", "Ralphie Parker", "Clark Griswold", "Jack Skellington"] },
  "Name a Christmas pop song": { pos: ["All I Want for Christmas Is You", "Last Christmas", "Santa Tell Me", "Mistletoe", "Underneath the Tree", "Do They Know It's Christmas?", "Wonderful Christmastime"], neg: ["Bohemian Rhapsody", "Thriller", "Shape of You", "Hey Jude", "Imagine", "Let It Go"] },
  "Name a Christmas cartoon or TV special": { pos: ["A Charlie Brown Christmas", "How the Grinch Stole Christmas!", "Rudolph the Red-Nosed Reindeer", "Frosty the Snowman", "The Snowman", "Santa Claus Is Comin' to Town", "Mickey's Christmas Carol"], neg: ["Home Alone", "Elf", "The Simpsons", "Frozen", "Toy Story", "SpongeBob SquarePants"] },
  "Name a singer with a famous Christmas album": { pos: ["Mariah Carey", "Michael Bublé", "Bing Crosby", "Nat King Cole", "Elvis Presley", "Pentatonix", "Kelly Clarkson"], neg: ["Eminem", "Kurt Cobain", "Ozzy Osbourne", "Jimi Hendrix", "Albert Einstein", "Tupac Shakur"] },
  "Name a Christmas food from another country": { pos: ["panettone", "stollen", "Christmas pudding", "mince pie", "bûche de Noël", "lebkuchen", "pfeffernüsse"], neg: ["pizza", "hamburger", "sushi", "taco", "apple", "spaghetti"] },
  "Name a Christmas cookie or sweet": { pos: ["gingerbread", "candy cane", "stollen", "lebkuchen", "springerle", "panettone", "pfeffernüsse"], neg: ["pizza", "hamburger", "sushi", "taco", "spaghetti", "french fries"] },
  "Name a city with a famous Christmas market or tree": { pos: ["Nuremberg", "Vienna", "Strasbourg", "Dresden", "Cologne", "Prague", "Salzburg"], neg: ["Cairo", "Mumbai", "Dubai", "Lagos", "Riyadh", "Lima"] },
  "Name a Christmas decoration": { pos: ["Christmas tree", "tinsel", "Christmas ornament", "wreath", "Advent wreath", "nativity scene", "Christmas lights"], neg: ["pizza", "car", "hammer", "chair", "shoe", "laptop"] },
  "Name a Christmas creature or monster": { pos: ["Krampus", "Yule Cat", "Gryla", "Yule Lads", "Belsnickel", "Perchta", "Mari Lwyd"], neg: ["Dracula", "Bigfoot", "Godzilla", "Frankenstein", "Medusa", "werewolf"] },
  "Name a Christmas tradition": { pos: ["Christmas tree", "Advent calendar", "Christmas stocking", "Christmas card", "Advent wreath", "Yule log", "Christmas market", "wassailing"], neg: ["Halloween", "Easter egg", "pizza", "football", "Thanksgiving", "fireworks"] },
  "Name a Christmas tradition from another country": { pos: ["Krampusnacht", "Sinterklaas", "La Befana", "Yule Goat", "Las Posadas", "Saint Lucy's Day", "Christmas market", "Julbord"], neg: ["Halloween", "Thanksgiving", "Diwali", "Ramadan", "pizza", "Oktoberfest"] },
  "Name a famous elf": { pos: ["Legolas", "Dobby", "Galadriel", "Elrond", "Arwen", "Thranduil", "Hermey"], neg: ["Gandalf", "Frodo Baggins", "Harry Potter", "Yoda", "Shrek", "Santa Claus"] },
  "Name a kind of Christmas tree": { pos: ["Fraser fir", "Douglas fir", "balsam fir", "noble fir", "Norway spruce", "Nordmann fir", "blue spruce"], neg: ["oak", "maple", "palm", "birch", "willow", "apple tree"] },
  "Name a Christmas movie character": { pos: ["the Grinch", "Kevin McCallister", "Buddy", "Ebenezer Scrooge", "Ralphie Parker", "Clark Griswold", "Jack Skellington"], neg: ["Harry Potter", "Darth Vader", "Shrek", "Simba", "James Bond", "Indiana Jones"] },
  "Name a country where Christmas is in summer": { pos: ["Australia", "New Zealand", "South Africa", "Argentina", "Chile", "Brazil", "Peru"], neg: ["Canada", "Russia", "Norway", "Germany", "United States", "Japan"] },
  "Name a song from a Christmas movie": { pos: ["White Christmas", "You're a Mean One, Mr. Grinch", "Believe", "Where Are You Christmas?", "Somewhere in My Memory", "Christmas Vacation", "Have Yourself a Merry Little Christmas"], neg: ["Bohemian Rhapsody", "Let It Go", "Thriller", "Hey Jude", "Imagine", "Feliz Navidad"] },
  "Name a Queen song": { pos: ["Bohemian Rhapsody", "We Will Rock You", "Another One Bites the Dust", "Don't Stop Me Now", "Radio Ga Ga", "Somebody to Love", "Killer Queen"], neg: ["Hey Jude", "Stairway to Heaven", "Imagine", "Thriller", "Hotel California", "Smells Like Teen Spirit"] },
  "Name a Dua Lipa song": { pos: ["Levitating", "New Rules", "Don't Start Now", "Physical", "Houdini", "IDGAF", "One Kiss"], neg: ["Bad Guy", "Shake It Off", "Rolling in the Deep", "Firework", "Toxic", "Flowers"] },
  "Name a Green Day song": { pos: ["American Idiot", "Basket Case", "Good Riddance (Time of Your Life)", "Boulevard of Broken Dreams", "Wake Me Up When September Ends", "Holiday", "Longview"], neg: ["Mr. Brightside", "All the Small Things", "Smells Like Teen Spirit", "Seven Nation Army", "Wonderwall", "Creep"] },
  "Name a Harry Styles song": { pos: ["As It Was", "Watermelon Sugar", "Sign of the Times", "Adore You", "Golden", "Late Night Talking", "Falling"], neg: ["What Makes You Beautiful", "Shape of You", "Blinding Lights", "Levitating", "Bad Guy", "Stay"] },
  "Name a Metallica song": { pos: ["Enter Sandman", "Nothing Else Matters", "Master of Puppets", "One", "The Unforgiven", "Fade to Black", "Sad but True"], neg: ["Paranoid", "Back in Black", "Highway to Hell", "Smoke on the Water", "Iron Man", "Crazy Train"] },
  "Name a Nirvana song": { pos: ["Smells Like Teen Spirit", "Come as You Are", "Heart-Shaped Box", "Lithium", "In Bloom", "All Apologies", "Rape Me"], neg: ["Black Hole Sun", "Creep", "Jeremy", "Even Flow", "Plush", "Basket Case"] },
  "Name a Sabrina Carpenter song": { pos: ["Espresso", "Please Please Please", "Feather", "Nonsense", "Taste", "Because I Liked a Boy", "Bed Chem"], neg: ["Drivers License", "Good 4 U", "Anti-Hero", "Flowers", "Vampire", "Houdini"] },
  "Name a Whitney Houston song": { pos: ["I Will Always Love You", "I Wanna Dance with Somebody (Who Loves Me)", "Greatest Love of All", "How Will I Know", "Saving All My Love for You", "I'm Every Woman", "One Moment in Time"], neg: ["My Heart Will Go On", "Hero", "Respect", "Vision of Love", "Like a Virgin", "Halo"] },
  "Name an Oasis song": { pos: ["Wonderwall", "Don't Look Back in Anger", "Champagne Supernova", "Live Forever", "Supersonic", "Stop Crying Your Heart Out", "Some Might Say"], neg: ["Bitter Sweet Symphony", "Song 2", "Parklife", "Creep", "Yellow", "Common People"] },
  "Name a Frank Sinatra song": { pos: ["My Way", "Fly Me to the Moon", "Strangers in the Night", "New York, New York", "That's Life", "Come Fly with Me", "Something Stupid"], neg: ["What a Wonderful World", "Blue Suede Shoes", "Unchained Melody", "Mack the Knife", "Moon River", "Respect"] },
  "Name a Led Zeppelin song": { pos: ["Stairway to Heaven", "Whole Lotta Love", "Kashmir", "Immigrant Song", "Black Dog", "Rock and Roll", "Ramble On"], neg: ["Paranoid", "Hotel California", "Free Bird", "Smoke on the Water", "Comfortably Numb", "Bohemian Rhapsody"] },
  "Name a Radiohead song": { pos: ["Creep", "Karma Police", "Paranoid Android", "No Surprises", "High and Dry", "Fake Plastic Trees", "Everything in Its Right Place"], neg: ["Wonderwall", "Yellow", "Song 2", "Bitter Sweet Symphony", "Teardrop", "Smells Like Teen Spirit"] },
  "Name a song by The Who": { pos: ["My Generation", "Baba O'Riley", "Pinball Wizard", "Won't Get Fooled Again", "Behind Blue Eyes", "Who Are You", "Substitute"], neg: ["Satisfaction", "Paint It Black", "Sunshine of Your Love", "Purple Haze", "Layla", "Hey Jude"] },
  "Name a Shakespeare play": { pos: ["Hamlet", "Macbeth", "Romeo and Juliet", "Othello", "King Lear", "A Midsummer Night's Dream", "The Tempest"], neg: ["Doctor Faustus", "The Importance of Being Earnest", "Death of a Salesman", "Pygmalion", "Paradise Lost", "Venus and Adonis"] },
  "Name an Office (US) character": { pos: ["Michael Scott", "Dwight Schrute", "Jim Halpert", "Pam Beesly", "Andy Bernard", "Kevin Malone", "Angela Martin"], neg: ["David Brent", "Leslie Knope", "Ron Swanson", "Chandler Bing", "Sheldon Cooper", "Ted Mosby"] },
  "Name a Lord of the Rings character": { pos: ["Gandalf", "Frodo Baggins", "Aragorn", "Legolas", "Gollum", "Samwise Gamgee", "Saruman"], neg: ["Harry Potter", "Dumbledore", "Luke Skywalker", "Jon Snow", "Aslan", "Tyrion Lannister"] },
  "Name a poem or story about Santa": { pos: ["A Visit from St. Nicholas", "The Polar Express", "Yes, Virginia, there is a Santa Claus", "How the Grinch Stole Christmas!", "The Night Before Christmas", "Olive, the Other Reindeer", "Santa Calls"], neg: ["Hamlet", "Moby-Dick", "The Raven", "Harry Potter and the Philosopher's Stone", "The Hobbit", "Charlotte's Web"] },
};

const args = process.argv.slice(2);
const arg = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
function ask(query) {
  return new Promise((resolve) => {
    let tries = 0, t0 = 0;
    const go = () => (t0 = Date.now()) && execFile("curl", ["-s", "-m", "15", "-X", "POST", "-H", "Accept: application/sparql-results+json",
      "-H", "User-Agent: vroomillion-rule-tests/1.0 (trivia game data)", "--data-urlencode", "query@-", "-w", "\n%{http_code}",
      "https://query.wikidata.org/sparql"], { maxBuffer: 8 << 20 }, (err, out) => {
      const cut = out ? out.lastIndexOf("\n") : -1;
      const code = cut >= 0 ? out.slice(cut + 1).trim() : "000";
      if (!err && code === "200") { try { const r = JSON.parse(out.slice(0, cut)).results.bindings; r.ms = Date.now() - t0; return resolve(r); } catch { /* */ } }
      if (code === "429" && ++tries < 5) return setTimeout(go, 10000 * tries);
      if (code !== "429" && ++tries < 2) return setTimeout(go, 2000);
      resolve({ error: code });
    }).stdin.end(query);
    go();
  });
}
// src/check.js wikidataLookup, minus the network plumbing
export async function judge(rule, answer) {
  const rows = await ask(checkQuery(rule.where, answer, !!rule.exact));
  const ms = rows.ms ?? 15000; // (the last try's own time: waiting out a 429 isn't the rule's fault)
  if (rows.error) return { error: rows.error, ms };
  const row = rows[0];
  if (!row) return { found: false, ms };
  const label = String(row.l.value).replace(/\s*\([^)]*\)\s*/g, " ").trim().toLowerCase();
  const ex = rule.exclude ? new RegExp(rule.exclude, "i") : null;
  const title = rule.titleRx ? new RegExp(rule.titleRx, "i") : null;
  return { found: !!label && label.length <= 60 && !BLOCK_RE.test(label) && !(ex && ex.test(label)) && !(title && !title.test(label)), label, ms };
}

export async function liveRule(prompt, generated) {
  if (!generated) return AUDIT_SOURCES[prompt] || null;
  const { CLASSES } = await import("../src/answer-classes.js");
  const { CATALOG_CLASSES } = await import("../src/catalog-classes.js");
  return CLASSES[prompt] || CATALOG_CLASSES[prompt] || null;
}

async function main() {
  const only = arg("--only") ? new Set(arg("--only").split(";").map((s) => s.trim())) : null;
  const cases = Object.entries(TESTS).filter(([p]) => (!only || only.has(p)) && AUDIT_SOURCES[p]);
  const results = {};
  let bad = 0;
  const work = [...cases];
  await Promise.all([0, 1, 2].map(async () => {
    while (work.length) {
      const [p, t] = work.shift();
      const rule = await liveRule(p, args.includes("--generated"));
      if (!rule) { results[p] = { error: "no rule" }; bad++; continue; }
      const pos = [], neg = [];
      for (const a of t.pos) pos.push({ a, ...(await judge(rule, a)) });
      for (const a of t.neg) neg.push({ a, ...(await judge(rule, a)) });
      const posOk = pos.filter((x) => x.found).length, negBad = neg.filter((x) => x.found).length;
      // the live check gives Wikidata about 3 seconds (src/check.js): a rule that's right but slower than that
      // fails for players, so the median lookup must come in under it
      const times = [...pos, ...neg].map((x) => x.ms).sort((a, b) => a - b);
      const medianMs = times[Math.floor(times.length / 2)];
      const pass = posOk >= 5 && negBad === 0 && medianMs <= 3000;
      if (!pass) bad++;
      results[p] = { pass, posOk, posN: pos.length, negBad, negN: neg.length, medianMs, pos, neg };
      console.log(`${pass ? "PASS" : "FAIL"} ${p}: accepts ${posOk}/${pos.length} right${pos.filter((x) => !x.found).map((x) => ` -${x.a}${x.error ? "(err)" : ""}`).join("")} | rejects ${neg.length - negBad}/${neg.length} wrong${neg.filter((x) => x.found).map((x) => ` +${x.a}→${x.label}`).join("")} | median ${medianMs} ms`);
    }
  }));
  if (arg("--json")) fs.writeFileSync(arg("--json"), JSON.stringify(results, null, 1));
  console.log(`\n${cases.length - bad}/${cases.length} rules pass (at least 5 right answers accepted, every wrong one rejected)`);
  process.exitCode = bad ? 1 : 0;
}
if (import.meta.url === "file://" + process.argv[1]) await main();
