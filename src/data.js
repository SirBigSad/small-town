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
  D.ISSUES = {
    stoplight: 'a stoplight at Main and Church', levy: 'the school levy', taxbreak: 'a tax break for the mill', curfew: 'a curfew for teenagers', levee: 'a levee along the creek',
    dollar: 'a permit for a dollar store', park: 'new playground equipment for the park', deputy: 'hiring a second deputy', pool: 'a town swimming pool', sundays: 'Sunday liquor sales',
    bypass: 'a resolution against the highway bypass', sidewalks: 'new sidewalks on Maple St', siren: 'a tornado siren', merge: 'fighting the school merger',
    fireworks: 'paying for the Fourth of July fireworks', leash: 'a leash law', trucks: 'banning mill trucks from Main St', chickens: 'allowing backyard chickens', tower: 'a cell tower by the school', noise: 'a noise rule after 10 pm', taxup: 'raising property taxes', taxdown: 'cutting property taxes'
  };
  D.GOALS = { home: 'Own a home', biz: 'Open a business of their own', promo: 'Make foreman', leave: 'Get out of this town', marry: 'Get married', sober: 'Stay sober', office: 'Win a seat on the council', peace: 'Make peace', debt: 'Get out of debt', kids: 'Give the kids more than they had', work: 'Find steady work', retire: 'Retire in peace', fair: 'Win at the county fair', stay: 'Keep the family together', grad: 'Graduate', team: 'Make the team proud' };
  D.FEARS = { job: 'Losing the job', alone: 'Dying alone', creek: 'The creek rising again', found: 'Being found out', parent: 'Turning into their father', kids: 'The kids moving away', money: 'Not making rent', change: 'The town changing', mill: 'The mill closing', talk: 'What people say', health: 'Getting sick', none: 'Not much' };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
