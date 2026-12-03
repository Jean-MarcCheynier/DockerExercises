import { useEffect, useRef, type CSSProperties } from "react";
import "./cat.css";

/* Variables CSS personnalisées passées en style inline */
const v = (vars: Record<string, string | number>) => vars as CSSProperties;

const JOKES = [
  "Une souris qui court vite, c'est un repas qui s'échauffe.",
  "J'ai arrêté de courir après le temps. Maintenant, c'est lui qui me suit.",
  "Huit heures de sommeil par jour, c'est un minimum. Par sieste.",
  "Je n'ai pas neuf vies. J'en ai une seule, mais je la fais durer.",
  "Le café, c'est comme la sieste : ça ne marche que si on en prend deux.",
  "Si on ne doit pas parler la bouche pleine, comment font les poissons ?",
  "Je ne fais rien de la journée. Et le soir, je me repose.",
  "Le plus dur, quand on ne fait rien, c'est de savoir quand on a fini.",
];

const CAT_OUT_MS = 25300; // le chat a fini de traverser l'écran
const SPEECH_ON_MS = 16700; // pendant qu'il nous regarde
const SPEECH_OFF_MS = 22900;

export function Cat() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    /* ---------- Gestion du cycle de vie (arrêt propre au démontage) ---------- */
    let alive = true;
    const timers = new Set<number>();
    const rafs = new Set<number>();
    const later = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        if (alive) fn();
      }, ms);
      timers.add(id);
      return id;
    };

    const $ = <T extends Element = HTMLElement>(s: string) =>
      root.querySelector(s) as unknown as T;
    const stage = $(".stage"),
      cat = $("#cat"),
      turn = $("#turn"),
      side = $<SVGSVGElement>("#side"),
      front = $<SVGSVGElement>("#front"),
      sHead = $<SVGGElement>("#sHead"),
      mouse = $("#mouse"),
      mFlip = $("#mFlip"),
      bubble = $("#bubble"),
      couic = $("#couic"),
      speech = $("#speech");
    const cssAnimated = [stage, cat, turn, side, front, sHead] as (
      | HTMLElement
      | SVGElement
    )[];

    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const clamp = (x: number, a: number, b: number) =>
      Math.max(a, Math.min(b, x));
    const wait = (ms: number) =>
      new Promise<void>((r) => {
        later(r, ms);
      });
    const easeOut = (p: number) => 1 - (1 - p) ** 3;
    const tween = (ms: number, fn: (p: number) => void) =>
      new Promise<void>((done) => {
        const t0 = performance.now();
        const frame = (now: number) => {
          if (!alive) return;
          const p = Math.min(1, (now - t0) / ms);
          fn(p);
          if (p < 1) {
            const id = requestAnimationFrame((t) => {
              rafs.delete(id);
              frame(t);
            });
            rafs.add(id);
          } else done();
        };
        frame(t0);
      });

    type CatState = {
      x: number; y: number; flip: number; sx: number; sy: number; rot: number;
    };
    type MouseState = { x: number; y: number; flip: number };
    let c: CatState = { x: 0, y: 0, flip: 1, sx: 1, sy: 1, rot: 0 };
    let m: MouseState = { x: 0, y: 0, flip: 1 };

    function drawCat() {
      cat.style.transform = `translate(${c.x}px, ${c.y}px)`;
      turn.style.transform = `scale(${c.flip * c.sx}, ${c.sy}) rotate(${c.rot}deg)`;
    }
    function drawMouse(bob = 0) {
      mouse.style.transform = `translate(${m.x}px, ${m.y + bob}px)`;
      mFlip.style.transform = `scaleX(${m.flip})`;
    }
    function gait(wa: number, ra: number, tr: number) {
      cat.style.setProperty("--wa", String(wa));
      cat.style.setProperty("--ra", String(ra));
      cat.style.setProperty("--tr", String(tr));
    }

    /* ---------- La blague du chat, quand il s'arrête au milieu ---------- */
    let speechTimers: number[] = [];
    function scheduleJoke() {
      speechTimers.forEach((id) => {
        clearTimeout(id);
        timers.delete(id);
      });
      speech.classList.remove("on");
      speechTimers = [
        later(() => {
          speech.textContent = JOKES[Math.floor(Math.random() * JOKES.length)];
          speech.classList.add("on");
        }, SPEECH_ON_MS),
        later(() => speech.classList.remove("on"), SPEECH_OFF_MS),
      ];
    }

    /* Relance la traversée du chat (animations CSS) depuis le début */
    function startIntro() {
      cssAnimated.forEach((el) => (el.style.animation = "none"));
      void root!.offsetWidth;
      cssAnimated.forEach((el) => el.removeAttribute("style"));
      mouse.className = "";
      mouse.style.opacity = "0";
      couic.classList.remove("on");
      bubble.classList.remove("on");
      root!.classList.remove("caught");
      scheduleJoke();
      later(hunt, CAT_OUT_MS);
    }

    /* ---------- 2e animation : la souris, puis le chat qui bondit ---------- */
    async function hunt() {
      // Le script prend le contrôle du chat (hors écran à droite)
      cssAnimated.forEach((el) => (el.style.animation = "none"));
      side.style.opacity = "1";
      front.style.opacity = "0";
      c = { x: innerWidth + 40, y: 0, flip: 1, sx: 1, sy: 1, rot: 0 };
      drawCat();
      gait(0, 0, 0);

      await mouseWander();
      await catPounce();

      await wait(3500);
      root!.style.opacity = "0";
      await wait(700);
      startIntro();
      root!.style.opacity = "1";
    }

    /* Un sprint de la souris : départ brusque, freinage sec */
    async function dash(nx: number, ny: number) {
      const x0 = m.x, y0 = m.y, d = Math.hypot(nx - x0, ny - y0);
      if (Math.abs(nx - x0) > 2) m.flip = nx > x0 ? 1 : -1;
      mouse.classList.add("run");
      await tween(Math.max(110, (d / rand(380, 680)) * 1000), (p) => {
        const e = easeOut(p);
        m.x = x0 + (nx - x0) * e;
        m.y = y0 + (ny - y0) * e;
        drawMouse(-Math.abs(Math.sin((p * d) / 9)) * 2);
      });
      mouse.classList.remove("run");
      drawMouse();
    }

    async function mouseWander() {
      const W = innerWidth;
      m = { x: -60, y: rand(-10, 10), flip: 1 };
      drawMouse();
      mouse.style.opacity = "1";

      let zig = Math.random() < 0.5 ? 1 : -1;
      await dash(rand(90, 180), m.y + zig * rand(15, 30));

      const n = Math.floor(rand(11, 17));
      for (let i = 0; i < n; i++) {
        // pause : courte la plupart du temps, parfois plus longue
        await wait(Math.random() < 0.25 ? rand(350, 750) : rand(50, 240));

        // petite hésitation : demi-tour sur place
        if (Math.random() < 0.2) {
          m.flip *= -1; drawMouse(); await wait(rand(90, 220));
          m.flip *= -1; drawMouse(); await wait(rand(40, 120));
        }

        zig = -zig;
        const dir = Math.random() < 0.7 ? m.flip : -m.flip;
        let nx = m.x + dir * rand(40, 200);
        if (nx < 30 || nx > W - 90) nx = m.x - dir * rand(40, 200);
        nx = clamp(nx, 30, W - 90);
        if (i === n - 1) nx = clamp(nx, W * 0.25, W * 0.7); // laisse de l'élan au chat
        const ny = clamp(m.y + zig * rand(15, 40), -45, 30);
        await dash(nx, ny);
      }
      mouse.classList.add("sniff"); // elle s'arrête et renifle
    }

    async function catPounce() {
      const W = innerWidth;
      const dir = m.x > W / 2 ? 1 : -1; // 1 : arrive de la gauche, regarde à droite
      const paw = dir > 0 ? 130 : 90; // position des pattes avant dans le chat
      const landX = m.x + 25 - paw, y = m.y + 12;
      const crouchX = landX - dir * 250;
      const stalkX = crouchX - dir * 120;
      const startX = dir > 0 ? -240 : W + 20;
      c = { x: startX, y, flip: dir, sx: 1, sy: 1, rot: 0 };
      drawCat();

      await wait(700);

      // arrive en courant…
      gait(0, 42, 1);
      await tween((Math.abs(stalkX - startX) / 700) * 1000, (p) => {
        c.x = startX + (stalkX - startX) * p;
        drawCat();
      });

      // …puis s'approche à pas de loup, ventre à terre
      gait(14, 0, 0);
      await tween(1100, (p) => {
        const e = easeOut(p);
        c.x = stalkX + (crouchX - stalkX) * p;
        c.sy = 1 - 0.12 * e;
        c.sx = 1 + 0.04 * e;
        drawCat();
      });
      gait(0, 0, 0);

      // se tasse et remue l'arrière-train
      await tween(900, (p) => {
        c.rot = Math.sin(p * Math.PI * 6) * 2;
        c.sy = 0.88 - 0.04 * p;
        drawCat();
      });

      // la souris le voit… trop tard
      mouse.classList.remove("sniff");
      bubble.classList.add("on");

      // BOND !
      gait(0, 0, 1);
      const x0 = c.x;
      await tween(520, (p) => {
        c.x = x0 + (landX - x0) * p;
        c.y = y - 130 * 4 * p * (1 - p);
        c.rot = -14 + 28 * p;
        c.sx = 1.05;
        c.sy = 1.08;
        drawCat();
      });
      c.y = y;
      c.rot = 0;
      mouse.style.opacity = "0";
      bubble.classList.remove("on");
      couic.style.transform = `translate(${m.x}px, ${m.y - 70}px)`;
      couic.classList.add("on");

      // atterrissage écrasé
      await tween(280, (p) => {
        const e = easeOut(p);
        c.sy = 0.8 + 0.2 * e;
        c.sx = 1.12 - 0.12 * e;
        drawCat();
      });
      gait(0, 0, 0);
      await wait(700);
      couic.classList.remove("on");

      // se retourne vers nous, fier de sa prise
      root!.classList.add("caught");
      await tween(180, (p) => {
        c.sx = 1 - 0.98 * p;
        drawCat();
      });
      side.style.opacity = "0";
      front.style.opacity = "1";
      c.flip = 1;
      await tween(180, (p) => {
        c.sx = 0.02 + 0.98 * p;
        drawCat();
      });
    }

    startIntro();

    return () => {
      alive = false;
      timers.forEach(clearTimeout);
      rafs.forEach(cancelAnimationFrame);
    };
  }, []);

  return (
    <div className="cat-scene" ref={rootRef}>
      <div className="ground"></div>
      <div id="speech"></div>

      <div className="stage">
        {/* La souris (profil, regarde vers la droite) */}
        <div id="mouse">
          <div id="mFlip">
            <svg viewBox="0 0 50 30">
              <path id="mTail" d="M8 22 Q-4 20 -10 26 Q-15 30 -20 26" fill="none" stroke="#999" strokeWidth="1.6" strokeLinecap="round" />
              <g fill="#888">
                <line className="mleg" style={v({ "--x": "16px" })} x1="16" y1="25" x2="16" y2="30" stroke="#777" strokeWidth="2.5" strokeLinecap="round" />
                <line className="mleg" style={v({ "--x": "30px", animationDelay: "-.03s" })} x1="30" y1="25" x2="30" y2="30" stroke="#777" strokeWidth="2.5" strokeLinecap="round" />
                <ellipse cx="22" cy="20" rx="15" ry="9" stroke="#111" strokeWidth="1.8" />
                <g id="mHead">
                  <path d="M30 12 Q42 13 48 20 Q42 25 30 26 Z" stroke="#111" strokeWidth="1.8" strokeLinejoin="round" />
                  <circle cx="33" cy="11" r="5" fill="#999" stroke="#111" strokeWidth="1.5" />
                  <circle cx="33" cy="11" r="3" fill="#f3b3b3" />
                  <circle cx="40" cy="17" r="1.5" fill="#111" />
                  <circle cx="48" cy="20" r="1.6" fill="#f3b3b3" />
                  <g stroke="#bbb" strokeWidth=".6">
                    <line x1="46" y1="20" x2="54" y2="17" />
                    <line x1="46" y1="21" x2="55" y2="22" />
                  </g>
                </g>
              </g>
            </svg>
          </div>
          <div className="bubble" id="bubble">!</div>
        </div>
        <div id="couic">couic !</div>

        <div id="cat">
          <div id="turn">
            <div className="shadow"></div>

            {/* Vue de profil (regarde vers la droite) */}
            <svg id="side" viewBox="0 0 200 120">
              <g id="sBody" stroke="#111" strokeLinecap="round" strokeLinejoin="round">
                <g id="sTail" fill="none">
                  <path d="M42 60 Q20 50 18 22" strokeWidth="12" />
                  <path d="M42 60 Q20 50 18 22" stroke="#f29a38" strokeWidth="6.5" />
                  <path d="M20 33 L19 25" stroke="#c96f1c" strokeWidth="6.5" />
                </g>
                {/* pattes du fond (plus sombres) */}
                <g className="leg" style={v({ "--x": "70px", "--d": 0.5 })}>
                  <line x1="70" y1="74" x2="70" y2="105" strokeWidth="13" />
                  <line x1="70" y1="74" x2="70" y2="105" stroke="#d9822b" strokeWidth="7.5" />
                  <ellipse cx="73" cy="107" rx="7" ry="4" fill="#d9822b" strokeWidth="3" />
                </g>
                <g className="leg" style={v({ "--x": "120px", "--d": 0.75 })}>
                  <line x1="120" y1="74" x2="120" y2="105" strokeWidth="13" />
                  <line x1="120" y1="74" x2="120" y2="105" stroke="#d9822b" strokeWidth="7.5" />
                  <ellipse cx="123" cy="107" rx="7" ry="4" fill="#d9822b" strokeWidth="3" />
                </g>
                {/* pattes de devant */}
                <g className="leg" style={v({ "--x": "58px", "--d": 0 })}>
                  <line x1="58" y1="74" x2="58" y2="105" strokeWidth="13" />
                  <line x1="58" y1="74" x2="58" y2="105" stroke="#f29a38" strokeWidth="7.5" />
                  <ellipse cx="61" cy="107" rx="7" ry="4" fill="#fff3dc" strokeWidth="3" />
                </g>
                <g className="leg" style={v({ "--x": "108px", "--d": 0.25 })}>
                  <line x1="108" y1="74" x2="108" y2="105" strokeWidth="13" />
                  <line x1="108" y1="74" x2="108" y2="105" stroke="#f29a38" strokeWidth="7.5" />
                  <ellipse cx="111" cy="107" rx="7" ry="4" fill="#fff3dc" strokeWidth="3" />
                </g>
                <ellipse cx="88" cy="66" rx="48" ry="22" fill="#f29a38" strokeWidth="3.5" />
                <ellipse cx="92" cy="77" rx="30" ry="8" fill="#fff3dc" stroke="none" />
                <g fill="none" stroke="#c96f1c" strokeWidth="3.2">
                  <path d="M66 47 Q69 53 65 59" />
                  <path d="M80 45 Q83 52 79 58" />
                  <path d="M94 45 Q97 52 93 58" />
                  <path d="M108 47 Q111 53 107 59" />
                </g>
                <g id="sHead">
                  {/* collier + grelot */}
                  <path d="M127 58 Q133 70 145 67" fill="none" strokeWidth="8" />
                  <path d="M127 58 Q133 70 145 67" fill="none" stroke="#d6262b" strokeWidth="4.5" />
                  <circle cx="139" cy="71" r="3.8" fill="#ffd23f" strokeWidth="2" />
                  <polygon points="127,34 130,11 145,27" fill="#f29a38" strokeWidth="3.5" />
                  <polygon points="131,28 132,18 139,26" fill="#f7a6b0" stroke="none" />
                  <polygon points="149,25 162,9 164,35" fill="#f29a38" strokeWidth="3.5" />
                  <circle cx="145" cy="46" r="22" fill="#f29a38" strokeWidth="3.5" />
                  <g fill="none" stroke="#c96f1c" strokeWidth="2.8">
                    <path d="M139 26 L141 33" />
                    <path d="M146 25 L146 32" />
                    <path d="M126 44 L132 45" />
                  </g>
                  <ellipse cx="163" cy="54" rx="10" ry="7.5" fill="#fff3dc" strokeWidth="3" />
                  <ellipse cx="171" cy="49" rx="3.5" ry="2.8" fill="#f27a8a" strokeWidth="1.8" />
                  <path d="M162 59 Q166 62 170 59" fill="none" strokeWidth="1.8" />
                  <g id="sEye">
                    <ellipse cx="154" cy="42" rx="5.5" ry="7" fill="#fff" strokeWidth="2.5" />
                    <circle cx="156" cy="43" r="3" fill="#111" stroke="none" />
                    <circle cx="157" cy="41.5" r="1" fill="#fff" stroke="none" />
                  </g>
                  <g strokeWidth="1.2">
                    <line x1="168" y1="55" x2="190" y2="51" />
                    <line x1="168" y1="58" x2="191" y2="59" />
                  </g>
                </g>
              </g>
            </svg>

            {/* Vue de face (assis, nous regarde) */}
            <svg id="front" viewBox="0 0 200 120">
              <g stroke="#111" strokeLinecap="round" strokeLinejoin="round">
                <g id="fTail" fill="none">
                  <path d="M124 104 Q152 110 148 82" strokeWidth="12" />
                  <path d="M124 104 Q152 110 148 82" stroke="#f29a38" strokeWidth="6.5" />
                  <path d="M148.5 91 L148 84" stroke="#c96f1c" strokeWidth="6.5" />
                </g>
                <ellipse cx="100" cy="88" rx="29" ry="24" fill="#f29a38" strokeWidth="3.5" />
                <ellipse cx="100" cy="93" rx="16" ry="16" fill="#fff3dc" stroke="none" />
                <g fill="none" stroke="#c96f1c" strokeWidth="3">
                  <path d="M73 84 L80 86" /><path d="M72 93 L79 94" />
                  <path d="M127 84 L120 86" /><path d="M128 93 L121 94" />
                </g>
                <g id="fMouse">
                  <path d="M112 112 Q130 118 136 108 Q139 101 133 100" fill="none" stroke="#777" strokeWidth="1.8" />
                  <ellipse cx="104" cy="111" rx="10" ry="5" fill="#9a9a9a" strokeWidth="2" />
                </g>
                <ellipse cx="91" cy="110" rx="8" ry="4.5" fill="#fff3dc" strokeWidth="3" />
                <ellipse cx="109" cy="110" rx="8" ry="4.5" fill="#fff3dc" strokeWidth="3" />
                {/* collier + grelot */}
                <path d="M78 72 Q100 86 122 72" fill="none" strokeWidth="8" />
                <path d="M78 72 Q100 86 122 72" fill="none" stroke="#d6262b" strokeWidth="4.5" />
                <circle cx="100" cy="84" r="4.2" fill="#ffd23f" strokeWidth="2.2" />
                <g id="fHead">
                  <polygon points="78,41 80,13 97,29" fill="#f29a38" strokeWidth="3.5" />
                  <polygon points="82,32 83,21 91,29" fill="#f7a6b0" stroke="none" />
                  <polygon points="103,29 120,13 122,41" fill="#f29a38" strokeWidth="3.5" />
                  <polygon points="109,29 117,21 118,32" fill="#f7a6b0" stroke="none" />
                  <circle cx="100" cy="52" r="25" fill="#f29a38" strokeWidth="3.5" />
                  <g fill="none" stroke="#c96f1c" strokeWidth="2.8">
                    <path d="M94 29 L95 36" /><path d="M100 28 L100 36" /><path d="M106 29 L105 36" />
                    <path d="M76 50 L82 51" /><path d="M124 50 L118 51" />
                  </g>
                  <g id="fEyes">
                    <ellipse cx="90" cy="47" rx="6.5" ry="8" fill="#fff" strokeWidth="2.5" />
                    <ellipse cx="110" cy="47" rx="6.5" ry="8" fill="#fff" strokeWidth="2.5" />
                    <circle cx="91" cy="49" r="3.4" fill="#111" stroke="none" />
                    <circle cx="109" cy="49" r="3.4" fill="#111" stroke="none" />
                    <circle cx="92" cy="47.5" r="1.1" fill="#fff" stroke="none" />
                    <circle cx="110" cy="47.5" r="1.1" fill="#fff" stroke="none" />
                  </g>
                  <ellipse cx="94" cy="63" rx="7.5" ry="5.5" fill="#fff3dc" strokeWidth="2.8" />
                  <ellipse cx="106" cy="63" rx="7.5" ry="5.5" fill="#fff3dc" strokeWidth="2.8" />
                  <path d="M96 57 Q100 55 104 57 Q102 61 100 61 Q98 61 96 57 Z" fill="#f27a8a" strokeWidth="1.8" />
                  <path d="M97 67 Q100 70 103 67" fill="none" strokeWidth="1.8" />
                  <g strokeWidth="1.2">
                    <line x1="86" y1="62" x2="62" y2="57" />
                    <line x1="86" y1="65" x2="61" y2="66" />
                    <line x1="114" y1="62" x2="138" y2="57" />
                    <line x1="114" y1="65" x2="139" y2="66" />
                  </g>
                </g>
              </g>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
