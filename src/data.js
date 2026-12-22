// Small Town: the word lists the town is built from (names, jobs, shops, rival schools).
(function (ST) {
  'use strict';
  const D = ST.D = {};
  // First names by the era a person was born in: before 1945, 1945 to 1964, 1965 to 1984, 1985 to 2004, 2005 on.
  // Old names come back: a few of the grandparents' names turn up again among the youngest.
  D.M = [
    ['Earl', 'Hank', 'Walter', 'Roy', 'Harold', 'Floyd', 'Lloyd', 'Lester', 'Ralph', 'Arthur', 'Clyde', 'Howard', 'Chester', 'Virgil', 'Homer', 'Orville', 'Elmer', 'Herbert', 'Wilbur', 'Cecil', 'Otto', 'Leroy', 'Melvin', 'Clarence', 'Raymond', 'Albert', 'Ernest', 'Willard', 'Merle', 'Russell', 'Jim', 'Bill', 'Frank', 'Carl'],
    ['Dale', 'Gene', 'Vernon', 'Wayne', 'Don', 'Glenn', 'Stan', 'Marvin', 'Leon', 'Eddie', 'Tom', 'Jack', 'Larry', 'Gary', 'Dennis', 'Ronnie', 'Jerry', 'Terry', 'Roger', 'Dwight', 'Duane', 'Rodney', 'Bobby', 'Danny', 'Ray', 'Mike', 'Steve', 'Rick', 'Doug', 'Randy', 'Phil', 'Ken', 'Allen', 'Ron'],
    ['Mark', 'Scott', 'Kevin', 'Brian', 'Todd', 'Greg', 'Jeff', 'Tim', 'Keith', 'Craig', 'Dean', 'Troy', 'Brad', 'Chad', 'Shane', 'Darren', 'Neil', 'Joel', 'Curt', 'Russ', 'Wade', 'Kurt', 'Travis', 'Jason', 'Eric', 'Chris', 'Matt', 'Jeremy', 'Josh', 'Derek', 'Corey', 'Jamie', 'Nate', 'Owen'],
    ['Cody', 'Tyler', 'Austin', 'Logan', 'Dylan', 'Hunter', 'Caleb', 'Ethan', 'Kyle', 'Zach', 'Brandon', 'Justin', 'Dustin', 'Colton', 'Garrett', 'Trevor', 'Jacob', 'Tanner', 'Blake', 'Kaden', 'Seth', 'Brett', 'Clint', 'Jesse', 'Jordan', 'Cameron', 'Devin', 'Spencer', 'Mason', 'Gavin'],
    ['Noah', 'Wyatt', 'Levi', 'Eli', 'Luke', 'Owen', 'Jace', 'Carter', 'Brody', 'Landon', 'Cole', 'Beau', 'Isaac', 'Wes', 'Miles', 'Jonah', 'Reid', 'Grant', 'Theo', 'Silas', 'Easton', 'Bennett', 'Rhett', 'Hudson', 'Brooks', 'Jasper', 'Ezra', 'Asher', 'Walker', 'Arlo', 'Hank', 'Gus', 'Walter']
  ];
  D.F = [
    ['Marge', 'Ruth', 'Betty', 'Doris', 'Edna', 'Lois', 'Norma', 'Helen', 'Gladys', 'Irene', 'Opal', 'Mae', 'Alma', 'Vera', 'Fern', 'Hazel', 'Eunice', 'Ada', 'Pearl', 'Mildred', 'Thelma', 'Bernice', 'Agnes', 'Viola', 'Lucille', 'Esther', 'Myrtle', 'Inez', 'Velma', 'Ethel', 'Rose', 'June', 'Dot'],
    ['Joyce', 'Shirley', 'Wanda', 'Peggy', 'Arlene', 'Bev', 'Faye', 'Jean', 'Judy', 'Carol', 'Barbara', 'Connie', 'Sharon', 'Donna', 'Patsy', 'Brenda', 'Linda', 'Darlene', 'Glenda', 'Bonnie', 'Kathy', 'Sue', 'Rita', 'Diane', 'Vicki', 'Jan', 'Marcia', 'Pam', 'Debbie', 'Karen', 'Gail'],
    ['Tessa', 'Cindy', 'Tammy', 'Lori', 'Sherry', 'Dawn', 'Kim', 'Tina', 'Becky', 'Carla', 'Renee', 'Jill', 'Wendy', 'Stacy', 'Angie', 'Heidi', 'Robin', 'Marcy', 'Jodi', 'Lisa', 'Sandy', 'Trish', 'Missy', 'Paula', 'Amy', 'Melissa', 'Jenny', 'Shelly', 'Kristy', 'Tracy', 'Michelle', 'Heather', 'April'],
    ['Kayla', 'Hailey', 'Brooke', 'Kenzie', 'Abby', 'Lexi', 'Shelby', 'Jenna', 'Callie', 'Tori', 'Macy', 'Ashley', 'Brittany', 'Courtney', 'Amber', 'Chelsea', 'Whitney', 'Megan', 'Kelsey', 'Lindsey', 'Taylor', 'Morgan', 'Kaitlyn', 'Alyssa', 'Brianna', 'Paige', 'Emma', 'Maddie', 'Sierra', 'Jessica'],
    ['Harper', 'Riley', 'Josie', 'Ellie', 'Piper', 'Nora', 'Lila', 'Quinn', 'Ivy', 'Cora', 'Willa', 'Hope', 'Faith', 'Daisy', 'Sadie', 'Ruby', 'Stella', 'Violet', 'Evelyn', 'Clara', 'Lucy', 'Avery', 'Addison', 'Kinsley', 'Paisley', 'Wren', 'Hazel', 'June', 'Pearl', 'Opal']
  ];
  // Surnames. Families who arrive later take one nobody in town has; there are enough for a long game.
  D.L = ['Dunn', 'Keller', 'Mercer', 'Pike', 'Lane', 'Roth', 'Novak', 'Hollis', 'Tate', 'Voss', 'Brandt', 'Yoder', 'Maddox', 'Crane', 'Fisk', 'Garvey', 'Stroud', 'Odell', 'Whitlow', 'Pruitt', 'Rennick', 'Sayer', 'Tibbs', 'Underhill', 'Varga', 'Wilkes', 'Amsel', 'Boggs', 'Cobb', 'Dreyer', 'Eads', 'Farrow', 'Goss', 'Hatch', 'Ingram', 'Jessup', 'Kemp', 'Lowry', 'Mott', 'Nance', 'Orr', 'Pelt', 'Quick', 'Rudd', 'Shrum', 'Toole', 'Upton', 'Vance', 'Weems', 'Yost', 'Zeller', 'Arden', 'Bly', 'Coy', 'Dorn', 'Eck', 'Frye', 'Gant', 'Huff', 'Ivers', 'Judd', 'Kline', 'Lund', 'Meeks', 'Nye', 'Oakes', 'Posey', 'Raines', 'Sipes', 'Thrush', 'Ulrich', 'Voorhees', 'Wirth', 'Abel', 'Beck', 'Culp', 'Dyer', 'Estes', 'Fenn', 'Gough',
    'Albright', 'Barlow', 'Bauer', 'Bixby', 'Brenner', 'Burkhart', 'Cagle', 'Carver', 'Chaney', 'Coble', 'Conley', 'Cotter', 'Dahl', 'Decker', 'Dillard', 'Doyle', 'Eberly', 'Embry', 'Fairchild', 'Faust', 'Fogle', 'Frazier', 'Gaines', 'Gentry', 'Grady', 'Greer', 'Hagen', 'Harlan', 'Hawley', 'Hester', 'Hinkle', 'Holt', 'Hostetler', 'Jansen', 'Jarvis', 'Kessler', 'Kimball', 'Koch', 'Lacey', 'Lamb', 'Landis', 'Larkin', 'Linder', 'Mabry', 'Marsh', 'McCall', 'McCoy', 'Metz', 'Mills', 'Monroe', 'Moser', 'Neff', 'Noble', 'Nolan', 'Ogle', 'Olsen', 'Osborn', 'Pace', 'Parrish', 'Pettit', 'Pope', 'Prater', 'Purdy', 'Ragan', 'Reese', 'Riggs', 'Rowe', 'Sauer', 'Schott', 'Shank', 'Shelton', 'Sims', 'Slater', 'Sorensen', 'Spangler', 'Stahl', 'Stover', 'Swain', 'Talbot', 'Teague', 'Thayer', 'Tolliver', 'Trask', 'Tull', 'Vogel', 'Walsh', 'Ward', 'Webb', 'Wendt', 'Whitt', 'Wolfe', 'Yates', 'Yeager', 'Zook', 'Ackley', 'Bales', 'Benner', 'Bowen', 'Cline', 'Crum', 'Darby', 'Ewing', 'Fultz', 'Gibbs', 'Haney', 'Hurst', 'Isom', 'Jett', 'Keck', 'Lantz', 'Lusk', 'Mauk', 'Nickel', 'Ott', 'Poe', 'Rader', 'Sears', 'Bartel', 'Boone', 'Bricker', 'Calhoun', 'Click', 'Dabney', 'Darnell', 'Duvall', 'Eckert', 'Ennis', 'Fenner', 'Flick', 'Gable', 'Gilley', 'Haskins', 'Hurd', 'Ingle', 'Kirby', 'Lattimore', 'Ledford', 'Mapes', 'Mayhew', 'Mundy', 'Nash', 'Overby', 'Peck', 'Petree', 'Quarles', 'Ritter', 'Sizemore', 'Spurlock', 'Stamper', 'Swank', 'Truitt', 'Vickers', 'Wagner', 'Wampler', 'Whitaker', 'Wiles', 'Yancey', 'Akers', 'Burris', 'Cupp', 'Dowd', 'Falk', 'Hensley', 'Kidd', 'Lyle', 'Marlow', 'Pruett', 'Rigsby', 'Sowers', 'Tharp', 'Utz'];
  D.PETS = ['Biscuit', 'Duke', 'Sadie', 'Rusty', 'Daisy', 'Bear', 'Lady', 'Buck', 'Moose', 'Ginger', 'Smokey', 'Peaches', 'Tank', 'Boots', 'Scout', 'Pepper', 'Hank', 'Mabel', 'Otis', 'Tucker'];
  D.RIVALS = ['Milford', 'Cedar Ridge', 'Paxton', 'Dunmore', 'Ashby', 'Lowell', 'Griggs', 'Fairmount', 'Calloway'];
  D.STREETS = { h: [[150, 'Maple St'], [400, 'Main St'], [650, 'Creek Rd']], v: [[140, 'Mill Rd'], [380, 'Church St'], [620, 'Elm St']] };

  // Traits, in the order they are stored on a person (0 to 100).
  D.TR = { kind: 0, soc: 1, temper: 2, amb: 3, honest: 4, nosy: 5, nerve: 6, faith: 7, trad: 8, wit: 9 };
  D.TRAITWORDS = [['Cold', 'Generous'], ['Keeps to themself', 'Outgoing'], ['Even-tempered', 'Hot-headed'], ['Content', 'Ambitious'], ['Slippery', 'Honest'], ['Minds own business', 'Nosy'], ['Steady', 'Anxious'], ['Not religious', 'Devout'], ['Wants change', 'Traditional'], ['Plain-thinking', 'Sharp']];
  D.VOICES = ['plain', 'folksy', 'blunt', 'wordy', 'dry', 'cheerful', 'fretful', 'gruff'];
  D.VOICEWORDS = ['Plain-spoken', 'Folksy', 'Blunt', 'Long-winded', 'Dry sense of humor', 'Cheerful', 'A worrier', 'Gruff'];

  // Businesses: name maker, staff wanted, monthly upkeep, roles. base revenue is worked out from these.
  D.BIZ = {
    mill: { label: 'mill', cap: 26, up: 9000, roles: ['line worker', 'line worker', 'line worker', 'machinist', 'line worker', 'foreman', 'office clerk', 'line worker'] },
    diner: { label: 'diner', cap: 3, up: 900, roles: ['cook', 'server', 'server'], own: (n) => n + '’s Diner' },
    bar: { label: 'bar', cap: 2, up: 700, roles: ['bartender', 'bartender'], fixed: ['The Rusty Nail', 'The Tap Room', 'Lucky’s'] },
    grocery: { label: 'grocery', cap: 4, up: 1500, roles: ['cashier', 'stocker', 'butcher', 'cashier'], own: (n) => n + ' Grocery' },
    hardware: { label: 'hardware store', cap: 2, up: 900, roles: ['clerk', 'clerk'], own: (n) => n + ' Hardware' },
    garage: { label: 'garage', cap: 2, up: 800, roles: ['mechanic', 'mechanic'], own: (n) => n + '’s Garage' },
    farm: { label: 'farm', cap: 2, up: 1200, roles: ['farmhand', 'farmhand'], own: (n) => n + ' farm' },
    bakery: { label: 'bakery', cap: 2, up: 600, roles: ['baker', 'counter help'], own: (n) => n + '’s Bakery' },
    salon: { label: 'salon', cap: 2, up: 500, roles: ['stylist', 'stylist'], fixed: ['Shear Delight', 'The Cut Above', 'Main Street Hair'] },
    alley: { label: 'bowling alley', cap: 2, up: 900, roles: ['counter help', 'mechanic'], fixed: ['Starlite Lanes', 'Creekside Lanes'] },
    pizza: { label: 'pizza place', cap: 3, up: 700, roles: ['cook', 'driver', 'counter help'], own: (n) => n + '’s Pizza' },
    florist: { label: 'flower shop', cap: 1, up: 400, roles: ['clerk'], fixed: ['Petal Pushers', 'The Flower Box'] },
    thrift: { label: 'thrift store', cap: 1, up: 300, roles: ['clerk'], fixed: ['Second Chances', 'The Attic'] },
    cafe: { label: 'coffee shop', cap: 2, up: 500, roles: ['barista', 'barista'], fixed: ['The Daily Grind', 'Creek Coffee'] },
    feed: { label: 'feed store', cap: 2, up: 700, roles: ['clerk', 'loader'], own: (n) => n + ' Feed & Seed' },
    pharmacy: { label: 'pharmacy', cap: 2, up: 900, roles: ['pharmacy tech', 'clerk'], own: (n) => n + ' Drug' },
    motel: { label: 'motel', cap: 2, up: 800, roles: ['desk clerk', 'housekeeper'], fixed: ['The Creekside Inn', 'Starlite Motel'] },
    dollar: { label: 'dollar store', cap: 3, up: 1200, roles: ['cashier', 'stocker', 'cashier'], fixed: ['Dollar Barn'] }
  };
  D.NEWBIZ = ['bakery', 'salon', 'alley', 'pizza', 'florist', 'thrift', 'cafe', 'feed', 'pharmacy', 'motel', 'diner', 'bar', 'grocery', 'hardware', 'garage'];
  // Daybooks (PLAN-REAL S1.5-B, D111): the columns a place keeps in its books, by place kind; every kind has the base
  // columns (regular visits from the slot index, staff on, money in, money out, whole sim dollars). Later stages add
  // columns at the end, never remove one, and an old line reads a missing column as 0. MAX: columns that fold by their
  // largest value (staff on), the rest by their sum.
  D.DB = { base: ['v', 's', 'i', 'o'] };
  D.DBMAX = { s: 1 };
  // Public employers: roles and how many of each.
  D.PUB = {
    school: { roles: ['principal', 'teacher', 'teacher', 'teacher', 'coach', 'janitor', 'teacher', 'teacher', 'cook'] },
    clinic: { roles: ['doctor', 'nurse', 'receptionist'] },
    police: { roles: ['police chief', 'deputy'] },
    church: { roles: ['pastor', 'secretary'] },
    hall: { roles: ['town clerk', 'road crew', 'road crew'] },
    library: { roles: ['librarian'] },
    bank: { roles: ['bank manager', 'teller', 'teller'] }
  };
  D.WAGE = { owner: 2000, 'line worker': 2600, machinist: 3100, foreman: 3700, 'office clerk': 2400, cook: 2000, server: 1700, bartender: 1900, cashier: 1700, stocker: 1700, butcher: 2400, clerk: 1800, mechanic: 2600, farmhand: 1900, baker: 1900, 'counter help': 1600, stylist: 1900, driver: 1600, barista: 1600, loader: 1800, 'pharmacy tech': 2500, 'desk clerk': 1700, housekeeper: 1600, principal: 4200, teacher: 3200, coach: 3300, janitor: 2100, doctor: 7000, nurse: 3400, receptionist: 2000, 'police chief': 4000, deputy: 3000, pastor: 2500, secretary: 1900, 'town clerk': 2600, 'road crew': 2500, librarian: 2300, 'bank manager': 4500, teller: 2200 };
  D.COLLEGE = { doctor: 1, teacher: 1, principal: 1, pastor: 1, nurse: 1, 'bank manager': 1, coach: 1, librarian: 1 };

  D.DEATHS_OLD = ['a heart attack', 'cancer', 'a stroke', 'pneumonia', 'heart failure', 'in their sleep'];
  D.DEATHS_YOUNG = ['a car wreck on Route 9', 'a fall', 'a sudden illness', 'a farm accident', 'a wreck on the county road'];
  D.ILLS = ['cancer', 'a bad heart', 'lung trouble', 'kidney failure'];
  // Where wrecks happen (I3): [name, key, how much more likely when drunk / at night (9 pm to 5 am) / on ice (Dec to Feb)
  // / with a teenager driving]. The light at Main and Church, once it is up, makes that corner a third as likely.
  D.SPOTS = [['the bend on the county road', 'county', { ice: 1.5, night: 1.3 }], ['the creek bridge', 'creek', { ice: 2 }], ['Route 9 by the feed store', 'route9', { drunk: 1.4 }],
    ['Main and Church', 'main', {}], ['the gravel pit road', 'pit', { night: 1.5, teen: 2 }], ['Mill Rd by the mill gate', 'mill', { shift: 3 }]];
  // Things that only exist from a certain year (I36): job titles [from, the word before], places people commute to.
  D.ROLEFROM = { barista: [1995, 'counter help'] };
  // Little things (S1.5-D, D12): the lists ST.lt (sim13.js) picks from, each by a hash of the town's seed, the person and
  // the day of the last reason for that fact (a heart condition turns the coffee to decaf and the eggs to egg whites;
  // arthritis or a hurt hand makes the handwriting shaky). Words as the screens show them.
  D.LT = {
    coffee: ['black', 'black, no sugar', 'with cream', 'cream and two sugars', 'with milk', 'with a little sugar', 'black, and strong', 'with plenty of cream', 'weak, with milk', 'iced, even in winter'],
    decaf: ['decaf now, black', 'decaf now, with cream', 'decaf now, with milk'],
    young: ['hot chocolate', 'chocolate milk', 'root beer', 'orange soda', 'lemonade', 'milk'],
    eggs: ['scrambled', 'over easy', 'sunny side up', 'hard-boiled', 'poached', 'fried hard', 'over medium', 'does not eat eggs'],
    hand: ['neat as a pin', 'a scrawl nobody else can read', 'big and loopy', 'small and careful', 'all capitals', 'slanted hard to the right', 'round and tidy', 'quick and joined up'],
    shaky: ['shaky now', 'shaky now, but still neat', 'harder to read than it used to be'],
    pet: ['dog', 'dog', 'cat', 'cat', 'both', 'neither'],
    color: ['red', 'blue', 'green', 'yellow', 'purple', 'orange', 'pink', 'black'],
    cereal: ['corn flakes', 'oatmeal', 'puffed rice', 'the sugary kind', 'whatever has a prize in the box', 'toast instead'],
    dream: ['a firefighter', 'a teacher', 'a doctor', 'a vet', 'a cowboy', 'an astronaut', 'a nurse', 'a baseball player', 'a truck driver', 'the mayor', 'a farmer', 'a singer', 'a police officer', 'a pilot'],
    toy: ['a stuffed rabbit', 'the bath', 'being carried', 'a wooden spoon', 'the dog', 'a blanket that goes everywhere']
  };
  // Songs by the year they were on the radio, for the song from the year someone turned 16 (ST.lt 'song'). After the last
  // year there is no song for them (nothing is made up for years still to come).
  D.SONGS = [[1902, 'Bill Bailey'], [1903, 'In the Good Old Summertime'], [1908, 'Take Me Out to the Ball Game'], [1908, 'Shine On, Harvest Moon'], [1909, 'By the Light of the Silvery Moon'],
    [1910, 'Let Me Call You Sweetheart'], [1910, 'Down by the Old Mill Stream'], [1911, 'Alexander’s Ragtime Band'], [1914, 'It’s a Long Way to Tipperary'], [1915, 'Pack Up Your Troubles'],
    [1917, 'Over There'], [1918, 'Till We Meet Again'], [1919, 'Swanee'], [1921, 'Ain’t We Got Fun'], [1921, 'April Showers'], [1922, 'Toot, Toot, Tootsie'],
    [1923, 'Yes! We Have No Bananas'], [1926, 'Bye Bye Blackbird'], [1927, 'Ain’t She Sweet'], [1927, 'Ol’ Man River'], [1928, 'Makin’ Whoopee'], [1929, 'Singin’ in the Rain'],
    [1930, 'Georgia on My Mind'], [1931, 'Minnie the Moocher'], [1932, 'Brother, Can You Spare a Dime?'], [1933, 'Stormy Weather'], [1935, 'Cheek to Cheek'], [1936, 'Pennies from Heaven'],
    [1937, 'Sing, Sing, Sing'], [1939, 'In the Mood'], [1939, 'Over the Rainbow'], [1941, 'Chattanooga Choo Choo'], [1941, 'Boogie Woogie Bugle Boy'], [1942, 'White Christmas'],
    [1942, 'Don’t Sit Under the Apple Tree'], [1944, 'Swinging on a Star'], [1945, 'Sentimental Journey'], [1945, 'Let It Snow'], [1948, 'Buttons and Bows'], [1949, 'Rudolph the Red-Nosed Reindeer'],
    [1950, 'Goodnight, Irene'], [1950, 'Tennessee Waltz'], [1952, 'Jambalaya'], [1953, 'Your Cheatin’ Heart'], [1954, 'Rock Around the Clock'], [1956, 'Heartbreak Hotel'],
    [1956, 'Blue Suede Shoes'], [1957, 'Peggy Sue'], [1957, 'Great Balls of Fire'], [1958, 'Johnny B. Goode'], [1959, 'Mack the Knife'], [1960, 'The Twist'], [1961, 'Stand by Me'],
    [1962, 'Crazy'], [1963, 'Be My Baby'], [1964, 'I Want to Hold Your Hand'], [1965, 'My Girl'], [1965, 'Satisfaction'], [1966, 'Good Vibrations'], [1967, 'Respect'], [1968, 'Hey Jude'],
    [1969, 'Proud Mary'], [1970, 'Bridge over Troubled Water'], [1971, 'American Pie'], [1971, 'Take Me Home, Country Roads'], [1972, 'Superstition'], [1973, 'Piano Man'],
    [1974, 'Jolene'], [1975, 'Born to Run'], [1975, 'Bohemian Rhapsody'], [1977, 'Hotel California'], [1977, 'Stayin’ Alive'], [1978, 'Dreams'], [1979, 'Sweet Home Alabama'],
    [1980, 'Another One Bites the Dust'], [1980, '9 to 5'], [1981, 'Jessie’s Girl'], [1981, 'Don’t Stop Believin’'], [1983, 'Billie Jean'], [1984, 'Jump'], [1985, 'Take On Me'],
    [1986, 'Livin’ on a Prayer'], [1987, 'With or Without You'], [1988, 'Sweet Child o’ Mine'], [1989, 'Like a Prayer'], [1990, 'Friends in Low Places'], [1991, 'Smells Like Teen Spirit'],
    [1992, 'Achy Breaky Heart'], [1992, 'I Will Always Love You'], [1994, 'I Swear'], [1995, 'Wonderwall'], [1996, 'Macarena'], [1997, 'My Heart Will Go On'], [1998, 'Baby One More Time'],
    [1999, 'Smooth'], [2000, 'Breathe'], [2001, 'Hanging by a Moment'], [2002, 'Complicated'], [2003, 'Hey Ya!'], [2003, 'Crazy in Love'], [2004, 'Mr. Brightside'], [2005, 'Before He Cheats'],
    [2006, 'Hips Don’t Lie'], [2007, 'Umbrella'], [2008, 'Viva la Vida'], [2009, 'I Gotta Feeling'], [2010, 'Rolling in the Deep'], [2012, 'Call Me Maybe'], [2013, 'Wagon Wheel'],
    [2013, 'Happy'], [2014, 'Uptown Funk'], [2015, 'Hello'], [2017, 'Shape of You'], [2017, 'Despacito'], [2018, 'Shallow'], [2019, 'Old Town Road'], [2020, 'Blinding Lights'],
    [2021, 'drivers license'], [2022, 'As It Was'], [2022, 'Anti-Hero'], [2023, 'Flowers'], [2023, 'Last Night'], [2023, 'Vampire'], [2024, 'Espresso'],
    [2024, 'A Bar Song (Tipsy)'], [2024, 'Too Sweet'], [2024, 'Birds of a Feather'], [2024, 'Lose Control'], [2025, 'Die with a Smile'], [2025, 'Ordinary'], [2025, 'Luther']];
  D.COMMUTE = [['the warehouse', 0], ['the plant', 0], ['the hospital', 0], ['the distribution center', 1995], ['a call center', 1990], ['the county garage', 0], ['the feed mill', 0], ['a body shop', 0]];
  D.ISSUES = {
    stoplight: 'a stoplight at Main and Church', levy: 'the school levy', taxbreak: 'a tax break for the mill', curfew: 'a curfew for teenagers', levee: 'a levee along the creek',
    dollar: 'a permit for a dollar store', park: 'new playground equipment for the park', deputy: 'hiring a second deputy', pool: 'a town swimming pool', sundays: 'Sunday liquor sales',
    bypass: 'a resolution against the highway bypass', sidewalks: 'new sidewalks on Maple St', siren: 'a tornado siren', merge: 'fighting the school merger',
    fireworks: 'paying for the Fourth of July fireworks', leash: 'a leash law', trucks: 'banning mill trucks from Main St', chickens: 'allowing backyard chickens', tower: 'a cell tower by the school', noise: 'a noise rule after 10 pm', taxup: 'raising property taxes', taxdown: 'cutting property taxes',
    eyesore: 'making owners fix up run-down houses', cleanup: 'making the mill clean up the creek'
  };
  D.GOALS = { home: 'Own a home', biz: 'Open a business of their own', promo: 'Make foreman', leave: 'Get out of this town', marry: 'Get married', sober: 'Stay sober', office: 'Win a seat on the council', peace: 'Make peace', debt: 'Get out of debt', kids: 'Give the kids more than they had', work: 'Find steady work', retire: 'Retire in peace', fair: 'Win at the county fair', stay: 'Keep the family together', grad: 'Graduate', team: 'Make the team proud' };
  D.FEARS = { job: 'Losing the job', alone: 'Dying alone', creek: 'The creek rising again', found: 'Being found out', parent: 'Turning into their father', kids: 'The kids moving away', money: 'Not making rent', change: 'The town changing', mill: 'The mill closing', talk: 'What people say', health: 'Getting sick', none: 'Not much' };

  // The real years outside town (R67): prices, petrol, hard times, the draft, wives at work, medicine, technology,
  // shops, shame and more, as anchor rows [year, { column: value }]. A column need not be in every row: ST.WY (sim5.js)
  // draws a straight line between the rows that have it, takes the first value before its first row and holds the last
  // after its last (prices keep rising 2.5% a year after 2026). Rows for a single year beside each other (1969 0, 1970 -1,
  // 1971 0) make a step. No dice: the same for every town. px is the price level, with sim dollars = 1990 dollars.
  D.ERA = (() => {
    const C = {
      px: [[1940, .107], [1950, .184], [1960, .227], [1965, .241], [1970, .297], [1975, .412], [1980, .629], [1985, .823], [1990, 1], [1995, 1.163], [2000, 1.316], [2005, 1.497], [2010, 1.67], [2015, 1.817], [2020, 1.976], [2022, 2.237], [2024, 2.39], [2026, 2.49]],
      gas: [[1966, .8], [1972, .8], [1974, 1.3], [1979, 1.5], [1981, 1.7], [1986, .8], [2003, .8], [2005, 1.2], [2008, 1.7], [2011, 1.5], [2014, 1.5], [2016, 1], [2020, 1], [2022, 1.6], [2024, 1.2]],
      econ: [[1969, 0], [1970, -1], [1971, 0], [1973, 0], [1974, -1], [1975, -1], [1976, 0], [1979, 0], [1980, -1], [1982, -1], [1983, .5], [1989, .5], [1990, -1], [1991, -1], [1992, 0], [1994, 0], [1995, .5], [2000, .5],
        [2001, -1], [2002, 0], [2007, 0], [2008, -1], [2009, -1], [2010, 0], [2013, 0], [2014, .5], [2019, .5], [2020, -1], [2021, 0]],
      draft: [[1965, 0], [1966, 1], [1972, 1], [1973, 0]],
      lot: [[1968, 0], [1969, 1], [1972, 1], [1973, 0]],
      war: [[1965, 0], [1966, 2], [1973, 2], [1974, 0], [1990, 0], [1991, 1], [1992, 0], [2000, 0], [2001, 1], [2011, 1], [2012, 0]],
      women: [[1966, .35], [1980, .5], [1990, .58], [2000, .62], [2026, .65]],
      name: [[1966, .98], [1985, .92], [2000, .85], [2026, .78]],
      med: [[1966, .74], [1980, .88], [1995, .98], [2010, 1.12], [2026, 1.2]],
      tv: [[1966, .1], [1980, .9]], cable: [[1980, 0], [1995, .7]], pc: [[1985, 0], [2005, .8]], net: [[1995, 0], [2010, .9]], cell: [[1998, 0], [2012, .95]], smart: [[2008, 0], [2018, .9]], party: [[1966, .5], [1980, 0]],
      bigbox: [[1988, 0], [1996, 1]], chain: [[1995, 0], [2010, 1]], online: [[2005, 0], [2022, 1]],
      lottery: [[1984, 0], [1985, 1]], pills: [[1995, 0], [2000, 1], [2020, .6]], meth: [[1996, 0], [1997, 1], [2015, 1], [2016, 0]],
      consol: [[1980, 0], [2010, 1]], hosp: [[1960, 0], [1975, 1]], amb: [[1966, .6], [1975, .8], [1990, 1], [2010, 1.2]], road: [[1966, 1]],
      land: [[1966, 1], [1973, 1.3], [1981, 2.3], [1987, 1.1], [1995, 1.3], [2005, 1.8], [2013, 2.8], [2020, 2.6], [2026, 2.7]],
      // Year curves for the tuning desk (S1.2-C, ST.TUNE in sim1.js): multipliers on a chance, so the town's divorces rise
      // from the 1960s to the 1980s and fall after, weddings and births fall, and families move less as the years go by.
      // Set by tests/tune.js against the real numbers in src/yard.js (tests/life.js); 1 is the chance as written.
      divx: [[1966, .05], [1970, .1], [1975, .2], [1980, 1.4], [1985, 4.5], [1995, 4.5], [2005, 3], [2015, 1.2], [2025, .35]],
      wedx: [[1966, 3.5], [1972, 2.4], [1980, 1.6], [1990, 1.2], [2000, .9], [2010, .5], [2020, .22], [2026, .18], [2035, .15]],
      // The age from which marrying is usual (S1.2-C): younger pairs get engaged far less often (ST.TUNE.wedyoung).
      wedage: [[1966, 20], [1975, 21], [1985, 23.5], [1995, 25], [2005, 26], [2015, 27.5], [2025, 28.5]],
      birthx: [[1966, .55], [1972, .7], [1980, 1.05], [1990, .9], [2000, .88], [2010, .95], [2020, .85]],
      leavex: [[1966, 1.6], [1980, 1.5], [2000, 1.25], [2020, 1.15]],
      'shame.divorce': [[1966, 2], [2020, .6]], 'shame.pregnant': [[1966, 2.5], [2020, .5]], 'shame.gay': [[1966, 3], [2015, .6]], 'shame.drink': [[1966, 1]], 'shame.jail': [[1966, 1]]
    };
    const rows = {};
    Object.keys(C).forEach((k) => C[k].forEach(([y, v]) => { (rows[y] = rows[y] || {})[k] = v; }));
    rows[2020].plague = { from: [2020, 2, 13], to: [2021, 4, 31] }; // months 0-11, like ST.dnum: 13 March 2020 to 31 May 2021
    const out = Object.keys(rows).map(Number).sort((a, b) => a - b).map((y) => [y, rows[y]]);
    // What each column does after its last row (S0.6-B, the 200-year run checks every year table says): 'hold' keeps the
    // last value, 'trend' carries on the way it was going (prices: 2.5% a year), 'cycle' repeats. Written to match what
    // ST.WY already does; nothing in the town reads it (tests/long.js and tests/real.js do). plague is a one-off dated row.
    out.after = {};
    Object.keys(C).concat(['plague']).forEach((k) => { out.after[k] = k === 'px' ? 'trend' : 'hold'; });
    return out;
  })();
  // Kinds of event that may name someone after their death (the law t-after-death, laws.js): what is done for the dead
  // and what they leave behind. 1: any such event; a word: only when the event's words have it. Written in S0.6 from the
  // kinds that do so in today's towns (40 towns, history and two years of play). Read by the laws only, never the sim.
  // Grown-up content (S1-A, the owner's wishes 5 and 7). With Settings, Grown-up content off, words.js (W.adult) swaps each
  // strong word for the mild one (longest first), and the kinds in D.SOFT use their soft line (ST.TXTSOFT, view.js).
  // Display only: the simulation never reads either.
  D.STRONG = [['goddamn', 'gosh-darn'], ['damned', 'darned'], ['damn', 'darn'], ['hell', 'heck'], ['bastard', 'so-and-so']];
  D.SOFT = { affair: 1, confront: 1, hardhouse: 1, assault: 1, overdose: 1, cook: 1 };
  // With it off, an affair is a romance everywhere else too (a chip, a tie, a secret's name): W.adult swaps these after
  // the strong words.
  D.SOFTWORDS = [['an affair', 'a romance'], ['affairs', 'romances'], ['affair', 'romance'], ['an overdose', 'the pills'], ['overdoses', 'deaths from pills'], ['overdose', 'pills'], ['meth', 'drugs']];
  D.AFTERDEATH = {
    funeral: 1, // the burial, a few days after
    will: 1, inherit: 1, heirloom: 1, homeplace: 1, // what they leave behind
    brokeword: 1, // a promise made to them, broken after they are gone
    birth: 1, // a father who died before his baby was born
    confess: 1, // the true culprit clears a wrongly convicted man who has since died
    moment: 'grave', // an hour at their grave
    anniv: 1 // up to their grave on the day they died, a year or more later (S2-B)
  };
  // Days the whole country stopped: [year, month (0-11), day, hour, key].
  D.WORLDDAYS = [[1969, 6, 20, 21, 'moon'], [1974, 7, 8, 21, 'nixon'], [1986, 0, 28, 11, 'shuttle'], [2001, 8, 11, 8, 'towers'], [2020, 2, 13, 18, 'lockdown']];
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
