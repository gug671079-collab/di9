(() => {
  "use strict";

  // Each character is painted on the same 64-pixel grid. The last frame of
  // each kind is shared between the big character, passers-by and the export.
  const grid = 64;
  const scale = 3;
  function surface(side) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = side;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    return ctx;
  }
  const pen = surface(grid * scale);
  const rim = surface(grid);
  const frames = new Map();
  const palette = {
    white: [0xffffff, 0xfffce7, 0xfff8f3],
    cream: [0xfff7df, 0xffe7be, 0xe3e7ff],
    pearl: [0xe0e8ff, 0xffbea7, 0xb7b9ff],
    shade: [0xa3b5ef, 0xd792bb, 0x8282da],
    deep:  [0x6b79c7, 0x9365aa, 0x5961bc],
    edge:  [0x414688, 0x704774, 0x413d88],
    ink:   [0x182661, 0x422350, 0x201947],
    blush: [0xffae9f, 0xf58f95, 0xf9a8c9],
    blue:  [0x4361cc, 0x6555ab, 0x4944a5],
    sky:   [0x70bef5, 0xc095ec, 0x8894fb],
    mint:  [0x9cfcfa, 0xcffaff, 0x79ffff],
    gold:  [0xffd247, 0xffd45e, 0xffdb76],
    honey: [0xe98746, 0xd9694a, 0xd97775],
    leaf:  [0x61bc88, 0x9cb869, 0x6da2aa],
  };
  const colors = {};
  function light(dusk, night) {
    for (const [name, [a,b,c]] of Object.entries(palette)) {
      const rgb = [16,8,0].map(shift => {
        const day = (a >> shift) & 255;
        return Math.round(day + (((b >> shift) & 255) - day) * dusk
          + (((c >> shift) & 255) - day) * night);
      });
      colors[name] = `rgb(${rgb})`;
    }
  }
  function fill(color, path) {
    pen.fillStyle = colors[color];
    pen.fill(new Path2D(path));
  }
  function line(color, path, width = 1.5) {
    pen.strokeStyle = colors[color];
    pen.lineWidth = width;
    pen.stroke(new Path2D(path));
  }
  function oval(color, x, y, rx, ry) {
    pen.fillStyle = colors[color];
    pen.beginPath();
    pen.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    pen.fill();
  }
  function box(color, x, y, w, h) {
    pen.fillStyle = colors[color];
    pen.fillRect(x,y,w,h);
  }
  function gleam(x, y, color = "gold") {
    box(color,x,y-2,1,5);
    box(color,x-1,y,3,1);
    box("white",x,y,1,1);
  }
  function puff(x, y, w, h) {
    oval("shade",x,y,w,h);
    oval("pearl",x,y-h*.13,w,h*.85);
    oval("cream",x-w*.11,y-h*.33,w*.86,h*.72);
    oval("white",x-w*.24,y-h*.62,w*.54,h*.39);
  }
  function cheeks(x,y,gap) {
    for (const dx of [-gap,gap]) {
      oval("blush",x+dx,y,2.6,1.3);
      box("white",x+dx-1,y-1,1,1);
    }
  }
  function eyes(x, y, gap, t) {
    for (const dx of [-gap,gap]) {
      if (t % 4.8 >= 4.63) {
        oval("ink",x+dx,y+1,2,1);
      } else {
        oval("ink",x+dx,y,2.25,3.3);
        box("white",x+dx-1,y-2,2,2);
        box("blue",x+dx,y+1,1,1);
      }
    }
  }

  function hat(t) {
    const tip = 12 + Math.round(2.4 * Math.sin(t * 2.3));
    fill("shade",`M2 53 Q3 50 12 47 Q17 43 20 31 Q25 16 35 9
      Q42 3 49 7 Q56 7 61 ${tip} Q43 10 40 21 L39 24 Q43 26 40 32
      Q38 36 43 39 Q45 42 44 44 Q48 45 53 41 Q60 40 62 46
      C60 54 11 60 2 55 Z`);
    fill("deep","M3 54 Q31 53 60 46 C54 54 17 59 3 55Z");
    fill("pearl",`M3 53 Q5 50 12 47 Q17 43 20 31 Q25 17 36 9
      Q43 4 49 7 Q55 7 60 ${tip} Q46 10 38 17 L36 23 Q42 25 39 31
      Q35 36 42 40 L43 45 Q50 44 55 41 Q61 42 61 45 Q28 55 3 54Z`);
    fill("cream",`M3 53 Q6 49 13 47 Q17 41 21 29 Q26 16 36 9
      Q43 4 49 7 Q54 7 59 ${tip-1} Q43 7 32 20 Q37 20 36 24
      Q42 25 37 33 Q32 35 31 40 Q38 36 42 42 Q36 40 36 44
      Q43 47 53 42 Q57 40 60 44 Q53 43 51 46 Q25 53 3 53Z`);
    fill("white","M17 42 Q22 18 38 8 Q43 5 47 7 Q34 11 27 23 Q32 21 33 23 Q24 26 21 38Z M6 51 Q12 46 17 47 Q26 39 33 44 Q24 44 23 47 Q34 45 35 47Z");
    line("white","M52 43 Q55 41 57 43");
    cheeks(31,32,8);
    line("ink","M24 29 Q26 25 28 29 M34 29 Q36 25 38 29",2);
    line("ink","M29 32 Q31 34 33 32");
    gleam(14,27 + Math.round(Math.sin(t*2)));
    gleam(51,34 - Math.round(Math.sin(t*2)));
    box("cream",55,29,2,2);
  }

  function pillow(t) {
    const breath = Math.round(Math.sin(t*2));
    pen.translate(0,breath);
    pen.scale(1,1-breath/54);
    fill("shade","M5 27 Q6 23 12 24 C21 16 41 18 52 24 Q60 22 58 29 L55 33 Q59 39 54 46 Q62 53 53 53 L49 51 C39 57 22 56 14 52 Q5 56 6 51 L9 46 Q5 39 9 32Z");
    fill("pearl","M6 26 Q6 24 13 25 C25 16 43 20 51 25 L56 25 L53 32 Q59 42 51 46 Q58 52 50 50 Q43 51 41 49 Q30 56 17 50 L8 52 L12 46 Q6 39 11 32Z");
    fill("cream","M7 26 L16 26 Q29 19 48 25 L55 25 L52 32 Q57 42 49 44 Q45 49 40 46 Q29 51 23 48 Q15 49 14 45 Q8 40 12 32Z");
    fill("white","M11 38 Q11 27 20 28 Q32 22 40 27 Q26 27 21 32 Q14 31 11 38Z");
    // The nightcap folds over the left corner of the pillow.
    fill("ink","M11 30 Q10 15 19 11 Q31 5 43 20 L46 25 L17 29 L16 22 L14 31Z");
    fill("blue","M11 28 Q11 13 21 11 Q32 7 42 21 L21 25 L18 17 Q14 18 13 28Z");
    line("sky","M14 18 Q19 10 28 11",2);
    gleam(26,16);
    box("cream",34,16,2,2);
    puff(12,31,5,5);
    line("deep","M20 26 Q31 21 43 24",7);
    line("pearl","M20 25 Q31 20 43 23",6);
    line("white","M20 24 Q31 19 43 22",4);
    cheeks(35,39,11);
    line("ink","M24 34 Q27 38 30 34 M40 34 Q43 38 46 34",2);
    oval("ink",35,39,1.8,2+breath*.5);
    line("cream","M49 16 h3 l-3 4 h3 M54 8 h5 l-5 6 h5");
  }

  function house(t, night) {
    const rise = (t%3)/3;
    box("deep",42,13,7,15);
    box("sky",42,13,5,15);
    box("blue",41,12,9,3);
    box("gold",41,12,7,1);
    puff(44-rise*6,10-rise*6,3-rise,2);
    fill("shade","M12 27 L31 11 L52 30 V49 Q34 61 12 49Z");
    fill("pearl","M12 31 L31 13 L49 30 V49 H13Z");
    fill("cream","M14 34 L31 17 L47 33 V48 H14Z");
    line("deep","M7 31 L31 11 L56 31",8);
    line("sky","M7 30 L31 10 L56 30",7);
    line("pearl","M7 29 L31 9 L56 29",6);
    line("white","M7 28 L31 8 L56 28",4);
    for (const [x,y] of [[12,24],[17,19],[24,14],[38,14],[49,23]]) {
      oval("white",x,y,4,3);
    }
    oval("deep",31,25,5.5,5.5);
    oval(night>.15 ? "gold" : "sky",31,25,4,4);
    box("cream",30,21,1,8);
    box("cream",27,24,8,1);
    box("white",28,22,2,1);
    puff(11,47,7,6);
    puff(53,47,7,6);
    puff(21,49,11,8);
    puff(42,49,12,8);
    puff(31,51,11,7);
    fill("cream","M14 39 H47 V45 Q38 46 34 49 Q30 46 24 49 L16 46Z");
    eyes(31,37,8,t);
    cheeks(31,41,11);
    line("ink","M29 39 Q31 42 33 39");
  }

  function robot(t) {
    const pulse = t % 3.2;
    const transmit = pulse<.18 || (pulse>.34 && pulse<.55);
    box("deep",30,9,4,12);
    box("sky",30,9,2,12);
    oval(transmit?"gold":"honey",32,9,4.5,4.5);
    oval(transmit?"white":"gold",31,8,3,3);
    box("white",30,6,2,2);
    if (transmit) line("gold","M21 6 L24 8 M43 6 L40 8");
    for (const x of [3,51]) {
      box("blue",x,29,10,17);
      box("shade",x,28,10,14);
      box("pearl",x,28,10,4);
      box("mint",x+2,34,6,3);
    }
    fill("shade","M14 19 H50 L55 24 V47 L49 53 H15 L9 47 V24Z");
    fill("cream","M14 20 H48 L53 24 V43 L47 49 H16 L10 44 V24Z");
    puff(20,23,9,7);
    puff(43,23,10,7);
    puff(30,22,10,8);
    puff(20,49,9,6);
    puff(44,49,9,6);
    puff(31,51,12,6);
    box("cream",14,22,35,26);
    fill("deep","M17 25 H47 L51 29 V42 L47 46 H17 L13 42 V29Z");
    fill("ink","M18 27 H46 L49 30 V41 L46 44 H18 L15 41 V30Z");
    fill("edge","M18 28 H33 L22 32 H16 V30Z");
    for (const x of [22,38]) {
      box("mint",x,32,4,6);
      box("white",x,32,4,2);
      box("blush",x+(x<32?-3:3),39,4,1);
    }
    line("mint","M29.5 37 V38.5 H34.5 V37",1);
    for (let i=0;i<3;i++) box(Math.floor(t*3)%3===i?"gold":"deep",27+i*4,48,2,2);
  }

  function hermit(t) {
    const peek = Math.round(3*Math.sin(t*1.6));
    puff(23,46,16,7);
    puff(38,47,14,8);
    puff(19,51,6,4);
    puff(46,50,6,4);
    puff(25,30,21,21);
    puff(17,19,9,7);
    puff(10,29,7,9);
    puff(12,39,6,7);
    puff(26,27,18,18);
    const coil = "M34 42 C10 50 8 23 22 19 C35 15 37 35 25 35 Q18 34 23 28";
    line("shade",coil,5);
    line("deep",coil,2);
    line("white","M16 27 Q19 19 28 22 M20 34 Q26 41 32 34",2);
    pen.translate(peek,0);
    line("shade","M40 33 L38 22 M49 32 L52 21",3);
    puff(38,22,3.5,3.5);
    puff(52,21,3.5,3.5);
    puff(45,38,13,12);
    oval("cream",45,37,11,9);
    oval("white",43,31,7,3);
    eyes(46,37,5,t);
    cheeks(46,40,8);
    box("ink",45,40,2,1);
    puff(40,44,4,4);
    puff(52,44,4,4);
  }

  function twister(t) {
    const curl = Math.sin(t*4);
    fill("deep","M13 29 Q29 44 26 50 L34 57 L39 41 L54 26Z");
    fill("pearl",`M30 50 L35 52 Q30 57 ${39+curl*3} 60 Q27 60 30 50`);
    // Short, tilted spirals below the wide cloud crest.
    for (let ring=0; ring<4; ring++) {
      const width = 6 + ring*4;
      pen.save();
      pen.translate(31+3*Math.sin(t*4+ring),51-6*ring);
      pen.rotate(-.23);
      puff(0,0,width,4+ring);
      oval("white",Math.sin(t*4+ring)*width*.7,1,2,1);
      pen.restore();
    }
    puff(14,24,10,8);
    puff(50,18,10,8);
    puff(22,19,12,12);
    puff(37,17,15,13);
    fill("shade","M8 25 Q12 18 23 21 Q36 11 54 17 C63 33 21 41 9 31Z");
    fill("pearl","M9 24 Q12 17 23 20 Q36 11 54 17 Q58 27 42 30 Q25 37 10 30Z");
    fill("cream","M8 24 Q12 17 23 18 Q34 10 54 17 Q53 24 48 24 Q43 30 39 27 Q27 34 21 30 Q9 32 8 24Z");
    line("white","M11 23 Q15 18 20 21 M29 17 Q31 13 38 14",2.5);
    cheeks(33,26,11);
    oval("ink",26,23,2,3);
    oval("ink",41,22,2,3);
    line("ink","M23 19 L28 21 M39 21 L43 18 M32 26 Q35 27 36 24");
    box("white",25,22,1,1);
    box("white",40,21,1,1);
    line("pearl",`M${10+curl*3} 37 Q7 42 17 42 M46 39 Q${57+curl*2} 35 57 29`);
    gleam(49,45);
  }

  function lemon(t) {
    const fall = t % 2.7;
    fill("leaf","M34 11 Q36 1 51 5 Q46 16 34 11Z");
    line("gold","M35 10 Q40 6 47 6");
    fill("honey","M31 9 Q36 8 37 13 Q48 12 49 20 Q57 26 49 32 Q51 39 40 41 Q40 46 33 47 Q31 50 28 47 Q18 46 22 41 Q12 40 14 35 Q6 31 13 25 Q13 18 22 17Z");
    fill("gold","M31 9 Q36 8 37 13 Q47 12 49 21 Q54 27 47 31 Q49 36 41 38 L32 41 Q44 41 29 47 L24 42 Q14 40 16 34 Q6 29 15 23 Q15 18 24 16Z");
    fill("pearl","M29 13 Q35 10 36 15 Q47 13 47 22 Q52 25 45 32 Q46 35 32 38 Q19 41 19 34 Q11 32 15 27 Q14 20 24 18Z");
    fill("cream","M27 15 Q34 10 36 16 Q47 13 45 23 Q48 26 44 30 Q39 34 34 33 Q27 38 22 35 Q12 34 15 26 Q14 21 24 18Z");
    fill("white","M16 27 Q16 20 25 19 Q31 12 35 16 Q32 20 25 21 Q20 21 16 27Z");
    line("cream","M20 38 Q33 42 42 36 M26 43 Q33 45 36 41",2);
    line("ink","M21 25 L26 27 L22 29 M41 23 L37 26 L42 27",2);
    line("ink","M29 31 L31 29 L33 30 L34 28",1.4);
    cheeks(31,32,11);
    // A drop gathers slowly and falls away quickly.
    if (fall < 2.2) {
      pen.translate(30,48+Math.max(0,fall-1.8)**2*34);
      const size = Math.min(1,.25+fall*.66);
      pen.scale(size,size);
      fill("sky","M0 0 C11 11 -11 11 0 0Z");
      oval("mint",-1,5,2,2.5);
      box("white",-2,4,1,2);
    }
  }

  function stratus(t) {
    pen.translate(32,0);
    pen.scale(1+.055*Math.sin(t*1.7),1);
    pen.translate(-32,0);
    fill("shade","M4 39 Q11 34 20 33 Q23 21 37 24 Q47 16 52 30 Q61 30 60 38 Q58 46 38 44 Q29 47 24 43 Q7 46 4 39Z");
    fill("pearl","M4 39 Q10 35 20 33 Q23 21 37 24 Q46 17 52 30 Q60 30 59 37 Q55 42 43 41 Q31 45 23 41 Q13 44 4 39Z");
    fill("cream","M5 38 Q14 34 21 33 Q25 21 37 24 Q48 18 51 31 Q57 30 57 36 Q52 40 45 38 Q38 43 30 38 Q24 41 19 38Z");
    fill("white","M12 36 L22 33 Q26 23 36 25 Q28 26 27 31 L33 30 Q29 35 12 36Z M38 25 Q45 19 49 27 Q45 25 38 25Z");
    for (const x of [35,48]) {
      box("ink",x-3,31,7,1);
      oval("ink",x,33,1.8,2);
    }
    cheeks(41,36,10);
    box("ink",40,35,3,1);
    puff(28,40,5,6);
    puff(53,40,5,6);
    line("cream","M6 30 H16 M11 26 H19 M16 49 H22");
  }

  function bun(t) {
    const wave = 2*Math.sin(t*3);
    pen.save();
    pen.translate(0,Math.sin(t*2));
    line("pearl",`M24 14 C${18+wave} 10 29 9 24 5 M39 14 C${33+wave} 11 44 10 40 6`,2);
    line("white",`M32 12 C${26-wave} 9 37 7 32 4`,2);
    pen.restore();
    fill("shade","M6 43 Q4 29 25 20 Q26 14 34 17 Q39 16 39 20 Q57 29 58 43 C61 62 5 62 6 43Z");
    fill("pearl","M6 43 Q4 31 25 20 L37 19 Q54 27 57 42 C56 55 10 60 6 43Z");
    fill("cream","M7 40 Q7 30 26 20 L37 19 Q54 29 53 40 Q53 48 42 48 Q34 53 24 50 Q8 50 7 40Z");
    fill("white","M8 39 Q11 25 29 21 Q14 30 13 39Z M17 38 Q17 30 30 22 Q24 30 23 35Z M32 22 Q35 25 35 32 Q31 31 32 22Z M37 22 Q44 25 46 33 Q40 31 37 22Z");
    fill("shade","M27 21 Q15 28 15 37 Q18 30 29 21Z M29 22 Q24 27 26 32 L32 22Z M33 22 Q36 25 37 32 Q39 25 35 21Z M36 21 Q44 25 49 34 Q47 27 39 21Z");
    oval("shade",32,20,7,4);
    oval("cream",32,19,7,3);
    oval("honey",32,19,3,1.5);
    box("gold",30,19,4,1);
    eyes(32,39,9,t);
    cheeks(32,43,12);
    oval("ink",32,43,3,3.5);
    box("blush",31,44,2,2);
    gleam(10,25);
    gleam(55,28);
  }

  function rocket(t) {
    const fire = 2*Math.sin(t*12);
    puff(9,54,5,4);
    puff(17,52,7,6);
    puff(12,49,4,4);
    puff(6,59,2,2);
    pen.save();
    pen.translate(34,29);
    pen.rotate(.64);
    fill("honey",`M-8 17 Q-9 27 0 ${35+fire} Q9 27 8 17Z`);
    fill("gold",`M-6 16 Q-5 26 0 ${32+fire} Q6 26 6 17Z`);
    oval("cream",0,21,3,6);
    for (const x of [-1,1]) {
      pen.save();
      pen.scale(x,1);
      fill("blue","M11 3 Q23 5 20 23 L10 15Z");
      fill("sky","M13 6 Q19 6 19 16 L11 12Z");
      line("gold","M15 14 L20 17",2);
      pen.restore();
    }
    box("edge",-10,15,20,6);
    box("sky",-9,17,12,2);
    fill("shade","M0 -29 Q11 -22 14 -10 Q20 -4 15 4 Q17 12 10 17 H-10 Q-17 12 -15 4 Q-20 -4 -14 -10 Q-11 -22 0 -29Z");
    fill("pearl","M0 -28 Q10 -20 12 -10 Q18 -3 12 2 Q15 10 7 14 H-11 Q-17 12 -15 4 Q-20 -4 -14 -10 Q-11 -22 0 -28Z");
    fill("cream","M-1 -27 Q6 -22 8 -11 Q15 -6 10 2 Q11 9 4 11 Q-15 15 -14 4 Q-20 -4 -14 -10 Q-9 -23 -1 -27Z");
    line("white","M-11 5 Q-16 2 -13 -7 L-6 -18",3);
    fill("blue","M0 -29 Q6 -25 10 -18 H-10 Q-6 -25 0 -29");
    fill("sky","M0 -28 L2 -19 H-8Z");
    box("gold",-10,-18,20,2);
    line("blue","M-11 13 H11",2);
    pen.restore();
    eyes(35,28,6,t);
    cheeks(35,31,10);
    fill("ink","M32 30 L38 30 Q35 40 32 30Z");
    box("blush",34,33,2,1);
    gleam(14,17);
    gleam(55,39);
  }

  const shapes = [pillow,house,robot,hermit,twister,lemon,stratus,bun,rocket];
  function render(out, shape, t, dusk, night) {
    light(dusk,night);
    pen.setTransform(scale,0,0,scale,0,0);
    pen.clearRect(0,0,grid,grid);
    pen.lineCap = pen.lineJoin = "round";
    shape(t,night);

    // Sample at pixel centres to keep curved highlights crisp. A one-pixel
    // border separates the light figures from both pale skies and cloud banks.
    rim.clearRect(0,0,grid,grid);
    rim.drawImage(pen.canvas,0,0,grid,grid);
    rim.globalCompositeOperation = "source-in";
    rim.fillStyle = colors.edge;
    rim.fillRect(0,0,grid,grid);
    rim.globalCompositeOperation = "source-over";
    out.clearRect(0,0,grid,grid);
    for (const [x,y] of [[-1,0],[1,0],[0,1],[0,-1]]) out.drawImage(rim.canvas,x,y);
    out.drawImage(pen.canvas,0,0,grid,grid);
  }

  window.drawCloud = function(ctx,index,cx,cy,size,t=0,dusk=0,night=0) {
    const shape = index === -1 ? hat : shapes[index];
    if (!shape || size < 1) return;
    let frame = frames.get(index);
    if (!frame) {
      frame = {out:surface(grid)};
      frames.set(index,frame);
    }
    // Stepped animation also makes a paused pose reproducible on the postcard.
    const tick = Math.floor(t*10);
    const sunset = Math.round(dusk*40);
    const starlight = Math.round(night*40);
    if (tick !== frame.tick || sunset !== frame.sunset || starlight !== frame.starlight) {
      render(frame.out,shape,tick/10,sunset/40,starlight/40);
      Object.assign(frame,{tick,sunset,starlight});
    }
    const smooth = ctx.imageSmoothingEnabled;
    const side = Math.round(size);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame.out.canvas,Math.round(cx-side/2),Math.round(cy-side/2),side,side);
    ctx.imageSmoothingEnabled = smooth;
  };
})();
