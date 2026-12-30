// Small Town: the word lists the town is built from (names, jobs, shops, rival schools).
(function (ST) {
  'use strict';
  const D = ST.D = {};
  // First names by the decade a person was born in, the 1890s to the 2020s (S3-D, Y8): D.MN for boys, D.FN for girls,
  // one string a decade, "Name weight Name weight ...", the weight being the name's share of that decade's babies per
  // 1,000 of their sex in the Social Security baby-name lists ("Top names over the last 100 years" and "Popular names by
  // birth year", ssa.gov/oact/babynames, the decade tables; names only, never a person). Written from memory, like the
  // yardstick (src/yard.js): ssa.gov could not be reached from the build computer, so every weight is unchecked until
  // someone compares it there. A few names a country town would not use much are left out, and so are those that would
  // read as a word in a sentence (August) or as a place (Paxton, a rival school).
  // Old names come back: Hazel, June, Gus and Hank turn up again among the youngest, in the data itself.
  // D.FYM / D.FYF: the first decade a name was given at all (Jayden, Kayden, Brayden: the 1990s). A name is never given
  // to a baby born before its first decade; ST.firstName (sim1.js) leaves it out of the "just catching on" roll.
  // At load the strings become D.M[decade] and D.F[decade] (the names) and D.MW / D.FW (their weights). A list names
  // only the commonest hundred or so; the rest of a decade's babies had rarer names, so the weights past the tenth name
  // are raised toward the tenth (never past it) to stand for them, which keeps the top ten's share near the real one.
  D.MN = [
    'John 52 William 43 James 33 George 25 Charles 23 Joseph 17 Frank 16 Robert 14 Edward 13 Henry 13 Harry 12 Thomas 12 Walter 11 Arthur 9 Fred 9 Albert 8 Clarence 7 Willie 7 Roy 6 Louis 6 Earl 5 Paul 5 Carl 5 Ernest 5 Richard 5 Herbert 4.5 Raymond 4.5 Joe 4.4 David 4.3 Harold 4.2 Samuel 4 Frederick 3.6 Howard 3.5 Elmer 3.4 Ralph 3.4 Benjamin 3.2 Lawrence 3.1 Leo 3 Francis 3 Alfred 3 Oscar 2.9 Herman 2.8 Jesse 2.7 Daniel 2.7 Lee 2.6 Michael 2.5 Peter 2.4 Andrew 2.4 Eugene 2.3 Chester 2.2 Floyd 2.2 Leonard 2.2 Sam 2.1 Lewis 2 Clyde 2 Edwin 2 Hugh 1.8 Tom 1.8 Lloyd 1.8 Ray 1.8 Otto 1.7 Everett 1.6 Martin 1.6 Stanley 1.6 Harvey 1.5 Jack 1.4 Guy 1.4 Leroy 1.4 Homer 1.4 Claude 1.4 Ben 1.3 Theodore 1.3 Jim 1.3 Alexander 1.2 Victor 1.2 Bernard 1.2 Cecil 1.2 Lester 1.2 Marion 1.1 Clifford 1.1 Ira 1.1 Archie 1 Milton 1 Vernon 1 Edgar 1 Alvin 1 Philip 1 Russell 1 Wilbur 0.9 Horace 0.9 Virgil 0.9 Willard 0.9 Orville 0.8 Luther 0.8 Melvin 0.8 Glenn 0.7 Merle 0.6 Gus 0.6 Amos 0.6 Rufus 0.5',
    'John 50 William 40 James 33 George 24 Robert 22 Charles 21 Joseph 18 Frank 15 Edward 13 Thomas 12 Henry 11 Walter 11 Harry 10 Willie 9 Arthur 9 Albert 8 Clarence 8 Fred 7 Harold 7 Paul 7 Raymond 7 Richard 6 Roy 6 Joe 5 Louis 5 Carl 5 Ralph 5 Earl 5 Jack 4.5 Ernest 4.4 David 4.3 Samuel 4 Howard 4 Herbert 3.8 Lawrence 3.6 Francis 3.6 Kenneth 3.5 Leo 3.3 Alfred 3.2 Michael 3 Elmer 3 Eugene 3 Chester 3 Floyd 2.9 Leonard 2.9 Herman 2.6 Daniel 2.6 Lloyd 2.5 Andrew 2.4 Peter 2.4 Stanley 2.4 Edwin 2.3 Frederick 2.3 Clyde 2.2 Lester 2.2 Oscar 2.1 Jesse 2.1 Milton 2 Lee 2 Leroy 1.9 Theodore 1.9 Vernon 1.9 Benjamin 1.9 Cecil 1.8 Russell 1.8 Edgar 1.7 Bernard 1.7 Martin 1.7 Ray 1.6 Melvin 1.6 Lewis 1.6 Everett 1.5 Norman 1.5 Gordon 1.4 Glenn 1.4 Marvin 1.3 Homer 1.3 Clifford 1.3 Wilbur 1.2 Claude 1.2 Victor 1.2 Virgil 1.1 Willard 1.1 Alvin 1.1 Hugh 1.1 Orville 1 Otto 1 Merle 0.8 Wayne 0.8 Hank 0.4 Gus 0.5 Amos 0.4 Ira 0.9',
    'John 42 William 35 James 34 Robert 33 Joseph 21 George 20 Charles 20 Edward 13 Frank 13 Thomas 11 Walter 10 Harold 10 Henry 9 Paul 9 Richard 8.5 Raymond 8 Albert 7.5 Arthur 7 Harry 6.5 Donald 6 Ralph 6 Louis 5.5 Jack 5.5 Clarence 5.5 Carl 5.2 Willie 5 Howard 5 Fred 4.6 David 4.5 Kenneth 4.5 Francis 4.4 Roy 4.3 Earl 4.2 Joe 4 Ernest 3.8 Lawrence 3.8 Stanley 3.5 Anthony 3.4 Eugene 3.4 Samuel 3.3 Herbert 3.2 Alfred 3 Leonard 3 Michael 2.9 Elmer 2.8 Norman 2.8 Chester 2.6 Melvin 2.6 Bernard 2.4 Russell 2.4 Andrew 2.4 Leo 2.4 Edwin 2.3 Peter 2.3 Floyd 2.2 Daniel 2.2 Lloyd 2.1 Theodore 2.1 Herman 1.9 Clifford 1.9 Leroy 1.9 Marvin 1.8 Vernon 1.8 Milton 1.7 Gordon 1.7 Lester 1.7 Clyde 1.6 Glenn 1.6 Jesse 1.5 Martin 1.5 Wilbur 1.3 Lewis 1.3 Everett 1.3 Cecil 1.2 Edgar 1.2 Wayne 1.2 Oscar 1.2 Victor 1.1 Alvin 1.1 Homer 1 Virgil 1 Willard 1 Orville 0.9 Dale 0.9 Merle 0.8 Delbert 0.7 Eldon 0.6 Lyle 0.6 Hank 0.4',
    'Robert 47 John 43 James 42 William 33 Charles 23 George 19 Joseph 19 Richard 17 Edward 14 Donald 14 Thomas 13 Frank 11 Harold 10 Walter 9 Paul 9 Raymond 9 Jack 8 Henry 7.5 Kenneth 7.3 Arthur 7 Albert 6.7 David 6.5 Harry 6 Eugene 5.5 Ralph 5.4 Howard 5 Carl 4.8 Willie 4.6 Louis 4.5 Clarence 4.2 Earl 4.2 Roy 4 Fred 3.8 Joe 3.7 Francis 3.6 Lawrence 3.6 Herbert 3.5 Leonard 3.4 Ernest 3.3 Alfred 3.2 Anthony 3.2 Stanley 3.2 Norman 3.1 Gerald 3 Daniel 3 Samuel 2.9 Bernard 2.8 Billy 2.7 Melvin 2.7 Marvin 2.6 Warren 2.4 Michael 2.4 Leroy 2.4 Russell 2.3 Leo 2.2 Andrew 2.2 Edwin 2.2 Elmer 2.1 Peter 2 Floyd 2 Lloyd 2 Clifford 2 Theodore 2 Gordon 1.9 Vernon 1.9 Herman 1.8 Wayne 1.8 Glenn 1.7 Chester 1.7 Lester 1.6 Dale 1.6 Milton 1.5 Bobby 1.5 Gene 1.4 Martin 1.4 Jesse 1.3 Clyde 1.3 Lewis 1.2 Everett 1.1 Cecil 1 Wilbur 1 Virgil 0.9 Willard 0.9 Duane 0.7 Lyle 0.7 Merle 0.6 Orville 0.6 Darrell 0.6 Hank 0.3',
    'Robert 50 James 48 John 41 William 31 Richard 28 Charles 23 Donald 22 Thomas 15 George 15 Joseph 15 David 13 Edward 11 Ronald 10 Kenneth 10 Jerry 9 Paul 8.5 Billy 8 Frank 8 Raymond 7.5 Harold 7 Gerald 7 Jack 7 Larry 6 Walter 5.8 Eugene 5.5 Henry 5 Bobby 5 Arthur 4.8 Carl 4.4 Ralph 4.4 Albert 4.2 Roger 4.2 Howard 4 Joe 4 Willie 3.9 Wayne 3.8 Daniel 3.6 Gary 3.5 Roy 3.4 Louis 3.4 Fred 3.2 Norman 3.2 Earl 3.2 Lawrence 3 Francis 2.9 Clarence 2.9 Anthony 2.9 Marvin 2.8 Dale 2.7 Melvin 2.6 Leonard 2.6 Herbert 2.5 Bruce 2.4 Stanley 2.4 Ernest 2.4 Michael 2.3 Glenn 2.2 Samuel 2.2 Duane 2 Gene 2 Philip 1.9 Russell 1.9 Alfred 1.8 Douglas 1.8 Bernard 1.8 Jimmy 1.8 Edwin 1.7 Warren 1.7 Leroy 1.7 Don 1.6 Vernon 1.5 Gordon 1.5 Darrell 1.4 Lloyd 1.4 Dennis 1.3 Floyd 1.3 Clifford 1.2 Calvin 1.2 Allen 1.2 Dean 1.2 Leon 1.1 Lester 1.1 Jerome 1 Lyle 0.9 Delbert 0.8 Leland 0.7 Virgil 0.7',
    'James 48 Robert 46 John 43 William 32 Richard 27 David 26 Charles 21 Thomas 20 Michael 15 Ronald 15 Larry 14 Donald 14 Joseph 13 Gary 13 George 11 Kenneth 10 Paul 10 Edward 9 Jerry 8 Dennis 7.5 Frank 6.8 Daniel 6.7 Raymond 6.5 Roger 6.3 Stephen 6 Gerald 6 Walter 5 Harold 4.6 Steven 4.5 Douglas 4.5 Terry 4.2 Lawrence 4 Wayne 4 Arthur 3.8 Jack 3.8 Carl 3.7 Henry 3.6 Willie 3.5 Bruce 3.5 Joe 3.3 Peter 3.2 Billy 3.2 Ralph 3.1 Roy 3 Albert 3 Allen 3 Bobby 3 Howard 2.9 Anthony 2.9 Eugene 2.8 Philip 2.8 Johnny 2.7 Jimmy 2.7 Alan 2.6 Danny 2.5 Patrick 2.5 Louis 2.4 Russell 2.4 Samuel 2.3 Fred 2.2 Glenn 2 Norman 2 Dale 2 Ernest 1.9 Leonard 1.8 Rodney 1.7 Ronnie 1.7 Tommy 1.6 Melvin 1.6 Marvin 1.6 Leon 1.5 Earl 1.5 Stanley 1.5 Jim 1.4 Duane 1.4 Don 1.4 Clarence 1.4 Francis 1.4 Gordon 1.3 Curtis 1.3 Herbert 1.3 Gene 1.3 Darrell 1.3 Mike 1.2 Vernon 1.2 Dean 1.2 Bernard 1.2 Calvin 1.1 Leroy 1.1 Lloyd 1 Jerome 1 Dwight 0.9 Lyle 0.8',
    'James 42 Michael 40 Robert 40 John 39 David 38 William 26 Richard 22 Thomas 20 Mark 13 Charles 13 Steven 12 Gary 11 Joseph 11 Donald 9.5 Ronald 9.5 Kenneth 9 Paul 9 Larry 8.5 Daniel 8.5 Stephen 8 Dennis 7.5 Timothy 7 Edward 7 Jeffrey 6.5 George 6.4 Gregory 6 Kevin 5 Douglas 5 Terry 5 Anthony 5 Jerry 4.8 Bruce 4.7 Randy 4.5 Brian 4.2 Patrick 4.2 Frank 4 Raymond 4 Scott 3.8 Roger 3.8 Peter 3.5 Keith 3.2 Craig 3 Wayne 3 Alan 3 Danny 3 Rodney 2.8 Gerald 2.8 Ricky 2.7 Russell 2.6 Randall 2.5 Steve 2.5 Philip 2.5 Carl 2.5 Walter 2.4 Lawrence 2.4 Roy 2.2 Johnny 2.2 Allen 2.2 Jimmy 2.2 Henry 2.1 Arthur 2 Joe 2 Harold 1.9 Billy 1.9 Jack 1.8 Rick 1.7 Bobby 1.7 Ronnie 1.6 Tony 1.6 Willie 1.6 Albert 1.6 Howard 1.5 Eugene 1.5 Ralph 1.5 Louis 1.4 Glenn 1.4 Dale 1.4 Barry 1.4 Curtis 1.3 Mike 1.2 Duane 1.1 Todd 1 Leon 1 Marvin 1 Dean 1 Dwight 0.9 Doug 0.8 Vernon 0.8 Rex 0.6',
    'Michael 47 David 37 John 33 James 32 Robert 31 Mark 21 William 20 Richard 15 Thomas 15 Jeffrey 13 Steven 12 Joseph 12 Timothy 11.5 Kevin 11 Scott 10 Brian 10 Charles 9 Paul 8.5 Daniel 8.5 Christopher 8 Kenneth 7.5 Anthony 7 Gregory 7 Ronald 6.6 Donald 6.5 Gary 6 Stephen 6 Eric 5.8 Edward 5 Douglas 4.5 Todd 4.5 Patrick 4.3 George 4 Keith 4 Larry 4 Matthew 3.8 Dennis 3.6 Terry 3.4 Randy 3.4 Jerry 3.2 Peter 3 Craig 2.9 Raymond 2.9 Bruce 2.6 Rodney 2.5 Frank 2.5 Troy 2.5 Russell 2.4 Bradley 2.3 Shawn 2.2 Jeffery 2.2 Sean 2.1 Danny 2.1 Ricky 2 Chris 1.9 Carl 1.8 Phillip 1.8 Roger 1.8 Gerald 1.8 Tony 1.8 Jason 1.7 Steve 1.6 Randall 1.6 Wayne 1.6 Barry 1.5 Jon 1.5 Darren 1.4 Curtis 1.4 Johnny 1.4 Walter 1.4 Dale 1.3 Philip 1.3 Joel 1.2 Brent 1.2 Allen 1.2 Billy 1.2 Glenn 1.1 Kurt 1 Lance 1 Chad 1 Shane 1 Dean 1 Greg 1 Duane 0.8 Kirk 0.8 Neil 0.8 Doug 0.7',
    'Michael 44 Christopher 30 Jason 28 David 26 James 25 John 24 Robert 23 Brian 17 William 16 Matthew 16 Joseph 13 Daniel 13 Kevin 12 Eric 12 Jeffrey 11 Richard 10 Scott 9.5 Mark 9 Steven 9 Thomas 9 Timothy 8.5 Anthony 8 Charles 7.5 Joshua 7 Ryan 6.5 Jeremy 6.5 Paul 5.5 Andrew 5.5 Gregory 5 Chad 5 Kenneth 4.8 Jonathan 4.5 Stephen 4.2 Shawn 4 Aaron 3.8 Adam 3.6 Patrick 3.5 Justin 3.4 Sean 3.3 Edward 3.2 Todd 3 Donald 2.9 Ronald 2.8 Benjamin 2.8 Keith 2.7 Bryan 2.6 Gary 2.5 Nathan 2.4 Douglas 2.3 Brandon 2.2 Nicholas 2.2 George 2.1 Travis 2.1 Peter 1.8 Craig 1.8 Bradley 1.8 Larry 1.7 Dennis 1.6 Shane 1.6 Raymond 1.6 Troy 1.6 Jerry 1.5 Samuel 1.5 Frank 1.5 Jesse 1.5 Corey 1.4 Derek 1.3 Russell 1.3 Randy 1.3 Jacob 1.2 Jamie 1.2 Dustin 1.2 Marcus 1.1 Erik 1.1 Wesley 1.1 Kyle 1.1 Cory 1.1 Joel 1.1 Philip 1.1 Casey 1 Jared 1 Curtis 1 Heath 0.9 Brent 0.9 Seth 0.8 Clint 0.7 Luke 0.7 Darrin 0.6 Wade 0.6 Kurt 0.5',
    'Michael 37 Christopher 31 Matthew 28 Joshua 27 David 20 James 19 Daniel 19 Robert 18 John 17 Joseph 16 Jason 15 Justin 14 Andrew 14 Ryan 14 William 13 Brian 12 Jonathan 10 Brandon 10 Nicholas 9.5 Anthony 9.5 Eric 9 Adam 8 Kevin 8 Steven 7 Thomas 7 Timothy 6.8 Richard 6.5 Jeremy 6.4 Jeffrey 6 Kyle 6 Benjamin 6 Aaron 6 Charles 5.8 Mark 5.5 Jacob 5.2 Stephen 4.6 Patrick 4.5 Scott 4.4 Nathan 4.3 Paul 4.2 Sean 4.2 Travis 3.8 Zachary 3.6 Dustin 3.6 Gregory 3.5 Kenneth 3.2 Tyler 3 Jesse 2.9 Alexander 2.8 Bryan 2.8 Samuel 2.6 Derek 2.4 Bradley 2.3 Chad 2.2 Shawn 2.2 Edward 2.2 Jared 2.2 Cody 2.2 Jordan 2 Peter 1.9 Corey 1.9 Keith 1.8 Marcus 1.8 Joel 1.6 Shane 1.6 Ronald 1.6 Donald 1.6 Phillip 1.5 Brett 1.4 Casey 1.3 Seth 1.3 Wesley 1.3 Evan 1.2 Luke 1.2 Blake 1.1 Austin 1 Spencer 1 Trevor 1 Jeremiah 0.9 Garrett 0.9 Colin 0.9 Lucas 0.8 Jake 0.8 Dylan 0.8 Caleb 0.7 Drew 0.7 Levi 0.6 Clinton 0.6 Ethan 0.5 Logan 0.5 Heath 0.5 Tanner 0.4',
    'Michael 23 Christopher 20 Matthew 19 Joshua 19 Jacob 17 Nicholas 14 Andrew 13 Daniel 12.5 Tyler 12 Joseph 11.5 Brandon 11.5 David 11 James 11 Ryan 10.5 John 10 Zachary 10 Justin 9 William 9 Anthony 8.5 Robert 8.5 Jonathan 8 Austin 8 Alexander 7.5 Kyle 7.5 Kevin 6.5 Thomas 6.4 Cody 6.2 Jordan 6 Eric 5.6 Benjamin 5.6 Aaron 5.2 Christian 5.2 Samuel 5 Dylan 5 Steven 4.6 Brian 4.6 Timothy 4 Nathan 4 Adam 3.9 Richard 3.8 Patrick 3.6 Charles 3.6 Sean 3.5 Jason 3.4 Cameron 3.3 Jeremy 3 Mark 2.9 Stephen 2.8 Jesse 2.8 Logan 2.7 Hunter 2.6 Caleb 2.6 Ethan 2.5 Noah 2.2 Evan 2.2 Luke 2.1 Connor 2.1 Jared 2.1 Gabriel 2 Seth 1.8 Travis 1.8 Bradley 1.7 Dustin 1.7 Isaac 1.6 Garrett 1.6 Tanner 1.6 Trevor 1.6 Devin 1.6 Blake 1.5 Spencer 1.4 Derek 1.4 Chase 1.3 Corey 1.3 Jake 1.2 Dakota 1.2 Wesley 1.1 Colton 1 Mason 1 Brett 1 Shane 1 Wyatt 0.8 Levi 0.8 Colby 0.8 Gavin 0.7 Clayton 0.7 Brady 0.6 Landon 0.6 Brayden 0.5 Aiden 0.5 Kaden 0.4 Jayden 0.3',
    'Jacob 17 Michael 14 Joshua 13 Matthew 12 Daniel 11 Christopher 11 Andrew 10.5 Ethan 10.5 Joseph 9.5 William 9.5 Anthony 9.5 David 8.8 Alexander 8.8 Nicholas 8.6 Ryan 8.5 Tyler 8.5 James 8.4 John 8 Jonathan 7 Noah 7 Brandon 7 Christian 6.8 Dylan 6.6 Samuel 6.6 Benjamin 6.5 Nathan 6.4 Zachary 6.3 Logan 6.3 Justin 5.6 Gabriel 5.5 Austin 5.2 Kevin 5 Elijah 4.8 Caleb 4.8 Robert 4.8 Thomas 4.6 Jordan 4.6 Cameron 4.4 Jack 4.3 Hunter 4.2 Jackson 4.1 Isaiah 3.8 Evan 3.7 Isaac 3.6 Luke 3.6 Mason 3.6 Jason 3.3 Gavin 3.3 Jayden 3.2 Aaron 3.2 Connor 3.2 Aiden 3.1 Kyle 3 Charles 2.9 Adam 2.6 Brian 2.6 Eric 2.4 Lucas 2.2 Ian 2.2 Chase 2.1 Brayden 2.1 Cole 2 Owen 2 Wyatt 2 Landon 2 Sean 2 Blake 1.9 Carter 1.8 Aidan 1.7 Tristan 1.7 Seth 1.6 Colton 1.6 Cody 1.6 Carson 1.5 Tanner 1.4 Bryce 1.3 Levi 1.3 Hayden 1.3 Garrett 1.2 Trevor 1.2 Parker 1.2 Brady 1.1 Kaden 1.1 Eli 1 Grant 1 Brody 0.9 Dalton 0.9 Kayden 0.9 Jaxon 0.8 Peyton 0.7 Jace 0.6 Ryder 0.6 Grayson 0.5 Easton 0.4 Bentley 0.4',
    'Noah 9.5 Liam 9 Jacob 8.5 William 8.2 Mason 8.2 Ethan 7.5 Michael 7.4 Alexander 7.2 James 7.2 Elijah 6.6 Benjamin 6.5 Daniel 6.4 Aiden 6.2 Logan 6.2 Jayden 6 Matthew 5.8 Lucas 5.6 David 5.4 Jackson 5.4 Joseph 5.3 Anthony 5.2 Samuel 5 Joshua 5 Gabriel 4.8 Andrew 4.8 John 4.7 Christopher 4.6 Oliver 4.6 Dylan 4.4 Carter 4.4 Isaac 4.2 Luke 4.2 Henry 4 Owen 4 Ryan 4 Nathan 4 Wyatt 3.9 Caleb 3.9 Sebastian 3.8 Jack 3.8 Christian 3.7 Jonathan 3.6 Landon 3.5 Levi 3.5 Isaiah 3.4 Hunter 3.3 Aaron 3.2 Charles 3.2 Thomas 3.1 Eli 3 Jaxon 3 Connor 3 Nicholas 2.9 Jeremiah 2.8 Grayson 2.8 Cameron 2.8 Brayden 2.6 Evan 2.6 Jordan 2.6 Josiah 2.6 Robert 2.5 Gavin 2.4 Tyler 2.4 Austin 2.3 Colton 2.3 Easton 2.2 Dominic 2.2 Brandon 2.1 Lincoln 2.1 Ezra 2 Hudson 2 Cooper 1.9 Bentley 1.9 Carson 1.8 Kayden 1.8 Chase 1.8 Parker 1.8 Asher 1.8 Ryder 1.6 Theodore 1.6 Ian 1.6 Brody 1.5 Miles 1.5 Weston 1.4 Bryson 1.4 Jace 1.4 Tristan 1.4 Cole 1.4 Leo 1.4 Kaden 1.3 Brantley 1.3 Silas 1.2 Jonah 1.2 Everett 1.2 Wesley 1.1 Jameson 1 Emmett 0.9 Bennett 0.9 Declan 0.9 Max 0.9 Beau 0.8 Walker 0.8 Maverick 0.8 Rhett 0.7 Jasper 0.7 Gunner 0.6 Waylon 0.6 Ryker 0.6 Graham 0.6 Colt 0.5 Brooks 0.5 Hank 0.3 Arlo 0.3 Gus 0.2',
    'Liam 10 Noah 10 Oliver 8 James 7 Elijah 7 William 6.5 Henry 6.3 Lucas 6 Benjamin 6 Theodore 5.6 Levi 5 Sebastian 4.6 Daniel 4.3 Jack 4.3 Michael 4.2 Alexander 4.1 Owen 4 Asher 4 Samuel 4 Ethan 4 Leo 4 Jackson 3.8 Mason 3.8 Ezra 3.7 John 3.6 Hudson 3.5 Luca 3.2 Aiden 3.2 Joseph 3.1 David 3.1 Jacob 3 Logan 3 Luke 3 Gabriel 2.9 Grayson 2.9 Wyatt 2.9 Matthew 2.8 Maverick 2.8 Dylan 2.5 Isaac 2.5 Elias 2.5 Anthony 2.5 Thomas 2.4 Jayden 2.4 Carter 2.4 Charles 2.3 Miles 2.3 Ezekiel 2.2 Josiah 2.2 Waylon 2.2 Cooper 2.1 Lincoln 2.1 Christopher 2 Nathan 2 Isaiah 2 Kai 2 Joshua 2 Silas 2 Andrew 1.9 Easton 1.9 Everett 1.9 Rowan 1.8 Jaxon 1.8 Caleb 1.8 Brooks 1.8 Cameron 1.6 Nolan 1.6 Beau 1.6 Jameson 1.6 Wesley 1.6 Eli 1.6 Ryan 1.6 Bennett 1.4 Colton 1.4 Walker 1.4 Emmett 1.4 Jonah 1.4 Weston 1.4 Bentley 1.4 Jasper 1.3 Beckett 1.3 Declan 1.3 Atlas 1.2 Rhett 1.2 Brantley 1.2 Arlo 1.2 Landon 1.2 Parker 1.2 Hunter 1.1 Ryker 1 Hayes 1 Knox 1 Jace 1 Cole 1 Austin 1 Archer 0.9 Brody 0.9 Calvin 0.9 Finn 0.9 Tyler 0.9 Ronan 0.8 Graham 0.7 Crew 0.6 Walter 0.6 Hank 0.5 Gus 0.4'
  ];
  D.FN = [
    'Mary 55 Anna 24 Margaret 18 Helen 16 Elizabeth 15 Ruth 13 Florence 11 Ethel 10.5 Emma 10 Marie 10 Bertha 9 Minnie 9 Annie 9 Clara 8.7 Alice 8.5 Ida 7.5 Bessie 7.5 Edna 7 Grace 7 Mabel 6.5 Gladys 6 Lillian 6 Frances 6 Edith 5.5 Rose 5.5 Hazel 5.5 Mildred 5 Martha 5 Pearl 5 Elsie 4.6 Irene 4.5 Dorothy 4.5 Laura 4.5 Sarah 4.4 Louise 4.3 Esther 4.2 Gertrude 4.2 Mae 4 Myrtle 4 Nellie 4 Lucy 3.6 Agnes 3.6 Josephine 3.5 Ella 3.4 Jessie 3.4 Lula 3 Viola 3 Cora 3 Stella 3 Ada 2.8 Catherine 2.8 Katherine 2.8 Beatrice 2.6 Mattie 2.5 Julia 2.5 Blanche 2.4 Eva 2.4 Lena 2.4 Ruby 2.4 Hattie 2.2 Thelma 2.2 Nora 2 Vera 2 Opal 1.8 Leona 1.8 Mamie 1.8 Alma 1.8 Sadie 1.6 Fannie 1.6 Violet 1.6 Maude 1.6 Bernice 1.6 Inez 1.4 Velma 1.4 Etta 1.4 Effie 1.4 Flora 1.4 Eunice 1.4 Lottie 1.2 Marjorie 1.2 Lydia 1.2 Harriet 1.2 Fern 1 Lois 1 Winifred 1 Verna 1 Goldie 1 Iva 0.9 Myra 0.8 June 0.6 Dot 0.4',
    'Mary 52 Helen 25 Margaret 20 Anna 17 Ruth 16 Elizabeth 13 Dorothy 12 Marie 11 Florence 10 Mildred 10 Alice 9 Ethel 9 Lillian 9 Gladys 8.5 Edna 8 Frances 8 Rose 7.5 Annie 7 Grace 7 Louise 6.8 Hazel 6.7 Emma 6.6 Irene 6.5 Bertha 6.4 Clara 6.2 Thelma 5.7 Evelyn 5.5 Mabel 5 Elsie 5 Martha 4.8 Edith 4.8 Pearl 4.7 Esther 4.6 Gertrude 4.6 Minnie 4.5 Bessie 4.5 Josephine 4.3 Marjorie 4 Lucille 4 Ida 4 Agnes 3.9 Catherine 3.8 Myrtle 3.6 Mae 3.6 Doris 3.5 Ruby 3.5 Beatrice 3.4 Viola 3.2 Sarah 3.2 Eleanor 3.2 Laura 3 Jessie 3 Julia 3 Vera 3 Bernice 3 Lena 2.8 Stella 2.8 Eva 2.8 Lucy 2.5 Violet 2.4 Velma 2.2 Alma 2.2 Leona 2.2 Kathryn 2.2 Nellie 2.2 Opal 2 Ella 2 Marion 2 Cora 1.8 Blanche 1.8 Wilma 1.8 Lois 1.8 Ada 1.6 Eunice 1.6 Hattie 1.6 Inez 1.4 Norma 1.4 Mattie 1.4 Nora 1.4 Fern 1.2 Geneva 1.2 Sadie 1.2 Verna 1.2 Lula 1.2 Maxine 1.2 Mamie 1.2 Faye 1 Della 1 Goldie 1 Iva 0.8 June 1 Dot 0.4',
    'Mary 55 Helen 30 Dorothy 26 Margaret 23 Ruth 20 Mildred 13 Anna 12 Elizabeth 12 Frances 12 Virginia 11 Evelyn 10 Marie 10 Alice 9 Florence 9 Lillian 8.5 Rose 8.5 Irene 8.5 Louise 8 Edna 7.5 Catherine 7 Gladys 6.8 Ethel 6.5 Josephine 6.5 Ruby 6 Martha 6 Grace 6 Hazel 6 Thelma 6 Lucille 6 Edith 5.5 Doris 5.5 Annie 5 Gertrude 4.8 Marjorie 4.8 Clara 4.7 Esther 4.6 Bernice 4.5 Pauline 4.5 Emma 4.4 Elsie 4.2 Beatrice 4 Eleanor 4 Kathryn 4 Agnes 3.8 Pearl 3.8 Bertha 3.6 Jean 3.6 Mabel 3.5 Vera 3.5 Ann 3.5 Viola 3.3 Marion 3.3 Wilma 3 Lois 3 Sarah 3 Ida 2.8 Julia 2.8 Jessie 2.8 Laura 2.7 Myrtle 2.6 Mae 2.6 Geraldine 2.5 Eva 2.5 Norma 2.5 Lena 2.3 Alma 2.2 Velma 2.2 Leona 2.2 Minnie 2.2 Bessie 2.2 Violet 2.2 Lorraine 2.2 Maxine 2 Stella 2 Vivian 2 Opal 1.8 Nellie 1.8 Genevieve 1.8 Lucy 1.8 Eunice 1.6 Ella 1.5 Inez 1.4 Verna 1.3 Rita 1.2 Faye 1.2 Fern 1.2 Blanche 1.2 Dora 1.2 Erma 1.2 Hattie 1 Imogene 0.8 June 1.6 Dot 0.3',
    'Mary 50 Dorothy 30 Helen 26 Betty 25 Margaret 21 Ruth 17 Virginia 14 Doris 13 Mildred 12 Frances 12 Elizabeth 11 Evelyn 11 Anna 10 Marie 9.5 Alice 9 Jean 9 Shirley 8.5 Barbara 8 Irene 8 Marjorie 7.5 Florence 7 Lois 7 Martha 6.8 Rose 6.8 Lillian 6.6 Louise 6.5 Catherine 6.4 Ruby 6.2 Patricia 6.2 Eleanor 6 Josephine 5.6 Thelma 5.4 Edna 5.2 Joan 5.2 Gloria 5 Grace 5 Norma 5 Hazel 4.8 Lucille 4.8 Ethel 4.6 Gladys 4.6 Pauline 4.5 Edith 4.4 Bernice 4 Kathryn 4 Wilma 4 Phyllis 4 Annie 3.8 June 3.8 Esther 3.6 Marion 3.6 Clara 3.4 Geraldine 3.4 Beatrice 3.2 Eileen 3.2 Elsie 3 Emma 3 Ann 3 Lorraine 3 Maxine 3 Agnes 2.8 Vera 2.8 Joyce 2.8 Viola 2.4 Pearl 2.4 Peggy 2.4 Gertrude 2.4 Jane 2.4 Rita 2.4 Anne 2.4 Velma 2.2 Bertha 2 Laura 2 Sarah 2 Vivian 2 Mabel 1.8 Arlene 1.8 Alma 1.8 Eva 1.8 Opal 1.6 Leona 1.6 Bonnie 1.6 Violet 1.6 Ida 1.4 Myrtle 1.4 Eunice 1.4 Faye 1.4 Imogene 1.2 Inez 1.2 Fern 1.2 Marge 0.6 Dot 0.6',
    'Mary 47 Betty 31 Barbara 23 Shirley 22 Patricia 21 Dorothy 19 Joan 15 Margaret 14 Nancy 13 Helen 13 Carol 11 Joyce 10 Doris 10 Ruth 9.5 Virginia 9.5 Marilyn 9 Elizabeth 9 Jean 9 Frances 8 Peggy 7.5 Norma 7.5 Martha 6.5 Mildred 6.5 Evelyn 6.4 Lois 6.4 Ann 6.4 Judith 6.4 Phyllis 6 Alice 6 Gloria 6 Janet 6 Beverly 5.8 Donna 5.8 Marie 5.6 Jane 5.6 Catherine 5.2 Marjorie 5 Anna 5 Sandra 4.5 Bonnie 4.4 Wanda 4.2 Louise 4 Elaine 4 Dolores 3.8 Rose 3.8 Lorraine 3.8 Geraldine 3.8 Irene 3.8 Carolyn 3.8 Wilma 3.6 Sally 3.4 Kathleen 3.4 Rita 3.4 Florence 3.4 Ruby 3.4 Eleanor 3.2 Josephine 3.2 Anne 3.2 June 3.2 Arlene 3 Joanne 3 Thelma 2.8 Audrey 2.8 Jacqueline 2.8 Lillian 2.8 Edna 2.6 Charlotte 2.6 Hazel 2.6 Pauline 2.6 Darlene 2.4 Annie 2.4 Grace 2.4 Janice 2.4 Edith 2.2 Maxine 2.2 Gladys 2.2 Eileen 2.2 Marlene 2.2 Esther 2 Rosemary 2 Lucille 2 Emma 1.8 Sue 1.6 Faye 1.6 Vera 1.6 Billie 1.6 Beatrice 1.4 Velma 1.4 Bobbie 1.4 Ethel 1.4 Geneva 1.2 Imogene 1.2 Glenda 1.2 Marge 0.8 Dot 0.8 Bev 0.4',
    'Mary 40 Linda 28 Barbara 23 Patricia 22 Carol 15 Sandra 13 Nancy 13 Sharon 12 Judith 12 Susan 12 Betty 11 Carolyn 10 Margaret 10 Shirley 9.5 Judy 9.5 Karen 9 Donna 9 Kathleen 8 Joyce 8 Dorothy 7.5 Janet 7.5 Diane 7.5 Janice 7 Joan 6.5 Elizabeth 6.4 Brenda 6.2 Gloria 6 Virginia 5.6 Marilyn 5.6 Martha 5.4 Beverly 5.4 Helen 5.2 Bonnie 5 Ruth 5 Frances 4.6 Jean 4.6 Ann 4.6 Peggy 4.5 Rebecca 4.4 Kathy 4.4 Wanda 4.2 Phyllis 4.2 Deborah 4.2 Jane 4 Cheryl 4 Elaine 3.8 Catherine 3.8 Alice 3.6 Connie 3.6 Rita 3.4 Ellen 3.4 Paula 3.2 Evelyn 3.2 Cynthia 3.2 Darlene 3.2 Christine 3.2 Marie 3 Anna 3 Gail 3 Charlotte 3 Lois 2.8 Sally 2.8 Sue 2.8 Norma 2.8 Theresa 2.8 Pamela 2.8 Rose 2.6 Kathryn 2.6 Doris 2.6 Jacqueline 2.6 Mildred 2.4 Joanne 2.4 Roberta 2.4 Anita 2.4 Louise 2.4 Vicki 2.2 Glenda 2.2 Marsha 2.2 Geraldine 2.2 Loretta 2.2 Irene 2.2 Annie 2 Marlene 2 Marcia 2 Arlene 1.8 Patsy 1.8 Faye 1.6 Delores 1.6 Sherry 1.6 Lynda 1.4 Ramona 1.4 Leslie 1.2 Jan 1 Bev 0.8',
    'Mary 38 Linda 26 Patricia 21 Susan 20 Deborah 19 Barbara 16 Debra 14 Karen 14 Nancy 13 Donna 12 Cynthia 11 Sandra 11 Pamela 11 Sharon 10 Kathleen 10 Carol 9.5 Diane 9 Brenda 9 Cheryl 7.5 Janet 7 Elizabeth 7 Kathy 7 Margaret 6.8 Janice 6.5 Carolyn 6.2 Denise 6 Judy 5.8 Rebecca 5.8 Joyce 5.4 Teresa 5.4 Christine 5.4 Catherine 5.2 Shirley 5 Judith 5 Betty 4.8 Beverly 4.6 Lisa 4.5 Laura 4.4 Theresa 4.3 Connie 4.2 Ann 4 Gloria 4 Julie 4 Gail 3.8 Joan 3.8 Paula 3.8 Peggy 3.8 Cindy 3.6 Martha 3.6 Bonnie 3.6 Jane 3.4 Cathy 3.4 Robin 3.4 Debbie 3.4 Diana 3.2 Marilyn 3 Kimberly 3 Wanda 3 Vicki 3 Ellen 3 Phyllis 2.8 Sherry 2.8 Rita 2.6 Jean 2.6 Dorothy 2.6 Anita 2.4 Sally 2.4 Sheila 2.4 Elaine 2.4 Darlene 2.2 Tina 2.2 Lori 2.2 Marcia 2 Valerie 2 Becky 1.8 Tammy 1.8 Rose 1.8 Charlotte 1.8 Annette 1.8 Lynn 1.8 Sue 1.6 Glenda 1.6 Melissa 1.6 Renee 1.6 Regina 1.6 Leslie 1.6 Jackie 1.4 Wendy 1.4 Vickie 1.4 Marsha 1.4 Dawn 1.4 Penny 1.4 Joy 1.2 Kim 1.2 Pam 0.8 Jan 0.8',
    'Lisa 33 Mary 30 Susan 21 Karen 21 Kimberly 20 Patricia 17 Linda 16 Donna 15 Michelle 15 Cynthia 15 Sandra 13 Deborah 13 Tammy 13 Pamela 13 Lori 11 Laura 10.5 Elizabeth 10 Julie 10 Brenda 10 Angela 9.5 Barbara 9 Debra 9 Teresa 8.5 Sharon 8 Christine 8 Wendy 7.5 Kelly 7.5 Kathleen 7 Denise 7 Tina 7 Cheryl 6.5 Diane 6.5 Rebecca 6 Robin 6 Nancy 6 Jennifer 6 Dawn 5.8 Carol 5.8 Theresa 5.6 Melissa 5.4 Stephanie 5 Amy 5 Rhonda 4.8 Kathy 4.4 Janet 4.4 Tracy 4.4 Catherine 4.2 Sherry 4 Paula 4 Maria 3.8 Jacqueline 3.4 Diana 3.4 Andrea 3.2 Cindy 3.2 Heather 3 Annette 3 Sheila 3 Gina 3 Tonya 2.8 Stacy 2.6 Valerie 2.6 Renee 2.6 Monica 2.6 Carla 2.4 Shelly 2.4 Wanda 2.2 Beth 2.2 Lynn 2.2 Anita 2.2 Connie 2.2 Vicki 2 Penny 2 Holly 2 Jill 2 Rose 1.8 Bonnie 1.8 Joyce 1.8 Leslie 1.8 Jodi 1.6 Becky 1.6 Kristin 1.6 Sonya 1.6 Peggy 1.6 Heidi 1.6 Darlene 1.4 Jenny 1.4 April 1.4 Kim 1.4 Kristy 1.2 Sandy 1.2 Natalie 1.2 Marcy 0.8 Missy 0.6',
    'Jennifer 33 Amy 18 Melissa 17 Michelle 15 Kimberly 15 Lisa 14 Angela 14 Heather 13 Stephanie 12 Nicole 11 Jessica 11 Elizabeth 10.5 Rebecca 9 Kelly 9 Mary 9 Christina 8.8 Amanda 8.5 Julie 8 Sarah 8 Laura 8 Shannon 7.5 Christine 7.5 Tammy 7 Tracy 6.8 Karen 6.4 Dawn 6.2 Susan 6 Andrea 6 Tina 5.8 Patricia 5.6 Cynthia 5.4 Lori 5.4 Rachel 5.2 April 5 Maria 4.6 Wendy 4.6 Stacy 4.4 Crystal 4.4 Erin 4.4 Jamie 4 Danielle 4 Sandra 4 Pamela 3.8 Teresa 3.8 Monica 3.8 Kristen 3.6 Amber 3.6 Tiffany 3.6 Tara 3.4 Misty 3.2 Katherine 3.2 Holly 3.2 Carrie 3.2 Heidi 3 Catherine 3 Melanie 3 Brandy 3 Kathleen 3 Megan 3 Denise 2.8 Leslie 2.8 Erica 2.8 Kristin 2.6 Emily 2.6 Tonya 2.6 Robin 2.6 Valerie 2.6 Dana 2.6 Jill 2.6 Brenda 2.4 Sara 2.4 Shelly 2.2 Natalie 2.2 Renee 2.2 Allison 2.2 Kristy 2 Jodi 2 Kristina 2 Courtney 1.8 Carla 1.8 Paula 1.8 Kara 1.6 Sherry 1.4 Kendra 1.4 Trisha 1.2 Lindsay 1.2 Angie 1 Missy 0.6 Marcy 0.6',
    'Jessica 26 Jennifer 24 Amanda 21 Ashley 21 Sarah 18 Stephanie 13.5 Melissa 13 Nicole 13 Elizabeth 12.5 Heather 12 Tiffany 9.5 Michelle 9.5 Amber 9.5 Megan 9 Amy 8.8 Rachel 8.6 Kimberly 8.4 Christina 8.2 Lauren 7.8 Crystal 7.4 Brittany 7.4 Rebecca 7 Laura 7 Danielle 7 Emily 6.6 Samantha 6.4 Angela 6.2 Erin 6.2 Kelly 6 Sara 5.8 Lisa 5.6 Katherine 5.4 Andrea 5.4 Jamie 5 Mary 5 Erica 4.8 Courtney 4.8 Kristen 4.4 Shannon 4.4 Lindsay 4 April 4 Katie 4 Lindsey 3.6 Alicia 3.4 Kristin 3.2 Vanessa 3.2 Allison 3.2 Kayla 3 Chelsea 3 Kathryn 3 Anna 3 Natalie 2.8 Holly 2.8 Tara 2.8 Victoria 2.8 Whitney 2.8 Kristina 2.6 Julie 2.6 Brandy 2.4 Monica 2.4 Jacqueline 2.4 Leah 2.2 Cassandra 2.2 Catherine 2.2 Heidi 2 Dana 2 Melanie 2 Misty 1.8 Kelsey 1.8 Alyssa 1.8 Carrie 1.8 Jenna 1.6 Krystal 1.6 Molly 1.6 Brooke 1.6 Kara 1.6 Meghan 1.4 Hannah 1.4 Morgan 1.4 Bethany 1.4 Taylor 1.2 Kendra 1.2 Shelby 1 Jill 1 Paige 0.8 Callie 0.4',
    'Jessica 16 Ashley 16 Emily 15 Sarah 13.5 Samantha 13 Amanda 11.5 Brittany 11.5 Elizabeth 10.5 Taylor 10.5 Megan 10 Hannah 9.5 Kayla 9.5 Lauren 9 Stephanie 8.5 Rachel 8.5 Jennifer 8 Nicole 7.5 Alexis 7 Victoria 6.6 Amber 6.4 Alyssa 6.4 Courtney 6.2 Rebecca 6 Danielle 5.8 Jasmine 5.6 Brianna 5.4 Katherine 5.2 Alexandra 5 Madison 5 Morgan 5 Melissa 4.8 Michelle 4.6 Kelsey 4.4 Chelsea 4.4 Anna 4.4 Kimberly 4.2 Tiffany 4 Olivia 4 Mary 4 Christina 4 Haley 3.8 Abigail 3.4 Sara 3.4 Sydney 3.2 Erin 3.2 Shelby 3.2 Kaitlyn 3 Paige 2.8 Allison 2.8 Natalie 2.8 Laura 2.8 Destiny 2.6 Brooke 2.6 Hailey 2.4 Andrea 2.4 Jenna 2.4 Katie 2.4 Amy 2.4 Vanessa 2.4 Jordan 2.2 Savannah 2.2 Erica 2.2 Lindsey 2.2 Grace 2.2 Emma 2.2 Jacqueline 2.2 Mackenzie 2 Sierra 2 Kristen 2 Kathryn 2 Caitlin 2 Julia 2 Leah 2 Mariah 1.8 Whitney 1.8 Gabrielle 1.8 Kelly 1.8 Heather 1.8 Alexa 1.6 Cheyenne 1.6 Lindsay 1.6 Madeline 1.6 Molly 1.6 Bailey 1.6 Marissa 1.6 Kylie 1.4 Faith 1.2 Autumn 1.2 Meghan 1.2 Kara 1.2 Kendra 1 Hope 0.8 Abby 0.8 Riley 0.8 Macy 0.6 Callie 0.6',
    'Emily 15 Madison 13 Emma 10 Olivia 9.5 Hannah 9.5 Abigail 9 Isabella 8.5 Ashley 7.5 Samantha 7.5 Elizabeth 7 Alexis 7 Sarah 7 Grace 6 Alyssa 6 Sophia 6 Lauren 5.8 Brianna 5.6 Kayla 5.6 Natalie 5.4 Anna 5.4 Jessica 5.2 Taylor 5.2 Chloe 5 Hailey 5 Ava 5 Jasmine 4.6 Sydney 4.4 Victoria 4.4 Ella 4.2 Mia 4.2 Morgan 4 Julia 4 Kaitlyn 3.8 Rachel 3.8 Katherine 3.8 Megan 3.8 Alexandra 3.6 Jennifer 3.6 Destiny 3.4 Allison 3.4 Savannah 3.4 Haley 3.2 Mackenzie 3 Brooke 3 Nicole 2.8 Makayla 2.8 Trinity 2.8 Kylie 2.8 Maria 2.6 Kaylee 2.6 Paige 2.6 Lily 2.6 Faith 2.6 Zoe 2.6 Stephanie 2.6 Jenna 2.4 Riley 2.4 Andrea 2.2 Katelyn 2.2 Madeline 2.2 Mary 2.2 Leah 2.2 Amanda 2.2 Kimberly 2 Lillian 2 Michelle 2 Sara 2 Alexa 2 Rebecca 2 Gabrielle 2 Angelina 1.8 Sofia 1.8 Jordan 1.8 Caroline 1.8 Gabriella 1.8 Avery 1.8 Maya 1.8 Vanessa 1.6 Marissa 1.6 Ariana 1.6 Audrey 1.6 Jada 1.6 Autumn 1.6 Evelyn 1.6 Isabel 1.6 Amber 1.6 Melanie 1.6 Danielle 1.6 Addison 1.6 Arianna 1.4 Sierra 1.4 Shelby 1.4 Claire 1.4 Bailey 1.4 Peyton 1.4 Brooklyn 1.4 Jocelyn 1.2 Diana 1.2 Erin 1.2 Molly 1.2 Kennedy 1.2 Aubrey 1.2 Nevaeh 1.2 Cheyenne 1 Hope 0.9 Macy 0.8 Callie 0.8 Abby 0.8 Ellie 0.8 Josie 0.6 Ruby 0.6 Sadie 0.6 Lexi 0.5 Piper 0.4 Kenzie 0.3 Harper 0.3 Kinsley 0.2 Paisley 0.2',
    'Emma 10 Olivia 9.5 Sophia 9.5 Isabella 8.5 Ava 8 Mia 7 Abigail 6.6 Emily 6.4 Charlotte 5.4 Madison 5.4 Elizabeth 5.2 Amelia 5 Evelyn 5 Ella 5 Chloe 5 Harper 5 Avery 4.8 Sofia 4.6 Grace 4.4 Addison 4.4 Victoria 4.2 Lily 4.2 Natalie 4.2 Aubrey 4 Lillian 4 Zoey 3.8 Hannah 3.8 Layla 3.8 Brooklyn 3.8 Scarlett 3.6 Zoe 3.6 Camila 3.4 Samantha 3.4 Riley 3.4 Leah 3.2 Aria 3.2 Savannah 3.2 Audrey 3.2 Anna 3.2 Allison 3 Gabriella 3 Claire 3 Hailey 2.8 Penelope 2.8 Aaliyah 2.6 Sarah 2.6 Nevaeh 2.6 Kaylee 2.4 Stella 2.4 Paisley 2.4 Skylar 2.4 Madelyn 2.4 Nora 2.4 Ellie 2.4 Alexa 2.2 Alyssa 2.2 Bella 2.2 Lucy 2.2 Violet 2 Kennedy 2 Caroline 2 Peyton 2 Arianna 2 Kylie 2 Eleanor 1.8 Naomi 1.8 Hazel 1.8 Sadie 1.8 Ruby 1.6 Piper 1.6 Kinsley 1.6 Clara 1.6 Autumn 1.6 Brianna 1.6 Mackenzie 1.6 Isabelle 1.6 Kayla 1.6 Quinn 1.6 Cora 1.4 Willow 1.4 Faith 1.4 Taylor 1.4 Jasmine 1.4 Delilah 1.4 Eva 1.4 Ivy 1.2 Josie 1.2 Payton 1.2 Reagan 1.2 Brooke 1.2 Everly 1.2 Lila 1 Molly 1 Jordyn 1 Daisy 0.9 Callie 0.8 Hope 0.6 Macy 0.6 Willa 0.4 Wren 0.4 June 0.4 Pearl 0.2',
    'Olivia 9 Emma 8 Charlotte 7.5 Amelia 7 Sophia 6 Ava 6 Isabella 5.6 Mia 5.6 Evelyn 5 Harper 4.8 Luna 4.4 Camila 3.8 Gianna 3.4 Elizabeth 3.4 Eleanor 3.4 Ella 3.2 Abigail 3.2 Sofia 3.2 Avery 3 Scarlett 3 Emily 3 Aria 3 Penelope 2.8 Chloe 2.8 Layla 2.8 Mila 2.8 Nora 2.8 Hazel 2.8 Madison 2.6 Ellie 2.6 Lily 2.6 Nova 2.6 Isla 2.4 Grace 2.4 Violet 2.4 Aurora 2.4 Riley 2.2 Zoey 2.2 Willow 2.2 Emilia 2.2 Stella 2 Zoe 2 Victoria 2 Hannah 2 Addison 2 Leah 2 Lucy 2 Eliana 2 Ivy 2 Everly 2 Lillian 1.8 Paisley 1.8 Elena 1.8 Naomi 1.8 Maya 1.8 Natalie 1.8 Delilah 1.8 Kinsley 1.6 Claire 1.6 Audrey 1.6 Ruby 1.6 Quinn 1.6 Aaliyah 1.4 Brooklyn 1.4 Alice 1.4 Aubrey 1.4 Autumn 1.4 Savannah 1.4 Madelyn 1.4 Josephine 1.4 Bella 1.4 Emery 1.4 Cora 1.4 Leilani 1.2 Kennedy 1.2 Skylar 1.2 Sadie 1.2 Hadley 1.2 Piper 1.2 Lila 1.2 Clara 1.2 Genevieve 1 Josie 1 Iris 1 Margaret 1 Millie 1 Wren 0.9 Daisy 0.8 June 0.8 Faith 0.8 Ada 0.8 Eloise 0.8 Oakley 0.8 Blakely 0.8 Magnolia 0.8 Willa 0.6 Rose 0.6 Evangeline 0.6 Opal 0.4 Hope 0.4 Ruth 0.4 Mae 0.4 Pearl 0.3'
  ];
  D.NDEC = 1890;
  D.FYM = { Jayden: 1990, Brayden: 1990, Kaden: 1990, Aiden: 1990, Aidan: 2000, Kayden: 2000, Jaxon: 2000, Bentley: 2000, Easton: 2000, Ryker: 2000, Brantley: 2010, Maverick: 1990, Kai: 1990, Atlas: 2010, Knox: 2000, Crew: 2010, Hayes: 2000, Bryson: 1990, Jace: 1990, Ryder: 1990, Gunner: 1990, Grayson: 1990, Jameson: 1990, Waylon: 1970, Colton: 1980 };
  D.FYF = { Nevaeh: 2000, Paisley: 2000, Kinsley: 2000, Aaliyah: 1990, Brooklyn: 1990, Madison: 1980, Mackenzie: 1980, Kenzie: 1990, Makayla: 1990, Trinity: 1990, Jada: 1990, Kaylee: 1990, Arianna: 1990, Ariana: 1990, Nova: 2010, Leilani: 1990, Gianna: 1990, Mila: 2000, Everly: 2010, Emery: 2000, Blakely: 2000, Oakley: 2010, Hadley: 2000, Skylar: 1980, Peyton: 1990, Payton: 1990, Harper: 2000, Addison: 1990, Avery: 1990, Riley: 1980, Kennedy: 1990, Aubrey: 1990, Destiny: 1980, Jordyn: 1990, Reagan: 1990, Kaitlyn: 1980, Katelyn: 1980, Bailey: 1980, Taylor: 1980, Morgan: 1980, Jordan: 1980, Sydney: 1980, Shelby: 1980, Brittany: 1970, Kayla: 1960, Lexi: 1990, Mariah: 1980, Cheyenne: 1980, Zoey: 1990, Layla: 1990, Camila: 1990, Brianna: 1980 };
  {
    const read = (lists) => {
      const names = [], wts = [];
      lists.forEach((s) => {
        const t = s.split(' '), n = [], w = [];
        for (let i = 0; i < t.length; i += 2) { n.push(t[i]); w.push(+t[i + 1]); }
        // The long tail (see above): past the tenth name, raised by the share the list leaves out, never above the tenth.
        const top = w.slice(0, 10).reduce((a, b) => a + b, 0), rest = w.reduce((a, b) => a + b, 0) - top, w10 = w[9];
        const f = rest > 0 && top < 1000 ? Math.max(1, (1000 - top) / rest) : 1;
        names.push(n); wts.push(w.map((x, i) => (i < 10 ? x : Math.min(w10, Math.round(x * f * 10) / 10))));
      });
      return [names, wts];
    };
    const m = read(D.MN), f = read(D.FN);
    D.M = m[0]; D.MW = m[1]; D.F = f[0]; D.FW = f[1];
  }
  // Surnames. Families who arrive later take one nobody in town has; there are enough for a long game.
  D.L = ['Dunn', 'Keller', 'Mercer', 'Pike', 'Lane', 'Roth', 'Novak', 'Hollis', 'Tate', 'Voss', 'Brandt', 'Yoder', 'Maddox', 'Crane', 'Fisk', 'Garvey', 'Stroud', 'Odell', 'Whitlow', 'Pruitt', 'Rennick', 'Sayer', 'Tibbs', 'Underhill', 'Varga', 'Wilkes', 'Amsel', 'Boggs', 'Cobb', 'Dreyer', 'Eads', 'Farrow', 'Goss', 'Hatch', 'Ingram', 'Jessup', 'Kemp', 'Lowry', 'Mott', 'Nance', 'Orr', 'Pelt', 'Quick', 'Rudd', 'Shrum', 'Toole', 'Upton', 'Vance', 'Weems', 'Yost', 'Zeller', 'Arden', 'Bly', 'Coy', 'Dorn', 'Eck', 'Frye', 'Gant', 'Huff', 'Ivers', 'Judd', 'Kline', 'Lund', 'Meeks', 'Nye', 'Oakes', 'Posey', 'Raines', 'Sipes', 'Thrush', 'Ulrich', 'Voorhees', 'Wirth', 'Abel', 'Beck', 'Culp', 'Dyer', 'Estes', 'Fenn', 'Gough',
    'Albright', 'Barlow', 'Bauer', 'Bixby', 'Brenner', 'Burkhart', 'Cagle', 'Carver', 'Chaney', 'Coble', 'Conley', 'Cotter', 'Dahl', 'Decker', 'Dillard', 'Doyle', 'Eberly', 'Embry', 'Fairchild', 'Faust', 'Fogle', 'Frazier', 'Gaines', 'Gentry', 'Grady', 'Greer', 'Hagen', 'Harlan', 'Hawley', 'Hester', 'Hinkle', 'Holt', 'Hostetler', 'Jansen', 'Jarvis', 'Kessler', 'Kimball', 'Koch', 'Lacey', 'Lamb', 'Landis', 'Larkin', 'Linder', 'Mabry', 'Marsh', 'McCall', 'McCoy', 'Metz', 'Mills', 'Monroe', 'Moser', 'Neff', 'Noble', 'Nolan', 'Ogle', 'Olsen', 'Osborn', 'Pace', 'Parrish', 'Pettit', 'Pope', 'Prater', 'Purdy', 'Ragan', 'Reese', 'Riggs', 'Rowe', 'Sauer', 'Schott', 'Shank', 'Shelton', 'Sims', 'Slater', 'Sorensen', 'Spangler', 'Stahl', 'Stover', 'Swain', 'Talbot', 'Teague', 'Thayer', 'Tolliver', 'Trask', 'Tull', 'Vogel', 'Walsh', 'Ward', 'Webb', 'Wendt', 'Whitt', 'Wolfe', 'Yates', 'Yeager', 'Zook', 'Ackley', 'Bales', 'Benner', 'Bowen', 'Cline', 'Crum', 'Darby', 'Ewing', 'Fultz', 'Gibbs', 'Haney', 'Hurst', 'Isom', 'Jett', 'Keck', 'Lantz', 'Lusk', 'Mauk', 'Nickel', 'Ott', 'Poe', 'Rader', 'Sears', 'Bartel', 'Boone', 'Bricker', 'Calhoun', 'Click', 'Dabney', 'Darnell', 'Duvall', 'Eckert', 'Ennis', 'Fenner', 'Flick', 'Gable', 'Gilley', 'Haskins', 'Hurd', 'Ingle', 'Kirby', 'Lattimore', 'Ledford', 'Mapes', 'Mayhew', 'Mundy', 'Nash', 'Overby', 'Peck', 'Petree', 'Quarles', 'Ritter', 'Sizemore', 'Spurlock', 'Stamper', 'Swank', 'Truitt', 'Vickers', 'Wagner', 'Wampler', 'Whitaker', 'Wiles', 'Yancey', 'Akers', 'Burris', 'Cupp', 'Dowd', 'Falk', 'Hensley', 'Kidd', 'Lyle', 'Marlow', 'Pruett', 'Rigsby', 'Sowers', 'Tharp', 'Utz',
    'Adkins', 'Alderman', 'Allred', 'Ambrose', 'Ansel', 'Applegate', 'Arnett', 'Ashworth', 'Atwood', 'Ayers', 'Bagby', 'Baird', 'Barker', 'Basham', 'Baughman', 'Beane', 'Beasley', 'Beckwith', 'Belcher', 'Bentz', 'Bickel', 'Billings', 'Bivens', 'Blackwell',
    'Blevins', 'Boatwright', 'Bolling', 'Bonner', 'Bosley', 'Bowers', 'Boyer', 'Brannon', 'Bratton', 'Brewster', 'Brinker', 'Brock', 'Brummett', 'Buckner', 'Burch', 'Burkett', 'Burnett', 'Byler', 'Caldwell', 'Cantrell', 'Capps', 'Carmody', 'Carney', 'Cassidy',
    'Caudill', 'Childers', 'Christman', 'Claypool', 'Clements', 'Coffman', 'Combs', 'Compton', 'Conner', 'Copley', 'Corbin', 'Cornett', 'Craddock', 'Cramer', 'Creech', 'Crider', 'Crowe', 'Cummins', 'Danner', 'Daugherty', 'Deaton', 'Delong', 'Denton', 'Dickey',
    'Dillon', 'Dobbs', 'Dodson', 'Donnelly', 'Dowling', 'Drummond', 'Dudley', 'Dugan', 'Dunlap', 'Durham', 'Dyson', 'Easley', 'Echols', 'Edmonds', 'Elkins', 'Ellison', 'Engle', 'Epperson', 'Ernst', 'Eubanks', 'Farley', 'Farris', 'Felton', 'Ferrell',
    'Finch', 'Fink', 'Fleck', 'Folsom', 'Forney', 'Foust', 'Fowler', 'Franks', 'Fuller', 'Fulton', 'Gaither', 'Gardner', 'Garrison', 'Gartner', 'Gaskins', 'Geiger', 'Gerber', 'Gillespie', 'Glover', 'Goforth', 'Goode', 'Gorman', 'Graber', 'Gregg',
    'Gribble', 'Grubb', 'Guthrie', 'Hacker', 'Hale', 'Halsey', 'Hammond', 'Hampton', 'Hanna', 'Hardin', 'Harmon', 'Hartley', 'Hatfield', 'Haynes', 'Helms', 'Hendrix', 'Herron', 'Hickey', 'Hicks', 'Hilliard', 'Hobbs', 'Hodge', 'Hoffman', 'Holbrook',
    'Holcomb', 'Hoover', 'Hopper', 'Horn', 'Houser', 'Howell', 'Hubbard', 'Huber', 'Huffman', 'Hughes', 'Hulse', 'Humphrey', 'Hunsaker', 'Hutton', 'Irwin', 'Jeter', 'Justus', 'Kaiser', 'Keane', 'Kearney', 'Keene', 'Kendall', 'Kerns', 'Kincaid',
    'Kinder', 'Kingery', 'Kinney', 'Knapp', 'Kuhn', 'Lafferty', 'Lambert', 'Lawson', 'Leach', 'Ledbetter', 'Lehman', 'Lemaster', 'Lilly', 'Lockhart', 'Loomis', 'Lovell', 'Lowe', 'Luce', 'Lykins', 'Lynch', 'Mallory', 'Mann', 'Markham', 'Marley',
    'Massey', 'Mathis', 'Mays', 'McAllister', 'McBride', 'McCann', 'McClure', 'McDaniel', 'McGee', 'McKee', 'McNeil', 'Meador', 'Meyer', 'Middleton', 'Miner', 'Mize', 'Moody', 'Mosley', 'Mullins', 'Murdock', 'Myers', 'Napier', 'Neal', 'Newsome',
    'Nichols', 'Norris', 'Northcutt', 'Nunley', 'Oberle', 'Overton', 'Owensby', 'Pagett', 'Parsons', 'Patton', 'Payne', 'Pearce', 'Pendleton', 'Penrod', 'Perdue', 'Pickett', 'Pierce', 'Platt', 'Plummer', 'Poole', 'Potts', 'Pratt', 'Presley', 'Proctor',
    'Pugh', 'Quinlan', 'Ramsey', 'Ratliff', 'Reddick', 'Reno', 'Rhodes', 'Riddle', 'Rinehart'];
  // Full names the town never makes (S20 PREP): a first name and a surname from the lists above that together belong to somebody
  // famous, so that nobody reads "Robert Duvall" and thinks it is him. Each surname with the first names it is not given.
  // D.FAMOUS is a look-up, 'Robert Duvall': 1. ST.firstName (sim1.js) checks it, and so do the two places that pick a surname
  // for a first name (a baby named for a grandparent, a regular off Route 9 who stays). A name taken at a wedding is not
  // checked: people marry whom they marry.
  D.FAMOUS = {};
  (
    'Allred Gloria, Ambrose Stephen Lauren, Applegate Christina, Arnett Peter, Atwood Margaret, Ayers William Roy, Baird John, Barker Travis, ' +
      'Barlow Gary, Bauer Hank, Beck Glenn, Blackwell Elizabeth, Boggs Wade, Bolling Edith, Boone Daniel Richard, Bosley Tom, Bowen Elizabeth, ' +
      'Boyer Charles, Brock Louis, Burnett Carol Mark, Caldwell Taylor, Calhoun John, Carney Mark, Carver Raymond George, Cassidy David Jack Eva, ' +
      'Chaney James, Cline Patsy, Cobb Lee, Combs Sean Luke, Conley Earl, Copley John, Cramer Jim James Floyd, Crane Stephen, Crowe Russell Cameron, ' +
      'Culp Robert, Dahl Arlene, Darby Kim, Dickey James, Dillard Annie, Dillon Kevin Matthew, Doyle Arthur, Durham John, Duvall Robert, ' +
      'Dyer Wayne Mary, Dyson James Michael, Ellison Ralph Larry, Ewing Patrick, Fairchild Morgan Barbara, Finch Peter, Franks Tommy, ' +
      'Frazier Joe Charles, Fuller Margaret Samuel Charles, Fulton Robert, Gardner Ava John Howard Martin, Garrison Jim William, Garvey Marcus Steve, ' +
      'Gentry Bobbie, Gillespie John, Glover Danny Donald, Gorman Amanda, Greer Jane, Guthrie Arlo Janet Savannah, Hagen Walter Jean, ' +
      'Hale Barbara Nathan Alan Lucy Tony, Halsey William, Hammond John Darrell, Hampton Fred, Hanna William Kathleen, Hardin John, ' +
      'Harmon Mark Angie Tom, Hartley Justin, Haskins Don, Hatch Richard, Hatfield Mark Bobby, Haynes Todd Warren Roy, Helms Jesse Richard, ' +
      'Hendrix James, Hickey William, Hicks Taylor, Hilliard Harriet, Hoffman Dustin Philip Alice, Hoover Herbert Edgar, ' +
      'Hopper Dennis Edward Grace William, Howell Thomas, Hughes Howard John Sarah Charles, Hurst Fannie, Hutton Betty Lauren Barbara Timothy Jim, ' +
      'Ingram James Luther, Irwin Steve James, Jeter Derek, Jett Joan, Judd Ashley Naomi Donald, Kaiser Henry, Keane Margaret Walter Roy, ' +
      'Keller Helen, Kemp Jack Shawn Brian, Kidd Jason William, Kimball Spencer, Kirby Jack, Kline Kevin, Koch Charles David, Lamb Charles, ' +
      'Lambert Adam Christopher Jack, Lane Nathan Diane Lois, Larkin Philip Barry, Leach Robin, Lehman Herbert Ernest, Lilly Eli Evangeline, ' +
      'Lockhart June Gene Keith, Lovell James Jim, Lowry Lois, Luce Henry, Lynch David Jane Loretta Peter Kelly, Maddox Lester Rose, Mallory George, ' +
      'Mann Thomas Michael Anthony Horace Barry, Markham Edwin, Marley Robert, Massey Raymond, Mathis Johnny Samantha, Mays Willie, ' +
      'McBride James Danny, McClure Doug, McCoy Colt, McDaniel Hattie, Mercer Johnny, Meyer Nicholas, Middleton Catherine Thomas, Mills John Donna, ' +
      'Monroe James Marilyn Earl, Moody Dwight Rick, Mosley Walter, Myers Mike Michael, Nance Larry Jack, Napier Alan Charles, ' +
      'Nash John Graham Steve Johnny, Neal Patricia, Nichols Mike Terry, Nolan Christopher Lloyd, Norris Frank George, Novak Kim Robert, Nye Louis, ' +
      'Olsen Ashley Elizabeth, Orr Bobby, Ott Melvin, Pace Lee, Parsons Jim Alan, Patton George, Payne Liam John Thomas, Peck Gregory, ' +
      'Pickett George, Pierce Paul David Mary, Platt Oliver, Plummer Christopher Amanda, Poe Edgar, Posey Parker, Potts Annie, Pratt Chris, ' +
      'Presley Lisa, Proctor John, Quinlan Kathleen Karen, Rader Dennis, Ramsey Gordon, Reese Della, Reno Janet, Rhodes Cecil Cody, Riddle Tom, ' +
      'Riggs Bobby, Ritter John Thelma Jason, Roth Philip, Rowe Mike, Rudd Paul, Schott Walter, Sears Richard, Shelton Blake, ' +
      'Slater Christian Helen Kelly, Stahl Leslie, Stover Russell, Stroud Robert, Tate Sharon, Tibbs Virgil, Truitt Anne, Vance James, Vickers Jon, ' +
      'Wagner Robert Richard Lindsay Jack Natalie, Walsh Joe, Ward Fred Rachel, Webb Jack Jimmy, Whitaker Johnny, Wilkes John, Wolfe Thomas Tom, ' +
      'Yancey Philip, Yates Richard'
  ).split(', ').forEach((x) => { const w = x.split(' '); for (let i = 1; i < w.length; i++) D.FAMOUS[w[i] + ' ' + w[0]] = 1; });
  // Animals (S13-A, D43, sim15.js). The simulation reads these: a change here changes towns, raise ST.SIM.
  // Names by kind and by he or she.
  D.PETN = {
    dog: { m: 'Duke Rusty Buck Bear Tank Scout Hank Otis Tucker Moose Smokey Ranger Cooper Gus Jake Buster Sarge Boomer Red Copper Bandit Rufus Zeke Chester Blue Major Rocky Shep Cletus Murphy Bo Barney Diesel Toby Ringo'.split(' '),
      f: 'Sadie Daisy Lady Biscuit Ginger Peaches Mabel Pepper Molly Dolly Honey Belle Roxie Maggie Penny Trixie Annie Dixie Josie Bonnie Queenie Ruby Millie Gypsy Tilly Hazel Lulu Pearl Cricket Birdie Nell'.split(' ') },
    cat: { m: 'Boots Tom Smudge Whiskers Oliver Felix Pumpkin Mister Morris Sam Midnight Pickles Tigger Oscar Ozzie Bandit Socks Ernie Gray Milo'.split(' '),
      f: 'Mittens Callie Patches Pepper Cleo Fluffy Muffin Dinah Snowball Tabitha Misty Shadow Pudding Olive Ivy Sugar Minnie Tibby Nutmeg Clover'.split(' ') },
    horse: { m: 'Chief Dan Star Thunder Buckshot Apollo Cisco Skip Rebel Sundown'.split(' '), f: 'Belle Dolly Lady Star Cricket Sugar Maybelle Ginger Dusty Lightning'.split(' ') }
  };
  // Breeds: [name, kind, pounds full grown, years they live, coats, temper (the bits below) it leans to, what tends to get
  // it in the end, how common it is by decade from the 1960s to the 2020s, how its face is drawn (faces.js)].
  D.BREEDS = [
    ['beagle', 'dog', 25, 13, 'brown and white,black and tan', 5, 'a lump', [8, 7, 5, 4, 4, 4, 4], 'long'],
    ['collie', 'dog', 60, 12.5, 'gold and white,black and white', 4, 'bad kidneys', [6, 5, 3, 2, 1, 1, 1], 'prick'],
    ['shepherd', 'dog', 75, 11.5, 'black and tan,black', 9, 'bad hips', [6, 6, 5, 4, 4, 5, 6], 'prick'],
    ['lab', 'dog', 70, 12, 'yellow,black,chocolate', 4, 'bad hips', [2, 3, 6, 11, 13, 12, 10], 'flop'],
    ['coonhound', 'dog', 60, 12, 'black and tan,brindle,red', 20, 'a lump', [6, 6, 5, 4, 3, 3, 3], 'long'],
    ['border collie', 'dog', 40, 13.5, 'black and white,brown and white', 41, 'bad eyes and a fall', [3, 3, 3, 4, 4, 4, 4], 'prick'],
    ['terrier', 'dog', 18, 14, 'white and brown,tan,black', 33, 'a bad heart', [6, 5, 4, 4, 4, 4, 3], 'prick'],
    ['cocker spaniel', 'dog', 28, 13, 'gold,black,brown and white', 6, 'a bad heart', [5, 5, 6, 4, 2, 2, 2], 'long'],
    ['poodle', 'dog', 20, 14, 'white,black,apricot', 10, 'a bad heart', [4, 6, 5, 3, 2, 3, 4], 'curl'],
    ['dachshund', 'dog', 20, 14, 'red,black and tan', 9, 'a bad back', [4, 4, 3, 3, 3, 3, 3], 'long'],
    ['golden retriever', 'dog', 70, 11.5, 'gold', 4, 'a lump', [1, 2, 4, 6, 6, 6, 6], 'flop'],
    ['heeler', 'dog', 42, 13.5, 'blue gray,red', 41, 'bad hips', [2, 3, 4, 4, 5, 6, 6], 'prick'],
    ['setter', 'dog', 60, 12, 'red,white and red', 36, 'a twisted stomach', [4, 5, 3, 1, 1, 1, 1], 'long'],
    ['boxer', 'dog', 65, 10.5, 'tan and white,brindle', 5, 'a lump', [3, 3, 2, 3, 4, 4, 3], 'flop'],
    ['chihuahua', 'dog', 6, 15, 'tan,black and tan', 10, 'a bad heart', [2, 2, 2, 3, 5, 6, 5], 'prick'],
    ['pit bull', 'dog', 55, 12, 'gray,tan and white,brindle', 5, 'a lump', [1, 1, 2, 3, 6, 9, 10], 'flop'],
    ['tabby', 'cat', 10, 14.5, 'gray,orange,brown', 0, 'bad kidneys', [10, 10, 10, 10, 10, 10, 10], 'tabby'],
    ['shorthair', 'cat', 10, 14.5, 'black,gray,white,black and white', 0, 'bad kidneys', [8, 8, 8, 8, 8, 8, 8], 'cat'],
    ['calico', 'cat', 9, 14.5, 'orange and black', 9, 'bad kidneys', [4, 4, 4, 4, 4, 4, 4], 'calico'],
    ['longhair', 'cat', 12, 14, 'gray,white,orange,black', 16, 'a bad heart', [2, 2, 3, 3, 3, 3, 3], 'fluff'],
    ['Siamese', 'cat', 9, 15, 'cream', 9, 'a bad heart', [2, 3, 2, 1, 1, 1, 1], 'point'],
    ['quarter horse', 'horse', 1100, 26, 'brown,red,buckskin', 4, 'colic', [6, 6, 6, 6, 6, 6, 6], 'horse'],
    ['pony', 'horse', 500, 29, 'brown and white,black,gray', 2, 'bad feet', [3, 3, 3, 3, 3, 2, 2], 'horse'],
    ['draft horse', 'horse', 1700, 22, 'brown,gray', 20, 'bad feet', [3, 1, 1, 1, 1, 1, 1], 'horse']
  ];
  // What the vet asks for each of their big illnesses, and for a broken leg, in the town's own dollars (1990's); sim15.js
  // makes it less in the years before and more after (S18-B, D50). Written from memory, unchecked.
  D.VET = { 'a lump': 950, 'bad kidneys': 600, 'bad hips': 1500, 'bad eyes and a fall': 700, 'a bad heart': 800, 'a bad back': 1400, 'a twisted stomach': 1600, colic: 1500, 'bad feet': 500, leg: 900 };
  // Temper: bits on a.tm (at most one of each pair).
  D.TEMPB = { bold: 1, timid: 2, friendly: 4, oneperson: 8, lazy: 16, wild: 32 };
  D.TEMPW = { 1: 'bold', 2: 'timid', 4: 'friendly to everybody', 8: 'loyal to one person', 16: 'lazy', 32: 'wild' };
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
    motel: { label: 'motel', cap: 2, up: 800, roles: ['desk clerk', 'housekeeper'], fixed: ['The Creekside Inn', 'The Starlite Motel'] },
    dollar: { label: 'dollar store', cap: 3, up: 1200, roles: ['cashier', 'stocker', 'cashier'], fixed: ['Dollar Barn'] },
    trades: { label: 'plumbing and heating shop', cap: 2, up: 500, roles: ['plumber', 'roofer'], own: (n) => n + ' Plumbing & Heating' }, // (S15-B, D82: who fixes the town's houses, sim17.js)
    groomer: { label: 'dog groomer', cap: 1, up: 350, roles: ['groomer'], fixed: ['The Wash Tub', 'Wag & Wash', 'Clean Paws'] }, // (S18-A, D59: only from 2008, D.BIZFROM)
    vet: { label: 'vet', cap: 2, up: 900, roles: ['vet', 'vet tech'], own: (n) => n + ' Animal Clinic' } // (S18-B, D50: only from 1985)
  };
  D.NEWBIZ = ['bakery', 'salon', 'alley', 'pizza', 'florist', 'thrift', 'cafe', 'feed', 'pharmacy', 'motel', 'diner', 'bar', 'grocery', 'hardware', 'garage', 'trades', 'groomer', 'vet'];
  D.BIZFROM = { groomer: 2008, vet: 1985 }; // (the year a kind of shop first makes sense in a small town)
  // Daybooks (PLAN-REAL S1.5-B, D111): the columns a place keeps in its books, by place kind; every kind has the base
  // columns (regular visits from the slot index, staff on, money in, money out, whole sim dollars). Later stages add
  // columns at the end, never remove one, and an old line reads a missing column as 0. MAX: columns that fold by their
  // largest value (staff on), the rest by their sum.
  D.DB = { base: ['v', 's', 'i', 'o'] };
  D.DBMAX = { s: 1, d: 1, b: 1 };
  // Shops and farms (S14-A, D60) also keep what the money went on: goods, wages, power, loan payments, what the owner took,
  // (by its largest) what is owed on the place, and from S14-B the price board (b, 100 = ordinary prices; by its highest). What is left of 'o' is upkeep, insurance and taxes.
  ['diner', 'bar', 'grocery', 'hardware', 'garage', 'farm', 'bakery', 'salon', 'alley', 'pizza', 'florist', 'thrift', 'cafe', 'feed', 'pharmacy', 'motel', 'dollar', 'trades', 'groomer', 'vet'].forEach((k) => { D.DB[k] = ['v', 's', 'i', 'o', 'g', 'w', 'p', 'l', 't', 'd', 'b']; });
  // The shops that carry families on the book (S19-A, D65): what went out on credit (part of 'o'), and what was paid off (part of 'i').
  D.TABK = { grocery: 1, hardware: 1, feed: 1, bar: 1, pharmacy: 1, diner: 1, garage: 1 };
  Object.keys(D.TABK).forEach((k) => { D.DB[k].push('c', 'r'); });
  // [how much of a sale is the cost of the goods, how much of the upkeep (D.BIZ up) is the power bill].
  D.BOOKS = { diner: [.32, .4], bar: [.35, .3], grocery: [.7, .35], hardware: [.55, .25], garage: [.35, .25], farm: [.3, .1], bakery: [.3, .45], salon: [.12, .3], alley: [.15, .45], pizza: [.3, .4], florist: [.45, .3], thrift: [.1, .3], cafe: [.3, .35], feed: [.62, .2], pharmacy: [.62, .2], motel: [.08, .45], dollar: [.62, .3], trades: [.3, .15], groomer: [.12, .3], vet: [.25, .2] };
  // Opening hours (S14-A, D67): [opens, shuts, the days of the week it is open (bit d, Sunday 0), Sundays]. Sundays: 0 shut,
  // 1 by the owner and the years (D.ERA sunday), 2 open unless the owner is old-fashioned, 3 open, 4 once the town votes
  // Sunday sales in. ST.shopDays and ST.roster (sim16.js) read it; the kinds not here keep ST.OPEN (sim5.js).
  D.HOURS = { diner: [5, 20, 126, 2], bar: [15, 25, 126, 4], grocery: [7, 20, 126, 1], hardware: [8, 17, 126, 1], garage: [8, 17, 126, 0], bakery: [6, 14, 124, 1], salon: [9, 17, 124, 0], alley: [16, 23, 126, 1], pizza: [11, 22, 126, 1],
    florist: [9, 17, 126, 0], thrift: [9, 17, 124, 0], cafe: [6, 15, 126, 1], feed: [8, 17, 126, 0], pharmacy: [9, 18, 126, 1], motel: [8, 20, 126, 3], dollar: [8, 20, 126, 3], trades: [7, 17, 62, 0], groomer: [9, 17, 124, 0], vet: [8, 17, 62, 0] };
  // The building and its machines (S19-B, D69): D.EQ = code: [name, shortest and longest life in years, what a new one costs (1990
  // dollars), what finishes an old one off ('heat' a heat wave, 'storm' a storm, '' only age), the first year there was one].
  // D.EQUIP: what each kind of shop has, five at most; b.eq (sim16.js) holds how old each is.
  D.EQ = { walkin: ['walk-in cooler', 12, 18, 3200, 'heat', 0], cooler: ['cooler', 10, 16, 1500, 'heat', 0], fryer: ['fryer', 8, 13, 900, '', 0], roof: ['roof', 20, 30, 4200, 'storm', 0], sign: ['neon sign', 14, 26, 700, '', 0], espresso: ['espresso machine', 7, 11, 1100, '', 1995],
    icer: ['ice machine', 8, 12, 800, '', 0], oven: ['oven', 14, 22, 2600, '', 0], mixer: ['mixer', 14, 24, 700, '', 0], taps: ['beer lines', 7, 12, 600, '', 0], keys: ['key machine', 15, 25, 400, '', 0], tint: ['paint mixer', 12, 18, 900, '', 0], lift: ['car lift', 15, 22, 2400, '', 0], air: ['air compressor', 9, 15, 700, '', 0],
    dryers: ['hair dryers', 8, 14, 600, '', 0], boiler: ['water heater', 9, 14, 500, '', 0], pins: ['pinsetter', 15, 24, 3000, '', 0], scale: ['feed scale', 18, 30, 800, '', 0], van: ['work van', 9, 14, 3500, '', 0], tubs: ['washing tubs', 10, 16, 700, '', 0], xray: ['X-ray machine', 12, 18, 3600, '', 0], furnace: ['furnace', 16, 24, 1400, '', 0] };
  D.EQUIP = { diner: ['walkin', 'fryer', 'icer', 'roof', 'sign'], bar: ['cooler', 'taps', 'icer', 'roof', 'sign'], grocery: ['walkin', 'icer', 'furnace', 'roof'], hardware: ['keys', 'tint', 'furnace', 'roof'], garage: ['lift', 'air', 'roof'], bakery: ['oven', 'mixer', 'cooler', 'roof'], salon: ['dryers', 'boiler', 'roof'], alley: ['pins', 'fryer', 'roof', 'sign'],
    pizza: ['oven', 'cooler', 'roof', 'sign'], florist: ['cooler', 'roof'], thrift: ['furnace', 'roof'], cafe: ['cooler', 'espresso', 'roof'], feed: ['scale', 'roof'], pharmacy: ['cooler', 'furnace', 'roof'], motel: ['boiler', 'icer', 'roof', 'sign'], dollar: ['cooler', 'furnace', 'roof'], trades: ['van', 'roof'], groomer: ['tubs', 'boiler', 'roof'], vet: ['xray', 'cooler', 'roof'] };
  // The places the county inspects, once a year each (S19-B, D70).
  D.INSPECT = { diner: 1, cafe: 1, bakery: 1, pizza: 1, grocery: 1, bar: 1, alley: 1 };
  // The parts of a house (S15-A, D81): [name, shortest and longest life in years, what a new one costs (sim dollars), how much
  // of the house's condition hangs on it, the skill that fixes it]. The order is the order of l.pt (sim17.js).
  // The motel's register (D78) and the garage's bays (D80), S22-C, sim16.js. What brought a guest; the parts that come from Milford; and
  // which of them each kind of trouble needs (places in D.BAYPART), by a wreck, into something, hail, an axle, and one that just quit.
  D.GUESTS = { fair: 'in for the fair', hunt: 'deer hunters', insp: 'the county inspector', hail: 'the hail adjuster', crew: 'a roofing crew', kin: 'family from out of town', reun: 'back for the reunion', road: 'off the highway' };
  D.BAYPART = ['a radiator', 'a front fender', 'a windshield', 'a water pump', 'an axle', 'a transmission', 'a starter', 'an alternator', 'a tie rod', 'a headlight', 'a hood', 'a fuel pump'];
  D.BAYKIND = [[0, 1, 2, 10, 8], [1, 9, 0], [2, 10], [4, 8], [3, 5, 6, 7, 11, 0]];
  D.PARTS = [['roof', 20, 25, 2400, 20, 'wood'], ['furnace', 18, 25, 1400, 14, 'engine'], ['wiring', 40, 60, 1800, 14, 'engine'], ['plumbing', 40, 60, 1600, 14, 'engine'],
    ['paint', 7, 10, 600, 16, 'wood'], ['porch', 25, 35, 900, 10, 'wood'], ['windows', 30, 40, 1100, 12, 'wood']];
  // Where the crews come from after a storm (S15-B, D96).
  D.CREWS = ['Texas', 'Oklahoma', 'Georgia', 'Florida', 'Missouri'];
  // What was being built in each year: [from, the kind of house, fewest and most bedrooms].
  D.HSTYLE = [[1900, 'an old two-story', 3, 4], [1916, 'a bungalow', 2, 3], [1931, 'a Cape', 2, 3], [1946, 'a ranch', 2, 3], [1965, 'a split-level', 3, 4], [1982, 'a two-story', 3, 4], [2005, 'a two-story with a big garage', 3, 4]];
  // What is on the shelves (S14-B, D62): [key, name, the last one of it, price in 1990 dollars, sold a month in a town of 300,
  // tags]. Tags say which days empty the shelf: storm, snow, cold, heat, opener (deer season), school. es: nobody gets through a
  // storm without it. ST.shelf (sim16.js) counts them; the diner's kitchen buys by the same keys (D.MENU).
  D.GOODS = {
    grocery: [['bread', 'bread', 'loaf of bread', 0.7, 420, 'storm es'], ['milk', 'milk', 'gallon of milk', 2.1, 360, 'storm es'], ['eggs', 'eggs', 'dozen eggs', 1, 260, 'storm'], ['beef', 'ground beef', 'pound of ground beef', 1.6, 300, ''], ['chicken', 'chicken', 'chicken', 2.4, 180, ''],
      ['potatoes', 'potatoes', 'sack of potatoes', 1.9, 150, ''], ['apples', 'apples', 'bag of apples', 1.5, 120, 'school'], ['coffee', 'coffee', 'can of coffee', 2.6, 110, 'storm'], ['ice', 'ice', 'bag of ice', 0.9, 70, 'heat'], ['flour', 'flour', 'bag of flour', 1.2, 90, '']],
    hardware: [['salt', 'rock salt', 'bag of rock salt', 3.5, 40, 'snow es'], ['shovel', 'snow shovels', 'snow shovel', 9, 8, 'snow'], ['battery', 'batteries', 'pack of batteries', 2.8, 45, 'storm'], ['lamp', 'lamp oil', 'can of lamp oil', 4, 14, 'storm'], ['heater', 'heaters', 'heater', 35, 5, 'cold'], ['fan', 'fans', 'fan', 18, 7, 'heat'], ['paint', 'paint', 'can of paint', 11, 30, ''], ['nails', 'nails', 'box of nails', 1.8, 60, '']],
    feed: [['corn', 'deer corn', 'bag of deer corn', 4.5, 30, 'opener'], ['vest', 'orange vests', 'orange vest', 8, 6, 'opener'], ['lick', 'salt licks', 'salt lick', 5, 16, 'opener'], ['feedbag', 'feed', 'sack of feed', 7, 160, 'snow'], ['seed', 'seed', 'bag of seed', 12, 60, ''], ['straw', 'straw', 'bale of straw', 2.5, 70, 'cold']],
    pharmacy: [['cough', 'cough syrup', 'bottle of cough syrup', 3.6, 40, 'cold'], ['aspirin', 'aspirin', 'bottle of aspirin', 2.5, 60, ''], ['bandage', 'bandages', 'box of bandages', 1.7, 40, ''], ['sunburn', 'sunburn cream', 'tube of sunburn cream', 3, 12, 'heat'], ['pencils', 'pencils', 'box of pencils', 1, 20, 'school'], ['cards', 'birthday cards', 'birthday card', 1.1, 60, '']],
    dollar: [['bread', 'bread', 'loaf of bread', 0.6, 160, 'storm es'], ['milk', 'milk', 'gallon of milk', 2, 110, 'storm es'], ['battery', 'batteries', 'pack of batteries', 2, 40, 'storm'], ['notebook', 'notebooks', 'notebook', 0.6, 40, 'school'], ['soap', 'dish soap', 'bottle of dish soap', 1.2, 90, ''], ['candy', 'candy', 'bag of candy', 1, 120, ''], ['fan', 'fans', 'fan', 14, 6, 'heat']],
    bakery: [['loaf', 'bread', 'loaf of bread', 0.9, 240, ''], ['rolls', 'dinner rolls', 'dozen rolls', 1.4, 110, ''], ['pie', 'pies', 'pie', 4.5, 70, ''], ['donut', 'doughnuts', 'doughnut', 0.35, 600, ''], ['cake', 'cakes', 'cake', 8, 25, ''], ['cookie', 'cookies', 'bag of cookies', 1.3, 90, '']],
    florist: [['rose', 'roses', 'dozen roses', 18, 20, ''], ['carnation', 'carnations', 'bunch of carnations', 6, 40, ''], ['wreath', 'wreaths', 'wreath', 15, 8, ''], ['potted', 'potted plants', 'potted plant', 7, 25, ''], ['ribbon', 'ribbon', 'roll of ribbon', 1.5, 20, ''], ['seeds', 'flower seeds', 'packet of flower seeds', 0.6, 30, '']],
    garage: [['tire', 'tires', 'tire', 45, 24, 'snow'], ['carbattery', 'car batteries', 'car battery', 42, 10, 'cold'], ['antifreeze', 'antifreeze', 'jug of antifreeze', 5, 24, 'cold'], ['oil', 'motor oil', 'quart of motor oil', 1.3, 120, ''], ['wiper', 'wiper blades', 'pair of wiper blades', 6, 16, 'snow'], ['coolant', 'radiator hoses', 'radiator hose', 7, 10, 'heat']],
    bar: [['beer', 'beer on tap', 'glass of beer on tap', 1.2, 1500, 'heat'], ['whiskey', 'whiskey', 'glass of whiskey', 2, 260, 'cold'], ['bottle', 'bottled beer', 'bottle of beer', 1.5, 500, 'heat'], ['peanuts', 'peanuts', 'bag of peanuts', 0.5, 200, ''], ['pickled', 'pickled eggs', 'pickled egg', 0.4, 70, ''], ['cola', 'cola', 'glass of cola', 0.6, 300, '']]
  };
  // How many times an ordinary day's trade a day like that brings to a tagged shelf (before luck).
  D.RUNX = { storm: 7, snow: 20, cold: 9, heat: 8, opener: 26, school: 10 };
  // Where a shop's goods come from (S14-B, D68): [key, the goods in words, the kind of place in town that can sell them (or ''
  // when nobody here does), its share of the goods bought]. 'dairy' is a farm that milks (ST.dairy). The rest is from Milford.
  D.SUPPLY = {
    grocery: [['milk', 'milk', 'dairy', 0.035], ['bread', 'bread', 'bakery', 0.03], ['dry', 'everything else', '', 0.935]],
    diner: [['pies', 'pies', 'bakery', 0.1], ['groceries', 'eggs and potatoes', 'grocery', 0.3], ['meat', 'meat', '', 0.6]],
    cafe: [['pastry', 'pastries', 'bakery', 0.2], ['groceries', 'eggs and bread', 'grocery', 0.2], ['beans', 'coffee', '', 0.6]],
    pizza: [['cheese', 'milk and cheese', 'dairy', 0.12], ['groceries', 'flour and greens', 'grocery', 0.2], ['boxes', 'everything else', '', 0.68]],
    bakery: [['eggs', 'milk and eggs', 'dairy', 0.15], ['groceries', 'apples and coffee', 'grocery', 0.1], ['flour', 'flour and sugar', '', 0.75]],
    feed: [['grain', 'grain', 'farm', 0.12], ['sacks', 'everything else', '', 0.88]],
    bar: [['groceries', 'the food behind the bar', 'grocery', 0.06], ['beer', 'beer and whiskey', '', 0.94]],
    motel: [['pastry', 'breakfast rolls', 'bakery', 0.2], ['linen', 'everything else', '', 0.8]],
    hardware: [['all', 'lumber and tools', '', 1]], garage: [['all', 'parts and tires', '', 1]], pharmacy: [['all', 'medicine', '', 1]], dollar: [['all', 'everything', '', 1]], florist: [['all', 'flowers', '', 1]], salon: [['all', 'shampoo', '', 1]], thrift: [], alley: [['all', 'snacks and shoes', '', 1]], groomer: [['all', 'shampoo and brushes', '', 1]], vet: [['all', 'shots and bandages', '', 1]]
  };
  // The menus (S14-B, D64): [dish, price in 1990 dollars, what it is mostly made of (a key of D.GOODS.grocery), the months it is in
  // season (0 January; [] never), 1 when a cook can be known for it]. The day's special is one of them (ST.special, sim16.js).
  D.MENU = {
    diner: [['Coffee', 0.75, 'coffee', [], 0], ['Eggs and toast', 2.95, 'eggs', [], 0], ['Pancakes', 2.75, 'flour', [], 0], ['Meatloaf', 5.25, 'beef', [], 1], ['Chicken and dumplings', 5.5, 'chicken', [], 1], ['Beef stew', 4.95, 'beef', [10, 11, 0, 1, 2], 1], ['Potato soup', 2.5, 'potatoes', [9, 10, 11, 0, 1, 2, 3], 1], ['Tomato sandwich', 2.75, 'bread', [6, 7, 8], 0], ['Sweet corn and ham', 4.75, 'potatoes', [6, 7, 8], 0], ['Asparagus and eggs', 3.95, 'eggs', [3, 4, 5], 0], ['Apple pie', 1.75, 'apples', [8, 9, 10], 1]],
    cafe: [['Coffee', 0.8, 'coffee', [], 0], ['Grilled cheese', 2.5, 'bread', [], 0], ['Egg sandwich', 2.4, 'eggs', [], 0], ['Chicken salad', 3.75, 'chicken', [], 1], ['Potato soup', 2.6, 'potatoes', [9, 10, 11, 0, 1, 2, 3], 1], ['Strawberry shortcake', 2.25, 'milk', [4, 5, 6], 1], ['Peach cobbler', 2.25, 'flour', [6, 7, 8], 1]],
    bakery: [['Doughnut', 0.35, 'flour', [], 0], ['Cinnamon roll', 0.95, 'flour', [], 1], ['Loaf of bread', 0.9, 'flour', [], 0], ['Apple pie', 4.5, 'apples', [8, 9, 10], 1], ['Pumpkin pie', 4.75, 'eggs', [9, 10, 11], 1], ['Lemon cake', 0.95, 'eggs', [0, 1, 2, 3], 1], ['Strawberry pie', 4.95, 'milk', [4, 5, 6], 1], ['Peach pie', 4.95, 'flour', [6, 7, 8], 1]],
    pizza: [['Cheese pizza', 6.5, 'milk', [], 0], ['Sausage pizza', 7.95, 'beef', [], 0], ['Spaghetti and meatballs', 4.95, 'beef', [], 1], ['Lasagna', 5.75, 'milk', [], 1], ['Chicken Parmesan', 6.25, 'chicken', [], 1], ['Garden pizza', 7.75, 'milk', [5, 6, 7, 8], 0], ['Baked ziti', 5.25, 'milk', [9, 10, 11, 0, 1, 2, 3, 4], 1]]
  };
  // Public employers: roles and how many of each.
  D.PUB = {
    school: { roles: ['principal', 'teacher', 'teacher', 'teacher', 'coach', 'janitor', 'teacher', 'teacher', 'cook'] },
    clinic: { roles: ['doctor', 'nurse', 'receptionist'] },
    police: { roles: ['police chief', 'deputy'] },
    church: { roles: ['pastor', 'secretary'] },
    hall: { roles: ['town clerk', 'road crew', 'road crew', 'animal control officer'] },
    library: { roles: ['librarian'] },
    bank: { roles: ['bank manager', 'teller', 'teller'] },
    paper: { roles: ['editor', 'reporter'] } // (S11-B, R80: the Ledger pays its own two, never the town: ST.townPaid)
  };
  // Who the mill sells to (S22-A, D71). The mill makes paper and boxes. The simulation reads this: add only at the end.
  // [the company (every one invented), what the mill makes for it, the first year it could sign, its last year in business].
  D.MILLCUST = [['Tillbrook Shoes', 'shoe boxes', 1940, 1988], ['Corliss Cereal', 'cereal boxes', 1948, 2006], ['Ardley Soap', 'soap boxes', 1940, 1994], ['Penrow Toys', 'toy boxes', 1950, 2001], ['Marwick Mail Order', 'catalogs and mailing boxes', 1940, 1986],
    ['Hollings Eggs', 'egg cartons', 1945, 2200], ['Sundell Seed', 'seed packets', 1940, 2200], ['Brantley School Supply', 'writing tablets', 1945, 2008], ['Kessing Appliance', 'boxes for stoves and washers', 1950, 1998], ['Olwen Tea', 'tea boxes', 1945, 2200],
    ['Dellwood Frozen Dinners', 'frozen dinner boxes', 1958, 2015], ['Norvane Office Supply', 'file folders', 1955, 2017], ['Truelock Tools', 'boxes for nails and screws', 1940, 2200], ['Fennimore Records', 'record sleeves', 1955, 1989], ['Wexley Candy', 'candy boxes', 1945, 2200],
    ['Quarrick Paint', 'paint cartons', 1945, 2004], ['Lindqvist Dairy', 'milk cartons', 1950, 1999], ['Pellam Pizza', 'pizza boxes', 1974, 2200], ['Starrow Video', 'tape boxes', 1982, 2007], ['Zentry Computers', 'computer boxes', 1985, 2013],
    ['Homeward Pet Food', 'pet food boxes', 1988, 2200], ['Brisbee Coffee', 'coffee cups', 1992, 2200], ['Bexley Medical', 'boxes for bandages', 1970, 2200], ['Parcelhop', 'mailing boxes', 2000, 2200], ['Greenfold', 'boxes made from old boxes', 2007, 2200],
    ['Otterly Meals', 'boxes for mailed dinners', 2013, 2200], ['Moss Hollow Seltzer', 'boxes for cans', 2015, 2200], ['Tansy Home Goods', 'boxes for lamps and dishes', 2008, 2200], ['Aldenbright Batteries', 'battery boxes', 2019, 2200], ['Fernhill Grocers', 'paper bags', 1950, 2200]];
  // The mill's three lines, and the machine each one runs on.
  D.MILLLINE = [['one', 'the cutter'], ['two', 'the press'], ['three', 'the folder']];
  // How each kind of place pays (S20-A, D11): 'w' every Friday (whatever is not here), 'b' every other Friday, 'm' on the last weekday of the month.
  D.PAY = { mill: 'b', bank: 'b', hall: 'b', police: 'b', clinic: 'b', library: 'b', paper: 'b', school: 'm', church: 'm' };
  // Things people care about (S20-B, D89): [how it is named at first, how it is named once it was somebody's ("his father's pocket
  // watch"), what it is worth in 1990 dollars, 1 a pawn shop takes it, 1 a neighbor would buy it, 1 a burglar would carry it off].
  D.THING = {
    bible: ['the family Bible', 'Bible', 30, 0, 0, 0], watch: ['a pocket watch', 'pocket watch', 220, 1, 0, 1], rifle: ['the good rifle', 'rifle', 260, 1, 1, 1], recipe: ['a recipe box', 'recipe box', 10, 0, 0, 0],
    quilt: ['the wedding quilt', 'wedding quilt', 120, 0, 0, 0], chest: ['a cedar chest', 'cedar chest', 140, 0, 1, 0], ring: ['Grandma’s ring', 'ring', 380, 1, 0, 1], clock: ['the mantel clock', 'mantel clock', 160, 1, 1, 0],
    skillet: ['a cast-iron skillet', 'cast-iron skillet', 25, 0, 0, 0], piano: ['the upright piano', 'upright piano', 450, 0, 1, 0], gwatch: ['the retirement watch', 'retirement watch', 200, 1, 0, 1], deer: ['a deer rifle', 'deer rifle', 180, 1, 1, 1]
  };
  D.THINGK = ['bible', 'watch', 'rifle', 'recipe', 'quilt', 'chest', 'ring', 'clock', 'skillet', 'piano']; // (what a home may have from the start, in the order the names were always picked)
  // The rest of an estate sale (S20-B, D93): [code, 1990 dollars, the hobbies that make somebody want it].
  D.ESTATE = [['tools', 90, ['wood', 'engine']], ['table', 60, []], ['bed', 70, []], ['dishes', 15, ['bake']], ['rods', 25, ['fish']], ['mower', 60, ['garden']], ['sewing', 45, ['quilt']], ['books', 8, ['read']], ['chair', 30, []], ['jars', 6, ['garden', 'bake']]];
  // Plans with steps (S23-A, D13, sim18.js). The simulation reads this: the steps of each kind of plan, in order. ('home' only with a
  // husband or wife to talk to, 'quit' only with a job to give notice at.)
  D.PLAN = { shop: ['save', 'home', 'find', 'loan', 'quit', 'open'], house: ['save', 'find', 'loan', 'move'], school: ['apply', 'pay', 'class', 'grad'], seat: ['talk', 'knock', 'file', 'vote'], leave: ['save', 'lead', 'tell', 'go'] };
  // Things lent (S23-A, D23): [what it is ("an extension ladder"), its short name ("ladder"), the days before it is wanted back, what the
  // favor behind it was (o: any good turn, r: a repair, m: a move), the hobby that makes somebody likely to own one ('' for anybody)].
  D.LEND = {
    ladder: ['an extension ladder', 'ladder', 21, 'or', 'wood'], digger: ['a post-hole digger', 'post-hole digger', 21, 'o', 'garden'], saw: ['a circular saw', 'saw', 21, 'or', 'wood'], drill: ['a drill', 'drill', 14, 'or', 'wood'],
    cables: ['a set of jumper cables', 'jumper cables', 7, 'o', 'engine'], sockets: ['a socket set', 'socket set', 21, 'or', 'engine'], tiller: ['a garden tiller', 'tiller', 14, 'o', 'garden'], dolly: ['a hand truck', 'hand truck', 7, 'm', ''],
    pads: ['a stack of moving blankets', 'moving blankets', 14, 'm', ''], roaster: ['a roasting pan', 'roasting pan', 14, 'o', 'bake'], punch: ['a punch bowl', 'punch bowl', 14, 'o', ''], tent: ['a tent', 'tent', 30, 'o', 'fish'],
    cooler: ['a cooler', 'cooler', 14, 'o', 'fish'], book: ['a book', 'book', 60, 'o', 'read'], chairs: ['six folding chairs', 'folding chairs', 14, 'om', ''], cash: ['some money', 'money', 30, 'o', ''], dish: ['a casserole dish', 'casserole dish', 60, '', '']
  };
  D.LENDK = Object.keys(D.LEND);
  // What people want and mostly never say (S23-B, D22, sim18.js p.wn). The simulation reads this. [what it is, 1990 dollars, from what age,
  // to what age, the hobby behind it ('' for anybody), 'f' or 'm' ('' for either), the first year there was one, the last, the kind of shop
  // in town that sells it (else it comes from out of town), 1 for somewhere to go rather than a thing].
  D.WANT = {
    reel: ['a good fishing reel', 35, 12, 99, 'fish', '', 0, 9999, 'hardware', 0], sewing: ['a sewing machine', 190, 18, 99, 'quilt', '', 0, 9999, '', 0], guitar: ['a better guitar', 180, 14, 80, 'guitar', '', 0, 9999, '', 0],
    toolbox: ['a rolling toolbox', 120, 16, 80, 'engine', '', 0, 9999, 'hardware', 0], lathe: ['a wood lathe', 260, 20, 80, 'wood', '', 0, 9999, 'hardware', 0], mixer: ['a stand mixer', 150, 18, 99, 'bake', '', 0, 9999, 'hardware', 0],
    arbor: ['a rose arbor', 60, 25, 99, 'garden', '', 0, 9999, 'hardware', 0], boots: ['a pair of insulated boots', 70, 14, 85, 'hunt', '', 0, 9999, 'feed', 0], bowlball: ['a bowling ball', 70, 14, 80, 'bowl', '', 0, 9999, '', 0],
    cardtable: ['a real card table', 45, 25, 99, 'cards', '', 0, 9999, 'hardware', 0], pianolamp: ['a lamp for the piano', 35, 14, 99, 'piano', '', 0, 9999, '', 0], easel: ['a good easel', 55, 12, 99, 'paint', '', 0, 9999, '', 0], readchair: ['a chair to read in', 160, 25, 99, 'read', '', 0, 9999, 'thrift', 0],
    lake: ['the trip to the lake', 120, 18, 90, '', '', 0, 9999, '', 1], ocean: ['a trip to see the ocean', 400, 35, 85, '', '', 0, 9999, '', 1], hotel: ['a weekend in a hotel', 160, 22, 75, '', '', 0, 9999, '', 1],
    stonering: ['a ring with a real stone', 320, 28, 80, '', 'f', 0, 9999, '', 0], goodwatch: ['a good watch', 140, 20, 80, '', 'm', 0, 9999, '', 0], coat: ['a good winter coat', 90, 18, 99, '', '', 0, 9999, 'thrift', 0], swing: ['a porch swing', 110, 30, 99, '', '', 0, 9999, 'hardware', 0],
    recliner: ['a recliner', 220, 35, 99, '', 'm', 1970, 9999, '', 0], dishwasher: ['a dishwasher', 300, 25, 75, '', 'f', 1968, 2015, '', 0], picture: ['a picture of the whole family in one frame', 20, 40, 99, '', '', 0, 9999, 'pharmacy', 0], robe: ['a warm robe', 30, 55, 99, '', '', 0, 9999, '', 0],
    telescope: ['a telescope', 110, 9, 70, '', '', 0, 9999, '', 0], bike: ['a bike', 89, 5, 12, '', '', 0, 9999, 'hardware', 0], sled: ['a sled', 25, 4, 11, '', '', 0, 9999, 'hardware', 0], mitt: ['a real leather baseball glove', 30, 6, 14, '', '', 0, 9999, 'hardware', 0],
    dollhouse: ['a dollhouse', 45, 4, 9, '', 'f', 0, 9999, '', 0], trains: ['a train set', 60, 4, 11, '', '', 0, 9999, '', 0], crayons: ['the big box of crayons', 5, 3, 8, '', '', 0, 9999, 'pharmacy', 0], walkie: ['a pair of walkie-talkies', 30, 7, 12, '', '', 0, 9999, '', 0],
    stereo: ['a stereo', 120, 13, 22, '', '', 0, 1996, '', 0], headphones: ['good headphones', 60, 12, 24, '', '', 1997, 9999, '', 0], skateboard: ['a skateboard', 40, 9, 17, '', '', 1976, 9999, '', 0], camera: ['a camera', 80, 13, 60, '', '', 0, 2014, 'pharmacy', 0], jacket: ['a jean jacket', 45, 12, 20, '', '', 0, 9999, 'thrift', 0]
  };
  D.WANTK = Object.keys(D.WANT);
  // What people give who don't know: [what, 1990 dollars, from what age it is given, the first year there was one].
  D.WRONGGIFT = [['a sweater one size too small', 28, 0, 0], ['a scented candle', 9, 16, 1985], ['a tie with ducks on it', 14, 16, 0], ['a box of chocolates', 8, 0, 0], ['a coffee mug', 6, 16, 0], ['a book already on the shelf', 12, 10, 0], ['a set of towels', 24, 18, 0], ['an electric knife', 26, 25, 1968],
    ['a gift card', 25, 12, 1999], ['bath salts', 11, 16, 0], ['six pairs of socks', 10, 0, 0], ['a puzzle with a piece missing', 7, 4, 0], ['a clock shaped like a rooster', 19, 18, 0], ['an expensive blender', 60, 20, 0], ['a very nice pen', 45, 14, 0], ['a wallet', 22, 12, 0]];
  D.WAGE = { owner: 2000, 'animal control officer': 2100, 'dog warden': 2100, 'line worker': 2600, machinist: 3100, foreman: 3700, 'office clerk': 2400, cook: 2000, server: 1700, bartender: 1900, cashier: 1700, stocker: 1700, butcher: 2400, clerk: 1800, plumber: 2600, groomer: 1700, vet: 4500, 'vet tech': 1900, roofer: 2300, mechanic: 2600, farmhand: 1900, baker: 1900, 'counter help': 1600, stylist: 1900, driver: 1600, barista: 1600, loader: 1800, 'pharmacy tech': 2500, 'desk clerk': 1700, housekeeper: 1600, principal: 4200, teacher: 3200, coach: 3300, janitor: 2100, doctor: 7000, nurse: 3400, receptionist: 2000, 'police chief': 4000, deputy: 3000, pastor: 2500, secretary: 1900, 'town clerk': 2600, 'road crew': 2500, librarian: 2300, 'bank manager': 4500, teller: 2200, editor: 2600, reporter: 2100, 'summer help': 240 };
  D.COLLEGE = { doctor: 1, teacher: 1, principal: 1, pastor: 1, nurse: 1, 'bank manager': 1, coach: 1, librarian: 1, vet: 1 };

  D.DEATHS_OLD = ['a heart attack', 'cancer', 'a stroke', 'pneumonia', 'heart failure', 'in their sleep'];
  D.DEATHS_YOUNG = ['a car wreck on Route 9', 'a fall', 'a sudden illness', 'a farm accident', 'a wreck on the county road'];
  // What goes around (S16-B, D5): inc days before it shows, len days it lasts, bed days of them spent home in bed; mo the
  // months it can start in, kids: only children catch it, once (a bit in p.cgh). Pneumonia is never caught: it comes after.
  D.CATCH = {
    cold: { w: 'a cold', inc: 2, len: 7, bed: 0, mo: [8, 9, 2, 3] }, flu: { w: 'the flu', inc: 2, len: 8, bed: 6, mo: [11, 0, 1] },
    pox: { w: 'the chickenpox', inc: 13, len: 9, bed: 9, mo: [2, 3, 4], kids: 1 }, measles: { w: 'the measles', inc: 11, len: 10, bed: 10, mo: [2, 3, 4], kids: 2 }, pneu: { w: 'pneumonia', inc: 0, len: 21, bed: 14 }
  };
  D.ILLS = ['cancer', 'a bad heart', 'lung trouble', 'kidney failure'];
  // What people call each spot once it has a history (S11-A, R79): [after a name, the plain hard name with nobody to name].
  D.SPOTNICK = { county: ['Bend', 'Dead Man’s Curve'], creek: ['Bridge', 'the Bad Bridge'], route9: ['Corner', 'Blood Alley'], main: ['Crossing', 'Broken Glass Corner'], pit: ['Hill', 'Dead Man’s Hill'], mill: ['Turn', 'Shift-Change Turn'] };
  // What can carry somebody's name (S11-A, R79): [the kind of lot it is on, what it is, what it is called after].
  D.HONK = { field: ['school', 'the ball field', '{n} Field'], gym: ['school', 'the gym', '{n} Gym'], hole: ['park', 'the swimming hole', 'the {n} Hole'], pavilion: ['park', 'the pavilion in the park', '{n} Pavilion'],
    green: ['park', 'the lawn by the bandstand', '{n} Green'], room: ['library', 'the reading room at the library', 'the {n} Room'], hall: ['hall', 'the big room at the town hall', '{n} Hall'] };
  // Where wrecks happen (I3): [name, key, how much more likely when drunk / at night (9 pm to 5 am) / on ice (Dec to Feb)
  // / with a teenager driving]. The light at Main and Church, once it is up, makes that corner a third as likely.
  D.SPOTS = [['the bend on the county road', 'county', { ice: 1.5, night: 1.3 }], ['the creek bridge', 'creek', { ice: 2 }], ['Route 9 by the feed store', 'route9', { drunk: 1.4 }],
    ['Main and Church', 'main', {}], ['the gravel pit road', 'pit', { night: 1.5, teen: 2 }], ['Mill Rd by the mill gate', 'mill', { shift: 3 }]];
  // Things that only exist from a certain year (I36): job titles [from, the word before], places people commute to.
  D.ROLEFROM = { barista: [1995, 'counter help'], 'animal control officer': [1980, 'dog warden'] };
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
  // Songs by the year they were on the radio, for the song from the year someone turned 16 (ST.lt 'song'). Every one of them
  // is made up: no real song is named anywhere in the town. After the last
  // year there is no song for them (nothing is made up for years still to come).
  D.SONGS = [[1902, 'Nora by the Garden Gate'], [1903, 'The Band Played Till the Rain Came'], [1908, 'Save Me a Seat by Third Base'], [1908, 'Lantern on the Hay Wagon'], [1909, 'Moon Over Miller’s Pond'], [1910, 'Sweetheart, Mind the Step'],
    [1910, 'The Old Grist Mill Waltz'], [1911, 'Professor Tuttle’s Rag'], [1914, 'Nine Long Miles to Maggie'], [1915, 'Button Up Your Coat, Billy'], [1917, 'We’ll Be Back by Harvest'], [1918, 'Leave the Porch Lamp Burning'],
    [1919, 'My Savannah Steamboat Gal'], [1921, 'Haven’t Got a Nickel, Don’t I Look Grand'], [1921, 'Rain on My Straw Hat'], [1922, 'So Long, Trolley Car'], [1923, 'We’re Fresh Out of Pickles'], [1926, 'Hey There, Mister Crow'],
    [1927, 'Look at Lulu Dance'], [1927, 'Muddy Water Moving'], [1928, 'Who Taught You to Kiss Like That?'], [1929, 'Jumping Puddles with You'], [1930, 'Carolina Kitchen Window'], [1931, 'Cousin Moe’s Basement Stomp'],
    [1932, 'Mister, Is There Any Work Today?'], [1933, 'Gray Sky Over Tulsa'], [1935, 'Shoulder to Shoulder on the Dance Floor'], [1936, 'A Pocketful of Buttons'], [1937, 'Stomp, Clap, Holler'], [1939, 'Quarter Past Midnight Swing'],
    [1939, 'Somewhere Past the Water Tower'], [1941, 'The 8:15 to Topeka'], [1941, 'Corporal Jitterbug'], [1942, 'Snow on the Mailbox'], [1942, 'Don’t Dance with the Milkman'], [1944, 'Hitch Your Wagon, Honey'],
    [1945, 'Every Station Between Here and You'], [1945, 'Let’s Stay In, It’s Coming Down'], [1948, 'Gingham and Lace'], [1949, 'Barnaby the Christmas Mule'], [1950, 'Good Night, Loretta'], [1950, 'The Last Waltz in Paducah'],
    [1952, 'Crawfish on the Stove'], [1953, 'You Never Could Lie, Darling'], [1954, 'Jump Till the Jukebox Quits'], [1956, 'Lonesome Motor Court'], [1956, 'Stay Off My New Shoes'], [1957, 'Betty Lou, Pick Up the Phone'],
    [1957, 'My Piano’s on Fire'], [1958, 'Little Donnie Plays Guitar'], [1959, 'Sharkskin Suit'], [1960, 'Do the Hinge'], [1961, 'Don’t You Walk Off Now'], [1962, 'Fool Enough to Call'],
    [1963, 'Say You’ll Go Steady'], [1964, 'She Waved at Me'], [1965, 'Girl in the Yellow Raincoat'], [1965, 'Nothing on the Radio'], [1966, 'Salt Water Summer'], [1967, 'Mind Your Manners, Baby'],
    [1968, 'Cheer Up, Stu'], [1969, 'Riverboat Nellie'], [1970, 'When the Water’s High'], [1971, 'The Day the Station Signed Off'], [1971, 'Gravel Road Back to Mama'], [1972, 'Thirteen Black Cats'],
    [1973, 'Last Call at Eddie’s'], [1974, 'Please, Charlene'], [1975, 'Two-Lane Getaway'], [1975, 'Opera for a Boy in Trouble'], [1977, 'The Desert Motel'], [1977, 'Strut Like You Mean It'],
    [1978, 'Silver Rain on Second Street'], [1979, 'Gulf Coast Sunday'], [1980, 'Down Goes Another'], [1980, 'Punch the Clock Again'], [1981, 'Ricky’s Got a Girl'], [1981, 'Hold On, Harvey'],
    [1983, 'Tell Her It Wasn’t Me'], [1984, 'Leap!'], [1985, 'Run Away with Me, Karen'], [1986, 'Halfway to Payday'], [1987, 'Can’t Stay, Can’t Go'], [1988, 'Blue-Eyed July'],
    [1989, 'Candles and Neon'], [1990, 'Wrong Boots for the Party'], [1991, 'Flannel Shirt Anthem'], [1992, 'My Boot-Scuffed Heart'], [1992, 'I’ll Still Be Yours in Spring'], [1994, 'Cross My Heart, Marie'],
    [1995, 'Window Seat Blues'], [1996, 'The Hip-Shake Song'], [1997, 'The Ship and the Shore'], [1998, 'One Last Slow Dance'], [1999, 'Easy Like August'], [2000, 'Catch Your Breath'],
    [2001, 'Dangling by a Thread, Baby'], [2002, 'Why’d You Get So Strange?'], [2003, 'Shake It Like a Rug'], [2003, 'Dizzy Over You'], [2004, 'Jealous in the Parking Lot'], [2005, 'She Keyed His Truck'],
    [2006, 'The Truth Is in the Dancing'], [2007, 'Share My Raincoat'], [2008, 'Long Live the Drummer'], [2009, 'Tonight Is Ours, Probably'], [2010, 'Down to the Bottom of Us'], [2012, 'Here’s My Number, I Guess'],
    [2013, 'Hitching South to Raleigh'], [2013, 'Clap If You’re Smiling'], [2014, 'Midtown Strut'], [2015, 'Me Again, Calling'], [2017, 'Dancing with Your Shadow'], [2017, 'Slowly, Slowly'],
    [2018, 'Too Far Out to Stand'], [2019, 'Horse in the Back Lot'], [2020, 'Headlights on the Highway'], [2021, 'Passed My Road Test'], [2022, 'Not the Same House'], [2022, 'I’m the Trouble Here'],
    [2023, 'Bought My Own Roses'], [2023, 'What I Did Saturday'], [2023, 'Bit Me Twice'], [2024, 'Double Shot, No Sugar'], [2024, 'Everybody’s at the Tavern'], [2024, 'Sweeter Than That'],
    [2024, 'Two Crows on a Wire'], [2024, 'Lost My Grip on You'], [2025, 'Goodbye with a Grin'], [2025, 'Nothing Fancy'], [2025, 'Twelve Strings']];
  D.COMMUTE = [['the warehouse', 0], ['the plant', 0], ['the hospital', 0], ['the distribution center', 1995], ['a call center', 1990], ['the county garage', 0], ['the feed mill', 0], ['a body shop', 0], ['the parcel depot', 2013]];
  D.ISSUES = {
    stoplight: 'a stoplight at Main and Church', levy: 'the school levy', taxbreak: 'a tax break for the mill', curfew: 'a curfew for teenagers', levee: 'a levee along the creek',
    dollar: 'a permit for a dollar store', park: 'new playground equipment for the park', deputy: 'hiring a second deputy', pool: 'a town swimming pool', sundays: 'Sunday liquor sales',
    bypass: 'a resolution against the highway bypass', sidewalks: 'new sidewalks on Maple St', siren: 'a tornado siren', merge: 'fighting the school merger',
    masks: 'a mask rule in the shops and the town hall', // (S10-C, R73: raised only by the lockdown)
    fireworks: 'paying for the Fourth of July fireworks', leash: 'a leash law', trucks: 'banning mill trucks from Main St', chickens: 'allowing backyard chickens', tower: 'a cell tower by the school', noise: 'a noise rule after 10 pm', taxup: 'raising property taxes', taxdown: 'cutting property taxes',
    eyesore: 'making owners fix up run-down houses', cleanup: 'making the mill clean up the creek',
    buyout: 'buying out the houses the creek keeps flooding', // (S10-A, R72: raised only when houses go under twice in a dozen years)
    keepit: 'fighting to keep what the town is about to lose', // (S10-B, R74: raised only by the county's notice)
    guardrail: 'a guardrail where people keep getting hurt', // (S11-A, R79: raised only once a bad spot has a name; ST.issueW says which)
    honor: 'naming a place for somebody the town lost', // (S11-A, R79: raised only by a death; ST.issueW says who)
    licence: 'renewing the bar’s liquor license', // (S19-B, D70: goes through on its own every May, and comes to a vote only after a bad night there)
    police: 'an outside look at how the police treat people' // (S6-B, R29: raised only after an officer lets too many of the right people off)
  };
  // What the editor of the Ledger writes about what is before the council (S11-B, R80): [for, against, for once more, against once more].
  D.EDTITLE = {
    stoplight: ['A light at Main and Church', 'We know how to stop at a corner', 'The stoplight we keep not building', 'Still no need for a stoplight'],
    levy: ['Pay for the school', 'The school can wait its turn', 'The school is still waiting', 'We said no to the levy once'],
    taxbreak: ['Keep the mill here', 'Who pays when the mill doesn’t', 'The mill won’t ask forever', 'No free ride for the mill'],
    curfew: ['Home by eleven', 'Leave the kids alone', 'It’s late. Do you know where they are?', 'A curfew is still a bad idea'],
    levee: ['Build the levee', 'A wall we can’t afford', 'The creek won’t wait for us', 'The levee costs what it cost last time'],
    dollar: ['Let them open', 'What a dollar store costs', 'Shelves people can afford', 'One more nail for Main St'],
    park: ['Swings for the park', 'The old swings still swing', 'Children don’t stay small', 'The park is fine as it is'],
    deputy: ['One deputy is not enough', 'We don’t need another badge', 'Still one deputy short', 'Another badge, another bill'],
    pool: ['Somewhere to swim', 'We have a creek', 'Another summer with no pool', 'The pool we can’t afford'],
    sundays: ['Sunday is a day like any other', 'Keep one day', 'It is time to drop the Sunday rule', 'Sunday is still Sunday'],
    bypass: ['Don’t drive around us', 'Let the trucks go around', 'If they go around, they’re gone', 'The road is coming either way'],
    sidewalks: ['Somewhere to walk', 'Grass never hurt anybody', 'Walking in the road, again', 'Sidewalks can wait'],
    siren: ['We need to hear it coming', 'Look at the sky', 'The siren we still don’t have', 'A siren is only noise'],
    merge: ['Keep our school', 'Maybe the bus is not so bad', 'They can’t have our school', 'Count the empty desks'],
    masks: ['It is only a mask', 'Let people decide', 'Wear the thing', 'Enough with the masks'],
    fireworks: ['Light the sky', 'Money up in smoke', 'A Fourth worth staying for', 'We can sit on the porch for free'],
    leash: ['Tie up your dog', 'A dog should be a dog', 'Tie up your dog, please', 'Leave the dogs be'],
    trucks: ['Get the trucks off Main', 'Those trucks feed us', 'The trucks are still on Main', 'The mill has to move its lumber'],
    chickens: ['Let them keep hens', 'Roosters and neighbors don’t mix', 'A hen never hurt a town', 'Chickens belong on farms'],
    tower: ['We could use a signal', 'Not beside the school', 'Two bars, on a good day', 'Not there'],
    noise: ['Some of us are asleep', 'A little noise is life', 'It is ten o’clock', 'Buy a fan'],
    taxup: ['The bill comes due', 'Not one more dollar', 'We can pay now or pay later', 'We said not one more dollar'],
    taxdown: ['Give some of it back', 'Keep it for a bad year', 'It is our money', 'The bad year always comes'],
    eyesore: ['Fix your porch', 'A man’s house is his house', 'That porch is still falling down', 'Offer to help instead'],
    cleanup: ['The creek belongs to all of us', 'Mind the hand that feeds us', 'Would you swim in it?', 'Jobs first, then fish'],
    buyout: ['Let them out', 'Nobody has to live by a creek', 'How many times under water?', 'The town can’t buy every wet house'],
    keepit: ['Don’t let them take it', 'Pick our fights', 'They are counting on us to be quiet', 'We have lost this one before'],
    guardrail: ['Put up the guardrail', 'Slow down instead', 'How many more?', 'A rail won’t drive the car for you'],
    honor: ['A name worth keeping', 'Too many signs', 'Say the name', 'We can remember without a sign'],
    licence: ['Leave the bar its license', 'One bad night too many', 'It is still only a bar', 'Dry it out this time'],
    police: ['Someone should look into it', 'Let the police do their job', 'We are still asking', 'Let it go']
  };
  // A second headline for the same question, when the first ran not long ago (S11 review): [for, against].
  D.EDALT = {
    guardrail: ['Fifty feet of steel', 'Watch the road'], honor: ['Put it on a sign', 'Not another sign'], keepit: ['Stand up for this one', 'Save our breath'], buyout: ['A fair price to leave', 'Who pays for the creek?'],
    taxup: ['Somebody has to pay for it', 'Hands off our wallets'], taxdown: ['The town has enough', 'Put it away for winter'], cleanup: ['Clean up the creek', 'Careful what we ask for'], eyesore: ['Paint is cheap', 'Mind your own porch'], trucks: ['Main St is not a truck stop', 'Leave the trucks alone'],
    police: ['We would like some answers', 'Give them a chance'], licence: ['A town needs a barstool', 'Close the taps'], stoplight: ['Red, yellow, green', 'Look both ways'], levy: ['Books cost money', 'Not this year'], taxbreak: ['The mill is asking nicely', 'Everybody else pays'], curfew: ['Nothing good happens at midnight', 'They are only sitting in a parking lot'],
    levee: ['Before the next flood', 'Too much dirt, too much money'], dollar: ['A store is a store', 'Shop where you know the name'], park: ['Give the children a slide', 'Mow it first'], deputy: ['One man can’t be everywhere', 'It’s a quiet town'], pool: ['It was ninety-six degrees', 'Who pays the lifeguard?'],
    sundays: ['Let people buy their groceries', 'The store can rest too'], bypass: ['We live off that road', 'Quiet would be nice'], sidewalks: ['Strollers in the street', 'A path has done us fine'], siren: ['One loud noise a year', 'We have ears'], merge: ['A town needs its school', 'Forty desks and nine children'],
    masks: ['For the ones who are sick', 'It should be up to you'], fireworks: ['One night a year', 'Twelve minutes, and it’s gone'], leash: ['Whose dog is that?', 'He has never bitten anybody'], chickens: ['Fresh eggs next door', 'Five in the morning, every morning'], tower: ['Can you hear me now? No', 'Look what it would stand next to'], noise: ['Turn it down', 'It is only Saturday night']
  };
  // What the town makes of a thing (S10-B, R75): how much it costs someone in the eyes of whoever hears it, before the
  // year (D.ERA shame.*), the listener's own ways and, for the old, the rules of their youth: ST.norm (sim12.js).
  D.SHAME0 = { affair: 18, theft: 14, drinking: 6, pregnant: 8, divorce: 6, gay: 8, jail: 8, fight: 6, debt: 5 };
  // What a house may have from the years (S10-B, R69), one bit each of h.tech: [key, bit, the words, the column of D.ERA].
  D.TECH = [['tv', 1, 'a television', ''], ['color', 2, 'color TV', 'tv'], ['cable', 4, 'cable', 'cable'], ['pc', 8, 'a computer', 'pc'], ['net', 16, 'the internet', 'net'], ['cell', 32, 'cell phones', 'cell'], ['smart', 64, 'smartphones', 'smart'], ['party', 128, 'a party line', 'party']];
  // What the town drives (S20-C, D88): T.V keeps a make as its place in this one list, so a name is changed here and nowhere
  // else. Never reorder it: add at the end.
  D.TRUCKS = ['Ford', 'Chevy', 'Dodge', 'GMC', 'Jeep', 'Buick', 'Olds', 'Plymouth'];
  // The ones that make cars, by their place in the list; everything else is drawn and spoken of as a truck (display only).
  D.CARMK = { 5: 1, 6: 1, 7: 1 };
  // Makes that stopped being made: [the last year, the make that took its place]. A newer one of that make is the other one.
  D.TRUCKEND = { 6: [2004, 5], 7: [2001, 2] };
  // The one thing people know a truck by (T.V mark, or worked out from its number): what comes after "with". {c}: a colour.
  D.VMARK = ['the {c} door', 'the cracked tail light', 'the crumpled fender', 'the crooked bumper', 'the headlight held on with tape', 'the hail dents in the hood', 'the coat hanger for an antenna', 'the empty gun rack', 'the hula girl on the dash', 'the fuzzy dice', 'the hole in the muffler', 'the camper top that leaks', 'the feed store cap on the dash', 'the horn that sticks'];
  // Truck colours (S6-B, R24): a vehicle's col is an index into this list.
  D.COLORS = ['red', 'blue', 'white', 'green', 'black', 'tan', 'gray'];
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
      sunday: [[1966, .1], [2000, .7]], // how likely a shop opens on Sundays (S14-A, D67)
      cheq: [[1966, 1], [1985, 1], [1995, .8], [2005, .4], [2015, .1]], // how much of the shopping is paid by check (S22-B, D79)
      milk: [[1966, 1.4], [1973, 1.45], [1975, 1.55], [1980, 1.5], [1985, 1.13], [1990, 1], [1995, .8], [2000, .69], [2005, .78], [2009, .58], [2010, .71], [2014, .98], [2015, .69], [2020, .68], [2022, .83], [2026, .61]], // what a farm is paid for milk, in the dollars of 1990 (1: $13.68 a hundred pounds; S21-C, D57)
      ins: [[1966, .55], [1980, .68], [1995, .8], [2010, .85], [2026, .7]], // how many houses are insured against a storm (S15-B, D96)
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
      // How the town keeps its animals (S18-A, D52, D59): how many are fixed, dogs on a chain, animals asleep on somebody's bed.
      fix: [[1966, .1], [1980, .25], [1992, .48], [2005, .66], [2026, .8]], tied: [[1966, .5], [1980, .3], [2000, .05], [2015, .02]], bed: [[1966, .05], [1980, .15], [2000, .42], [2015, .6]],
      catin: [[1966, .05], [1980, .15], [1995, .3], [2010, .48], [2026, .6]], // cats kept indoors (S13-C, D49)
      lb: [[1966, 0], [1980, 6], [2000, 22], [2012, 29], [2026, 33]], // pounds the whole country put on since the 1960s (S16-A, D3)
      // How likely a year is to have the chickenpox or the measles go around (S16-B, D5): the shots came in 1963 and 1995.
      pox: [[1995, .5], [2000, .25], [2006, .06], [2016, .03]], measles: [[1962, .4], [1966, .25], [1970, .05], [1989, .05], [1992, .02], [1994, 0]],
      smoke: [[1965, .42], [1970, .37], [1980, .33], [1990, .255], [2000, .23], [2010, .19], [2020, .125], [2026, .11]], // grown-ups who smoke (S16-C, D7)
      leavex: [[1966, 1.6], [1980, 1.5], [1990, 1.7], [2012, 1.6], [2020, 1.15]],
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
  D.SOFT = { pupsgone: 1, shelterend: 1, affair: 1, confront: 1, hardhouse: 1, assault: 1, overdose: 1, cook: 1 };
  // With it off, an affair is a romance everywhere else too (a chip, a tie, a secret's name): W.adult swaps these after
  // the strong words.
  D.SOFTWORDS = [['an affair', 'a romance'], ['affairs', 'romances'], ['affair', 'romance'], ['an overdose', 'the pills'], ['overdoses', 'deaths from pills'], ['overdose', 'pills'], ['meth', 'drugs'], ['guilty of assault', 'guilty after trouble at home'], ['charged with assault', 'charged after trouble at home'], ['assault', 'trouble at home']];
  // S8-A (R40, the owner's wish 11): the kinds that tell of someone under 18 expecting, and what comes after. ST.teenPreg
  // (view.js) says whether an event is one: Roger says nothing about any of them (words.js W.hushRoger), and none of the
  // words in D.SEXW may stand in a line naming anyone under 18 (tests/screens.js draws them all and checks).
  // S8-C (R44): where the missing are found, by why they were missing; nicknames for the one who found them; and what an
  // older driver bumps into.
  D.FOUNDAT = {
    wander: ['asleep in a culvert by the mill road', 'sitting on the church steps, waiting for the doors to open', 'at the old house on the edge of town, trying the door', 'in a barn off the county road, wrapped in a feed sack', 'on a bench at the bus stop in a nightshirt, with a packed bag', 'walking the railroad tracks in slippers', 'in a parked car behind the bank, waiting for a passenger', 'by the creek, talking to someone who wasn’t there'],
    child: ['asleep in a hayloft with the barn cat', 'under the creek bridge, building a dam', 'in the back of a parked pickup, fast asleep', 'up a tree by the ballfield, too scared to come down', 'under the bleachers with somebody else’s puppy', 'in a storm drain, singing to keep the dark off', 'in the third row of the corn, sound asleep', 'in a culvert by the county road, after a lost ball'],
    hunt: ['in the bottom of a ravine with a bad ankle, blowing a whistle', 'two miles past the county line, walking the wrong way', 'under a pine with a small fire going and a sore ankle', 'up a tree stand with a broken ladder, hoarse from yelling', 'in an old line shack, out of the wind, boiling creek water', 'on the wrong side of the creek, wet to the waist', 'following a fence line in the dark, sure it was the road']
  };
  // The kind of place each of those is (the story's place): '' is nowhere on the Map.
  D.FOUNDLOT = {
    wander: ['', 'church', '', 'farm', '', '', 'bank', ''],
    child: ['farm', '', '', 'park', 'park', '', 'farm', 'farm'],
    hunt: ['', '', '', '', '', '', '']
  };
  D.FOUNDNK = ['Bloodhound', 'Lantern', 'Tracker', 'Hound Dog', 'Flashlight'];
  D.OLDFENDER = ['the mailbox at the post office', 'the front of the diner, in the wrong gear', 'the bank’s flower bed', 'the parking meter on Main St', 'the garage door'];
  D.TEENPREG = { expecting: 1, toldparents: 1, leftschool: 1, adoptedout: 1, grandmaraised: 1, boyleft: 1, engaged: 1 };
  D.SEXW = ['sex', 'sexy', 'sexual', 'sexually', 'slept with', 'sleep with', 'sleeping with', 'sleeps with', 'slept together', 'sleeping together', 'in bed with', 'went to bed', 'made love', 'making love', 'lover', 'lovers', 'naked', 'undressed', 'nude', 'virgin', 'virginity', 'condom', 'hooked up', 'hooking up', 'fooling around', 'fooled around', 'made out', 'making out', 'one-night stand', 'seduced', 'seduce', 'intimate', 'knocked up', 'back seat', 'in trouble with a boy', 'slut', 'whore'];
  // The rules of a bar (S19-C, D66, sim16.js): [as a sentence goes on, as it is chalked up]. {a} and {b}: two of its people.
  D.BARRULES = { pol: ['no politics at the bar', 'No politics at the bar'], keys: ['keys go in the jar, and somebody drives you home', 'Keys go in the jar'], cut: ['three drinks, then coffee', 'Three drinks, then coffee'], out: ['throw a punch and you’re out for a month', 'Throw a punch, out for a month'], ends: ['{a} and {b} sit at opposite ends', '{a} and {b} sit at opposite ends'], book: ['nobody new on the book', 'Nobody new on the book'], /* (after a robbery, on any shop: S22-B) */ buzz: ['the door is locked, and you ring the buzzer', 'A buzzer on the door'], alone: ['nobody closes alone', 'Nobody closes alone'] };
  // Who does what in a house (S21-A, D87, sim17.js), in the order of h.ch: [the job as a phrase, "has done ...", the youngest who can].
  D.CHORES = [['the cooking', 'done the cooking', 18], ['the dishes', 'done the dishes', 12], ['the laundry', 'done the laundry', 15], ['the yard', 'kept up the yard', 12], ['the bills', 'paid the bills', 18], ['the animals', 'fed the animals', 10], ['looking after {n}', 'looked after {n}', 18]];
  // Family dishes (S21-A, D86): [the dish, how much a table that eats it every week puts on or keeps off, in pounds].
  D.DISHES = [['chili', 2], ['meatloaf', 3], ['pot roast', 3], ['chicken and dumplings', 5], ['fried chicken', 6], ['potato salad', 3], ['venison stew', -2], ['vegetable soup', -5], ['baked beans', -1], ['split pea soup', -4], ['macaroni and cheese', 6], ['stuffed peppers', -3], ['pork chops', 1], ['cabbage rolls', -2], ['tuna casserole', 1], ['goulash', 1], ['lima bean soup', -5], ['salmon patties', -3], ['biscuits and gravy', 6], ['corn chowder', 2], ['chicken noodle soup', -5], ['roast chicken', -2], ['green bean casserole', 1], ['beef stew', -1], ['peach cobbler', 5], ['ham and bean soup', -3], ['skillet potatoes', 2], ['baked trout', -5]];
  // What people call the big buck nobody can get (S21-B, D58). T.buck keeps the place in this list: only ever add at the end.
  D.BUCKN = ['Old Crooked', 'the Ghost', 'Old Split Ear', 'the Mayor', 'Grandpa', 'Old Moses', 'the Judge', 'Lightning', 'Old Three Legs', 'the Professor', 'the Acrobat', 'the Bishop', 'Old Smoky', 'Crowbar'];
  D.AFTERDEATH = { learneddish: 1, /* whose dish it was (S21-A) */ handmedown: 1, /* whose truck it was (S20-C) */ estatesale: 1, /* whose things they were (S20-B) */ lastpayment: 1, /* who it was bought from (S19-C) */ tornout: 1, leftstore: 1, tabcalled: 1, /* what they owed at the store (S19-A) */ towndog: 1, towndogdied: 1, barking: 1, /* whose animal it was (S18-C) */ nevertold: 1, /* what they never got to say, or to hear (S17-C) */ litter: 1, pupto: 1, rehomed: 1, walkedback: 1, vetbill: 1, lostdog: 1, founddog: 1, /* an animal’s story names whoever had it (S18-A) */ predcheck: 1, /* what somebody said once, looked up after they are gone (S17-B) */ toolate: 1, closedfor: 1, notthesame: 1, saidorder: 1, pet: 1, pining: 1, putdown: 1, diedold: 1, named: 1, honored: 1, lastwitness: 1, // (S11-A: a bend, a ball field, the last who saw it)
    adopted: 1, bench: 1, memorial: 1, // (S10-A: a name on a bench, a name on the stone)
    funeral: 1, // the burial, a few days after
    will: 1, inherit: 1, heirloom: 1, homeplace: 1, // what they leave behind
    brokeword: 1, // a promise made to them, broken after they are gone
    birth: 1, // a father who died before his baby was born
    confess: 1, // the true culprit clears a wrongly convicted man who has since died
    moment: 'grave', // an hour at their grave
    anniv: 1, // up to their grave on the day they died, a year or more later (S2-B)
    emptychair: 1, firstholiday: 1, // missed at the family table the Thanksgiving after (S5-A)
    fostered: 1, // children taken in after a death (S8-A)
    revealed: 1, // whose child, told after the father or the mother is gone (S8-A)
    skipped: 1 // the one who stayed away from their funeral (S7-C)
  };
  // The calendar (S5-D, Y11; sim8.js ST.wedDay and ST.cal). Written from memory while the sources could not be reached,
  // like the yardstick (src/yard.js); to be checked against them.
  // Weddings by month (Jan..Dec, weights): NCHS, Vital Statistics of the United States vol. III (Marriage and Divorce),
  // marriages by month, the 1960s, 1990 and 2010 tables; June-October about half in the 1960s, three in five by the 2010s.
  D.WEDMO = Object.assign([[1960, { w: [5.6, 5.9, 5.7, 7.4, 8.0, 13.0, 8.6, 10.4, 8.6, 8.1, 7.4, 7.6] }], [1990, { w: [4.2, 6.4, 6.3, 7.2, 9.8, 12.1, 10.6, 11.6, 9.9, 9.2, 6.4, 6.3] }], [2010, { w: [3.6, 5.2, 5.4, 6.8, 9.6, 13.0, 10.4, 11.6, 12.2, 12.6, 5.4, 4.2] }]], { after: { w: 'hold' } });
  // Weddings by weekday (Sunday..Saturday): the same volume's day-of-week tables; Saturday about 0.78, Friday 0.12,
  // Sunday 0.05, the other four days 0.05 together. The same in every year (hold).
  D.WEDDOW = [0.05, 0.0125, 0.0125, 0.0125, 0.0125, 0.12, 0.78];
  // Conceptions by month (Jan..Dec, mean exactly 1): NCHS births by month (Vital Statistics, natality; births peak in
  // July to September, at about 1.05 of an average month, and are fewest in February to April), moved back nine months.
  D.CONMO = [1.00, 0.97, 1.00, 0.97, 0.95, 0.98, 0.96, 0.99, 1.00, 1.05, 1.07, 1.06];
  // Deaths of people 60 and over by month (Jan..Dec, mean exactly 1): NCHS deaths by month (Vital Statistics,
  // mortality); January about 1.15, August about 0.90.
  D.DMO = [1.16, 1.10, 1.07, 0.97, 0.94, 0.91, 0.91, 0.90, 0.91, 0.98, 1.05, 1.10];
  // S8-B (D42): what sweeps the school, [from, to, what every kid is doing, its short name, a word or a thing].
  D.CRAZES = [
    [1900, 1974, 'playing marbles', 'marbles'], [1957, 1972, 'swinging a hula hoop', 'hula hoops'], [1960, 1966, 'doing the twist', 'the twist'], [1964, 1970, 'trying to grow a mop-top haircut', 'mop-top haircuts'],
    [1966, 1978, 'folding paper footballs', 'paper footballs'], [1968, 1975, 'clacking those glass balls on a string', 'clackers'], [1973, 1983, 'trading baseball cards at recess', 'baseball cards'], [1975, 1977, 'carrying a pet rock', 'pet rocks'],
    [1974, 1982, 'calling everything “dynamite”', '“dynamite”'], [1978, 1984, 'wearing roller skates everywhere', 'roller skates'], [1980, 1984, 'twisting one of those puzzle cubes', 'puzzle cubes'], [1983, 1987, 'practicing the moonwalk in the hall', 'the moonwalk'],
    [1983, 1990, 'wearing friendship pins on their shoes', 'friendship pins'], [1986, 1992, 'snapping slap bracelets', 'slap bracelets'], [1989, 1993, 'ending every sentence with “not”', '“not”'], [1993, 1997, 'trading pogs', 'pogs'],
    [1995, 1998, 'doing the same line dance at every party', 'the line dance'], [1996, 2000, 'keeping a pocket pet alive', 'pocket pets'], [1998, 2003, 'trading monster cards', 'monster cards'], [1998, 2004, 'throwing a yo-yo', 'yo-yos'],
    [2003, 2008, 'wearing rubber wristbands', 'rubber wristbands'], [2005, 2012, 'dueling with pencils', 'pencil fighting'], [2008, 2011, 'trading rubber bands shaped like animals', 'animal bands'], [2010, 2014, 'planking on everything', 'planking'],
    [2013, 2016, 'making rubber band bracelets', 'loom bracelets'], [2014, 2018, 'flipping water bottles', 'bottle flipping'], [2017, 2018, 'spinning a fidget spinner', 'fidget spinners'], [2016, 2024, 'making slime', 'slime'],
    [2018, 2028, 'doing the same dance into a phone', 'the phone dance'], [2023, 2040, 'trading stickers', 'stickers'], [2027, 2060, 'playing marbles again', 'marbles'], [2029, 9999, 'folding paper footballs', 'paper footballs'], [2031, 9999, 'throwing a yo-yo', 'yo-yos']];
  // What a kid said when something was good, by the year they turned sixteen ([from, to, words]); it stays with them.
  D.SLANG = [[0, 1939, ['swell', 'the bee’s knees', 'keen']], [1940, 1952, ['swell', 'neato', 'solid']], [1953, 1963, ['neat', 'the most', 'boss']], [1964, 1972, ['groovy', 'far out', 'outta sight']], [1973, 1980, ['far out', 'dynamite', 'right on']],
    [1981, 1988, ['rad', 'gnarly', 'totally awesome']], [1989, 1995, ['da bomb', 'all that', 'phat']], [1996, 2003, ['da bomb', 'off the hook', 'tight']], [2004, 2011, ['sick', 'epic', 'beast']], [2012, 2018, ['lit', 'on fleek', 'goals']], [2019, 2030, ['fire', 'bussin', 'a vibe']], [2031, 9999, ['fire', 'prime', 'a whole vibe']]];
  // S8-B (R37): where someone who moved away writes home from, and what goes in a letter with no news in it.
  D.FARTOWN = ['Tulsa', 'Dayton', 'Wichita', 'Fresno', 'Fort Wayne', 'Omaha', 'Lubbock', 'Duluth', 'Reno', 'Knoxville', 'Toledo', 'Spokane', 'Amarillo', 'Akron', 'Mobile', 'Sioux Falls', 'Baton Rouge', 'Peoria', 'Boise', 'Macon'];
  D.FARJOB = ['driving a delivery route', 'at a tire plant', 'in an insurance office', 'at the airport', 'roofing houses', 'in a hospital laundry', 'at a big hotel', 'selling cars', 'on a rail crew', 'in a warehouse', 'at the phone company', 'keeping books for a dentist'];
  D.LETTER = ['the car died and the job is fine', 'it rained all month', 'the neighbor plays the trumpet, badly', 'work is work', 'nobody there can make a pie', 'the rent went up again', 'a tooth came out and the dentist cost a week’s pay', 'the apartment has a view of another apartment',
    'the bus is always late', 'there is a new couch, and it does not fit the stairs', 'a stray cat has moved in and will not discuss it', 'the landlord fixed the heat, finally', 'nobody there waves from the car',
    'the ceiling leaks, but only over the bathtub', 'the work friends bowl on Tuesdays', 'the grocery there has a whole aisle of pickles', 'the neighbors got a drum set', 'the tomatoes on the balcony came up, all three of them',
    'a cold went around the whole building', 'the traffic is worse than the pictures', 'there is a park down the street, with ducks', 'the kitchen got painted yellow, and it was a mistake', 'the church there has folding chairs',
    'somebody at work comes from two counties over and knows the creek', 'the corner diner is no good, but the pie is close', 'the window sticks and the fan is loud', 'it’s been a long month, and the next one looks better', 'the winter coat finally gave out',
    'the washing machine walks across the floor by itself', 'the street has a parade nobody can explain', 'the boss is all right, once you get used to the whistle', 'nothing is new, and that’s good news'];
  // S8-B (R39): the crowds at school, how people say them.
  D.CROWDS = { farm: 'the farm kids', jocks: 'the jocks', band: 'the band kids', smokers: 'the smokers', church: 'the church kids' };
  // Days the whole country stopped: [year, month (0-11), day, hour, key].
  D.WORLDDAYS = [[1969, 6, 20, 21, 'moon'], [1974, 7, 8, 21, 'nixon'], [1986, 0, 28, 11, 'shuttle'], [2001, 8, 11, 8, 'towers'], [2020, 2, 13, 18, 'lockdown']];
  // What people say years later about two of them (S10-A, R70): the first line is how it was. The towers are never a tall tale.
  D.WLORE = {
    moon: ['Every television in town was on that night, and the streets were empty.', 'People stood out in the yard after, looking up, and nobody said a word for an hour.', 'They say old Pastor Finch waved at it, and swore till he died that somebody waved back.'],
    towers: ['It was the clearest blue morning, and by noon there was nobody on Main St.', 'The church never locked its doors that week, day or night.', 'There was a flag on every porch in town by Friday. The hardware store gave them away.']
  };
  // What an old creek bed shows in a dry year when there is no crime to help with (S10-A, R72, 'creeklow').
  D.CREEKLOW = ['the pilings of the old footbridge, that nobody under sixty had ever seen', 'the front half of a 1930s Ford, with a tree growing through it', 'the old millstone, right where the grandfathers said it was', 'a row of stepping stones somebody laid before there was a town', 'four bowling balls and a church bell clapper', 'the iron gate from the first schoolhouse'];
  // Why people move (S10-D, Y9): every text a leaving or a coming is written with, and its reason: wk work, fm family, hs
  // houses, sp a split, ol old age, mn money, tr trouble, sc school, sv the service, ot other. Read through ST.moveWhy (sim5.js). A new
  // leaving path must add its text here (check.js looks for every one).
  D.MOVEWHY = {
    'to find work': 'wk', 'the city': 'wk', 'a job elsewhere': 'wk', 'after losing the farm': 'wk', hire: 'wk', plant: 'wk', remote: 'wk',
    'to be near family': 'fm', 'to look after family': 'fm', 'after the funeral': 'fm', home: 'fm', 'to her sister’s': 'fm', 'to his sister’s': 'fm', 'to ride it out': 'fm', 'after a death': 'fm',
    'after losing a job': 'wk', 'after the reunion': 'fm', 'from Milford': 'fm', kin: 'fm', wife: 'fm', follow: 'fm', road: 'fm',
    'nowhere to live': 'hs', 'after losing the house': 'hs', cheap: 'hs',
    'after the divorce': 'sp', separated: 'sp', 'to try again': 'sp',
    'Pleasant View in Milford': 'ol', retire: 'ol',
    'gone after jail': 'tr', 'ran to Canada': 'tr', 'ran off to Milford': 'tr', 'left town': 'tr', 'a fresh start': 'mn',
    college: 'sc', 'after college': 'sc', enlisted: 'sv', drafted: 'sv', 'after the service': 'sv', orphaned: 'ot'
  };
  D.MOVERS = ['wk', 'fm', 'hs', 'sp', 'ol', 'mn', 'tr', 'sc', 'sv', 'ot'];
  // Ordinary things and what they cost in 1990 dollars (S10-A, D34): ST.cash and ST.cents turn them into any year's money.
  // [the thing, its price, how someone says they paid it].
  D.PRICES = [['a cup of coffee', 0.75, 'for this same cup'], ['a haircut', 8, 'and he gave you a lollipop'], ['a loaf of bread', 0.7, 'and it was still warm'], ['a movie', 4.2, 'and sat through it twice'], ['a dozen eggs', 1, 'and they were bigger'], ['a pair of work boots', 48, 'and they lasted ten years'], ['a candy bar', 0.45, 'and it was twice the size'], ['a plate of eggs', 3, 'with the toast and the coffee'], ['a gallon of milk', 2.1, 'and they brought it to the door']];
  // ---------- each place has its own talk (S12-B, D32) ----------
  // The simulation reads these three (sim14.js ST.placeTopics, ST.openAt). Any change here changes towns: raise ST.SIM.
  // What an event is talked about as, by its kind. Only these are ever a place's topic of the week: things people can see
  // or read in the Ledger, never what somebody keeps at home.
  D.TALKSUB = {};
  {
    const sub = {
      sport: 'title gtitle titlerun season gteam gseason rivalry injured champion offer coachfired buck bigbuck firstdeer countyrace llseason',
      council: 'vote election announce countyrace budget cuts cutback serviceloss petition recall bypassprop bypassbuilt named honored newstreet staked repaved boughtout pancake jubilee capsule',
      work: 'lostcustomer newcustomer layoffs millnotice millclosed millreopen millreprieve shortweeks fullweeks strike unionvote nplant nplantopen millshift recession recovery promoted retired lastshift passedover walkedoff opened closed tookover handover lastpayment expand dollaropen sideshop farmback fired',
      money: 'badcheque tornout boughthome builthome sold foreclosed evicted boughtrent farmauction auction farmsold landsold herdsick herdsale gasprices bankbought pricewar chainbuy bigbox soldtruck benefit fundraiser estatesale',
      death: 'death funeral lastwitness',
      health: 'board crash hurt fell wander search found millaccident',
      split: 'divorce separated breakup calledoff reunited',
      date: 'dating engaged',
      wed: 'wedding engaged wedanniv',
      family: 'birth adoption returned cameback left arrived graduated reunion movedin fairqueen homeplace fair towndog towndogdied',
      trouble: 'fight burglary robbery charged verdict jailed released dui feud tablefight argue dogbite rooster barking henskilled claim outburst fire spotted fender truckclip',
      weather: 'frost flood recordwx outage blizzard heatwave drought tornado snowday icestorm fishkill wellsdry creeklow dryend'
    };
    // (An engagement is news for the salon and for the bar; a county race is politics first.)
    for (const s in sub) sub[s].split(' ').forEach((k) => { (D.TALKSUB[k] || (D.TALKSUB[k] = [])).push(s); });
  }
  // How each place talks. open: how freely people talk there (what a story's chance of being passed on is multiplied by);
  // like: what they like to talk about; at: another mood on one weekday (d) or at one hour of the clock (h); ever: what
  // they talk about any week of the year (D.EVER). The salon cuts everyone's hair, so it is the barbershop too, but on
  // Thursday it is the women's morning. '' is every other public place.
  D.PTALK = {
    salon: { open: 1.4, like: { sport: 1, council: 0.9, split: 1 }, at: [{ d: 4, open: 1.5, like: { family: 1, health: 1, wed: 1.2, split: 0.6 } }], ever: ['hair', 'team', 'recipe'] },
    diner: { open: 1.4, like: { council: 0.7, money: 0.8, work: 0.7, family: 0.5, trouble: 0.6 }, at: [{ h: 8, open: 1.5, like: { weather: 1, money: 1, work: 1, death: 1 } }], ever: ['prices', 'knees', 'pie'] },
    bar: { open: 1.2, like: { work: 0.9, sport: 0.8, trouble: 0.7 }, at: [{ h: 19, open: 1.5, like: { trouble: 1.2, work: 1, date: 1.1, split: 0.9 } }], ever: ['fish', 'truck', 'boss'] },
    hall: { open: 0.9, like: { council: 1.2, death: 0.8, weather: 0.8 }, ever: ['mail', 'prices'] },
    park: { open: 0.6, like: { sport: 1.2, family: 1 }, ever: ['team', 'kids', 'fish'] },
    school: { open: 0.6, like: { sport: 1.1, family: 0.8 }, ever: ['team', 'kids'] },
    grocery: { open: 0.9, like: { family: 0.9, money: 0.9, health: 0.7, wed: 0.7 }, ever: ['prices', 'recipe', 'kids'] },
    dollar: { open: 0.7, like: { money: 1, work: 0.7 }, ever: ['prices'] },
    pharmacy: { open: 0.8, like: { health: 1.2, death: 0.6 }, ever: ['knees', 'prices'] },
    clinic: { open: 0.6, like: { health: 1, family: 0.8 }, ever: ['knees', 'kids'] },
    hardware: { open: 0.9, like: { money: 0.8, weather: 0.9, trouble: 0.6 }, ever: ['fix', 'truck'] },
    garage: { open: 0.9, like: { sport: 0.9, work: 0.8, trouble: 0.8 }, ever: ['truck', 'team'] },
    trades: { open: 0.8, like: { money: 0.8, weather: 0.9 }, ever: ['fix', 'prices'] },
    groomer: { open: 1, like: { family: 0.9, weather: 0.7 }, ever: ['prices', 'kids'] },
    vet: { open: 1, like: { family: 0.9, loss: 0.6 }, ever: ['prices', 'kids'] },
    feed: { open: 0.9, like: { weather: 1.2, money: 0.9 }, ever: ['garden', 'fix'] },
    church: { open: 0.7, like: { death: 1, family: 1, wed: 1, health: 0.9 }, ever: ['supper', 'kids'] },
    cemetery: { open: 0.5, like: { death: 1 }, ever: [] },
    mill: { open: 0.6, like: { work: 1.3, sport: 0.8 }, ever: ['boss', 'truck', 'fish'] },
    farm: { open: 0.6, like: { weather: 1.2, money: 1 }, ever: ['garden', 'fix'] },
    bakery: { open: 1, like: { family: 1, wed: 1.1 }, ever: ['pie', 'recipe'] },
    cafe: { open: 1.3, like: { family: 0.9, council: 0.9, date: 0.7 }, ever: ['prices', 'pie'] },
    pizza: { open: 0.9, like: { sport: 1.1, date: 0.8 }, ever: ['team', 'kids'] },
    alley: { open: 1, like: { sport: 1, work: 0.8, date: 0.7 }, ever: ['team', 'boss'] },
    library: { open: 0.5, like: { council: 0.8, family: 0.8 }, ever: ['kids', 'recipe'] },
    bank: { open: 0.6, like: { money: 1.3 }, ever: ['prices'] },
    '': { open: 0.7, like: { council: 0.6, family: 0.6, weather: 0.6, work: 0.6 }, ever: ['prices', 'garden'] }
  };
  // What a place talks about any week: n in a sentence ("the price of everything"), mo the months it is talked about.
  D.EVER = {
    prices: { n: 'the price of everything' }, knees: { n: 'knees and backs' }, pie: { n: 'pie' }, hair: { n: 'hair' }, recipe: { n: 'recipes' },
    team: { n: 'the high school team', mo: [8, 9, 10, 11, 0, 1], school: 1 }, kids: { n: 'other people’s kids' }, fish: { n: 'fishing', mo: [3, 4, 5, 6, 7, 8, 9] }, truck: { n: 'trucks' },
    boss: { n: 'the boss' }, mail: { n: 'the mail' }, fix: { n: 'how to fix it' }, garden: { n: 'gardens', mo: [2, 3, 4, 5, 6, 7, 8] }, supper: { n: 'who’s bringing what to supper' }
  };

  // Half a sentence, and what somebody nosy makes of it (S12-C, D33, sim14.js): what the private talk was really about (an
  // open question, a worry or a secret, by its code) and the stories it sounded like, the first that isn't true is told.
  D.MISHEAR = {
    ill: ['pregnant', 'health', 'debt'], sick: ['pregnant', 'health', 'debt'], health: ['pregnant', 'drinking', 'debt'], baby: ['health', 'affair', 'debt'],
    job: ['debt', 'drinking'], work: ['debt', 'drinking'], layoff: ['debt', 'health'], staff: ['debt', 'drinking'], bank: ['debt', 'theft'], money: ['theft', 'health'], shop: ['debt', 'theft'], mortgage: ['debt'], bills: ['debt'], debt: ['theft', 'health'],
    court: ['theft', 'drinking'], marriage: ['affair', 'drinking'], alone: ['affair', 'drinking'], grief: ['affair', 'drinking', 'health'], strain: ['drinking', 'affair', 'debt'], child: ['debt', 'health'], parent: ['health', 'debt'],
    affair: ['pregnant', 'health', 'debt'], gay: ['health', 'debt'], pregnant: ['health', 'affair'], theft: ['debt', 'drinking'], pills: ['health', 'drinking'], drinking: ['health', 'debt'], low: ['health', 'drinking'], guilt: ['theft', 'affair'], past: ['theft', 'debt'], hard: ['affair', 'drinking'],
    '': ['affair', 'debt', 'health', 'drinking']
  };

  // ---------- reasons behind a feeling (S17-A, D19) ----------
  // For the kinds that can be a reason somebody feels the way they do about somebody else: [how many years it lasts (0: it
  // never fades), 1 a good one or -1 a bad one, who in the event holds it (0 the first, 1 the second, -1 both)]. words,
  // insult: the two sides of an argument that got personal; clash: the last thing two people argued about (sim14.js p.rf).
  D.FADE = {
    betrayed: [0, -1, 0], evicted: [0, -1, 0], killing: [0, -1, -1], confront: [0, -1, 0], confess: [0, -1, 1], words: [0.5, -1, -1], insult: [2, -1, -1], clash: [8, -1, -1],
    argue: [0.5, -1, -1], fight: [8, -1, -1], feud: [25, -1, -1], tablefight: [4, -1, -1], slander: [6, -1, 0], unpaid: [10, -1, 0], brokeword: [8, -1, 1], passedover: [6, -1, 0], dogbite: [4, -1, 1], rooster: [1, -1, 1], barking: [2, -1, 0], henskilled: [5, -1, 1], claim: [3, -1, 1], tabcalled: [8, -1, 0], onbook: [6, 1, 0],
    masksfight: [4, -1, -1], divorce: [15, -1, -1], plowedlast: [3, -1, 0], accused: [6, -1, 0], breakup: [2, -1, -1],
    favor: [1, 1, 1], help: [3, 1, 1], welcomed: [5, 1, 1], confided: [6, 1, 0], covered: [8, 1, 1], rescue: [0, 1, 1], sponsor: [12, 1, 0], peace: [8, 1, -1], wedding: [0, 1, -1], checked: [10, 1, 1], reunited: [10, 1, -1],
    cameback: [10, 1, 0], defend: [5, 1, 1], walkfriends: [6, 1, -1], casserole: [2, 1, 1], soup: [1, 1, 1], repaid: [3, 1, 0], meals: [5, 1, 0], caring: [10, 1, 0], worldpeace: [8, 1, -1]
  };
  // ---------- running jokes (S17-A, D40) ----------
  // A harmless slip on a day with a crowd: D.SLIPS, by the kind of day, [the chance, what they did]. D.SLIPW, by what they
  // did: [told ({his}, {he}), what the saying is used for, how somebody says it ({n}: the name)].
  D.SLIPS = { fair: [0.16, 'pie'], opener: [0.14, 'decoy'], pancake: [0.15, 'batter'], cantata: [0.15, 'early'], wedding: [0.08, 'cake'], vote: [0.08, 'snore'], snowday: [0.12, 'creek'] };
  D.SLIPW = {
    pie: ['dropped {his} pie at the fair, right in front of the judges', 'dropping something with everybody watching', 'Two hands on that. Don’t pull a {n}.'],
    decoy: ['shot a decoy on opening day and was halfway to it before anybody could stop laughing', 'being sure of yourself, and wrong', 'Look twice. Don’t pull a {n}.'],
    batter: ['sat down in the bowl of batter at the pancake breakfast', 'sitting down without looking', 'Look before you sit. You’ll pull a {n}.'],
    early: ['came in a whole line early at the Christmas cantata, alone, and loud', 'speaking up too soon', 'Wait for it. Don’t pull a {n}.'],
    cake: ['backed into the table with the wedding cake on it', 'backing into things', 'Watch behind you. You’ll pull a {n}.'],
    snore: ['fell asleep at the council meeting and snored through the vote', 'nodding off in public', 'Stay awake. Don’t pull a {n}.'],
    creek: ['slid the truck into the creek at two miles an hour, with half the town watching from the bridge', 'getting stuck somewhere silly', 'Go slow. Don’t pull a {n}.']
  };
  // ---------- words that stick (S17-B, D28) ----------
  // What people are quoted on (T.qt, sim14.js), by a code. s0 to s8: what was said when an argument got personal, in the
  // words it was said in (D.SAID, by x.sd; close.js Z.ladder says the same line). r: what a coworker says of somebody on
  // the last day ({0}: the first name). yes and no: a candidate's word on a council question ({0}). The rest are
  // predictions, checked on a day of their own; the coach has a few ways to say his (picked by the line's third field).
  D.QUOTE = {
    s0: 'You’re a drunk, same as your father.', s1: 'You were never really one of us.', s2: 'The wrong one came home.', s3: 'You only got where you are on your family’s name.', s4: 'You’re going to die alone in that house.', s5: 'Your kids run wild, and everybody knows it.', s6: 'You want to talk about twenty years ago? Let’s talk about it.', s7: 'You never did an honest day’s work in your life.', s8: 'You stay away from my family.',
    r0: 'Everything I know about this job, {0} showed me.', r1: 'You could set your watch by {0}.', r2: '{0} never left a job half done. Not once.', r3: 'If {0} said it was fixed, it was fixed.', r4: 'I never once heard {0} complain.',
    yes: 'I’ll vote for {0}. You have my word.', no: 'You will never see me vote for {0}.',
    grand: 'My grandkids will be able to work in that mill.', outlast: 'That mill will outlast me.', gone: 'That mill won’t be open in five years.', ten: 'This place will still be here in ten years.', team: ['We’re going to win it all next year.', 'Next year is our year. Write that down.', 'With who we’ve got coming back, nobody is going to touch us next year.', 'Next year that trophy is coming home with us.', 'I’ll shave my head if we don’t win it all next year.']
  };
  // Who is right about a prediction: [years until it is checked, 1 when still open then makes it come true].
  D.PREDK = { grand: [30, 1], outlast: [0, 1], gone: [5, 0], ten: [10, 1], team: [1, 1] };
  // ---------- everyone talks like themselves (S12-B, D26) ----------
  // Display only (close.js Z.voice). say: the saying a person comes back to, [words, 0 it opens a line or 1 it closes one],
  // by when they were born; a child may take a parent's. call: what they call people.
  D.VOICE = {
    say: [['I’ll tell you what', 0], ['Here’s the thing', 0], ['The way I see it', 0], ['If you ask me', 0], ['Let me tell you', 0], ['Truth is', 0], ['I have to say', 0], ['I swear', 0], ['I’m telling you', 0], ['To be fair', 0],
      ['Go figure.', 1], ['It is what it is.', 1], ['That’s life.', 1], ['That’s how it goes.', 1], ['What can you do?', 1], ['Funny how that works.', 1], ['Not that anybody asked me.', 1], ['Don’t quote me on that.', 1], ['And that’s that.', 1], ['I’m just saying.', 1]],
    old: [['Believe you me', 0], ['I’ll say this much', 0], ['Between you and me and the fence post', 0], ['Wouldn’t you know it.', 1], ['That’s the way of it.', 1], ['Such is life.', 1]],
    young: [['Not going to lie', 0], ['Honestly', 0], ['I mean', 0], ['So, yeah.', 1], ['Just saying.', 1], ['Go with it.', 1]],
    callf: ['hon', 'dear', 'honey', 'sweetie', 'love', 'doll'], callm: ['bud', 'pal', 'buddy', 'friend', 'chief', 'partner', 'boss'],
    yes: ['Yes', 'Yep', 'You bet', 'Mm-hm', 'Sure', 'Yeah', 'Uh-huh', 'Yup'], no: ['No', 'Nope', 'Nah', 'No, sir', 'Not a chance'],
    mild: ['Heck, ', 'Good grief. ', 'My word. ', 'Oh, for Pete’s sake. '], swear: [[], ['Hell, ', 'Damn. '], ['Hell, ', 'Damn. ', 'Well, damn. '], ['Hell, ', 'Goddamn. ', 'Well, I’ll be damned. ']],
    // Words from where they grew up, for those who came from somewhere else (p.from): what they still say, and their yes.
    from: { south: ['Lord have mercy', 'Yes, ma’am'], north: ['Uff da', 'You betcha'], mid: ['Jeez Louise', 'Yep'], west: ['No kidding', 'Right on'] },
    town: { Tulsa: 'south', Lubbock: 'south', Knoxville: 'south', Amarillo: 'south', Mobile: 'south', 'Baton Rouge': 'south', Macon: 'south', Duluth: 'north', 'Sioux Falls': 'north', Omaha: 'mid', Wichita: 'mid', Dayton: 'mid', 'Fort Wayne': 'mid', Toledo: 'mid', Akron: 'mid', Peoria: 'mid', Fresno: 'west', Reno: 'west', Spokane: 'west', Boise: 'west' }
  };
})(typeof window !== 'undefined' ? (window.ST = window.ST || {}) : (global.ST = global.ST || {}));
