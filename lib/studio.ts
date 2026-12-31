// The dark studio behind the page: a phone, 3D lettering and a camera that follows the scroll.
//
// Every element with a data-k attribute is one camera shot, in order. The shots are listed in
// layout() as K: 0 hero, 1 overview, 2-6 the five layers, 7-10 the featured projects, 11 contact.
// If you add or remove a data-k section, add or remove its shot (and project screen) here too.
import * as T from "three";
import { GLYPHS } from "./glyphs";

/** Starts the scene. Returns a cleanup function, or undefined if WebGL is unavailable. */
export async function startStudio(cv: HTMLCanvasElement, signal: AbortSignal) {
  const root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  // Labels are painted with the web font, so wait for it (but not forever)
  try {
    await Promise.race([
      Promise.all(['700 40px "Archivo Variable"', '400 40px "Archivo Variable"'].map((f) => document.fonts.load(f))),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {}
  if (signal.aborted) return;
  let R: T.WebGLRenderer;
  try {
    R = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: "high-performance" });
  } catch {
    return;
  }

  R.outputColorSpace = T.LinearSRGBColorSpace;
  R.toneMapping = T.NoToneMapping;
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFShadowMap;
  const S = new T.Scene(),
    cam = new T.PerspectiveCamera(30, 1, 0.5, 80);
  const C = (h) => new T.Color(h);
  const ground = C("#051416");
  S.background = ground;
  S.fog = new T.Fog(ground, 24, 48);

  /* ---------- light: one key, one teal rim, almost no fill ---------- */
  const spot = (c: string, i: number, p: [number, number, number], a: number, sh = false) => {
    const l = new T.SpotLight(C(c), i * Math.PI, 0, a, 1, 0);
    l.position.set(...p);
    if (sh) {
      l.castShadow = true;
      l.shadow.mapSize.set(1024, 1024);
      l.shadow.bias = -0.0006;
      l.shadow.normalBias = 0.03;
      l.shadow.camera.near = 2;
      l.shadow.camera.far = 40;
    }
    S.add(l, l.target);
    return l;
  };
  const key = spot("#e4fbf5", 2.6, [-7, 9, 11], 0.5, true),
    rim = spot("#16c7bd", 7, [9, 4, -9], 0.6),
    back = spot("#e4fbf5", 0, [2, 8, -15], 0.75);
  const glow = [spot("#ff8a52", 2.6, [8, -7, 3], 0.42), spot("#12b8b0", 2.2, [-10, -5, 2], 0.5)];
  glow[0].target.position.set(4, -4, -7);
  glow[1].target.position.set(-5, -3, -7);
  S.add(new T.AmbientLight(C("#2f565c"), 0.22 * Math.PI));
  let env;
  {
    // softboxes, seen only in reflections
    const E = new T.Scene(),
      b = (c: string, k: number, w: number, h: number, p: [number, number, number]) => {
        const m = new T.Mesh(
          new T.PlaneGeometry(w, h),
          new T.MeshBasicMaterial({ color: C(c).multiplyScalar(k), side: 2 }),
        );
        m.position.set(...p);
        m.lookAt(0, 0, 0);
        E.add(m);
      };
    b("#e6fffa", 9, 2, 9, [-8, 3, 5]);
    b("#16c7bd", 6, 1.4, 9, [8, 1, -5]);
    b("#e6fffa", 3, 8, 1, [0, 9, -2]);
    b("#e6fffa", 4, 1.5, 7, [6, 2, -9]);
    const g = new T.PMREMGenerator(R);
    env = g.fromScene(E, 0.02).texture;
  }
  const wall = new T.Mesh(
    new T.PlaneGeometry(90, 60),
    new T.MeshStandardMaterial({ color: C("#1b3d43"), roughness: 0.95, transparent: true }),
  );
  wall.position.z = -7;
  wall.receiveShadow = true;
  S.add(wall);

  /* ---------- helpers ---------- */
  const mat = (c: string, r = 0.5, m = 0, o: T.MeshStandardMaterialParameters = {}) =>
    new T.MeshStandardMaterial({ color: C(c), roughness: r, metalness: m, envMap: env, envMapIntensity: 0.6, ...o });
  const rr = (w: number, h: number, r: number, s: T.Path = new T.Shape()) => {
    const x = -w / 2,
      y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s as T.Shape;
  };
  const slab = (w, h, r, d, b = 0.02) => {
    const g = new T.ExtrudeGeometry(rr(w - 2 * b, h - 2 * b, r), {
      depth: d - 2 * b,
      bevelSize: b,
      bevelThickness: b,
      bevelSegments: 3,
      curveSegments: 10,
    });
    g.translate(0, 0, -d / 2 + b);
    return g;
  };
  const face = (w, h, r) => {
    const g = new T.ShapeGeometry(rr(w, h, r), 12),
      p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
    return g;
  };
  const mesh = (g: T.BufferGeometry, m: T.Material, p: T.Object3D, x = 0, y = 0, z = 0) => {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    p.add(o);
    return o;
  };
  const paint = (w: number, h: number, fn: (x: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const x = c.getContext("2d");
    fn(x, w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const F = (s, w = 700) => `${w} ${s}px "Archivo Variable",Arial,sans-serif`;
  const box = (x, X, Y, W, H, r, f) => {
    x.fillStyle = f;
    x.beginPath();
    x.moveTo(X + r, Y);
    x.arcTo(X + W, Y, X + W, Y + H, r);
    x.arcTo(X + W, Y + H, X, Y + H, r);
    x.arcTo(X, Y + H, X, Y, r);
    x.arcTo(X, Y, X + W, Y, r);
    x.fill();
  };
  const txt = (
    x: CanvasRenderingContext2D,
    s: string,
    X: number,
    Y: number,
    z: number,
    f = "#e9f6f3",
    w = 700,
    a: CanvasTextAlign = "left",
  ) => {
    x.font = F(z, w);
    x.fillStyle = f;
    x.textAlign = a;
    x.fillText(s, X, Y);
  };
  const wrap = (x, s, X, Y, W, z, f, w = 400) => {
    x.font = F(z, w);
    let l = "";
    for (const q of s.split(" ")) {
      if (x.measureText(l + q).width > W) {
        txt(x, l, X, Y, z, f, w);
        Y += z * 1.4;
        l = "";
      }
      l += q + " ";
    }
    txt(x, l, X, Y, z, f, w);
    return Y;
  };

  /* ---------- type in the scene ---------- */
  const word = (s) => {
    const g = new T.Group();
    let x = 0;
    for (const c of s) {
      if (c === " ") {
        x += 210;
        continue;
      }
      const [adv, d] = GLYPHS[c],
        p = new T.ShapePath();
      let X = 0,
        Y = 0;
      for (const [, k, a] of d.matchAll(/([MLHVQZ])([^MLHVQZ]*)/g)) {
        const n = (a.match(/-?\d+/g) || ([] as string[])).map(Number);
        if (k === "M") {
          [X, Y] = n;
          p.moveTo(X, Y);
          for (let i = 2; i < n.length; i += 2) {
            [X, Y] = [n[i], n[i + 1]];
            p.lineTo(X, Y);
          }
        } else if (k === "L")
          for (let i = 0; i < n.length; i += 2) {
            [X, Y] = [n[i], n[i + 1]];
            p.lineTo(X, Y);
          }
        else if (k === "H") {
          X = n[0];
          p.lineTo(X, Y);
        } else if (k === "V") {
          Y = n[0];
          p.lineTo(X, Y);
        } else if (k === "Q")
          for (let i = 0; i < n.length; i += 4) {
            p.quadraticCurveTo(n[i], n[i + 1], n[i + 2], n[i + 3]);
            X = n[i + 2];
            Y = n[i + 3];
          }
      }
      const G = new T.ExtrudeGeometry(p.toShapes(), {
        depth: 150,
        bevelSize: 7,
        bevelThickness: 10,
        bevelSegments: 2,
        curveSegments: 8,
      });
      G.scale(0.001, 0.001, 0.001);
      mesh(G, typeM, g, x / 1000, 0, 0);
      x += adv;
    }
    g.userData.w = x / 1000;
    return g;
  };
  const typeM = mat("#e3f4ef", 0.55, 0, { envMapIntensity: 0.25 });
  const lines = { a: ["Syed", "Sadiq", "Hussain"], b: ["Syed Sadiq", "Hussain"], c: ["Say", "hello"] };
  const block = (a) => {
    const g = new T.Group();
    a.forEach((s, i) => {
      const w = word(s);
      w.position.y = -i * 0.88;
      g.add(w);
    });
    g.userData.w = Math.max(...g.children.map((c) => c.userData.w));
    g.userData.n = a.length;
    S.add(g);
    return g;
  };
  const nameA = block(lines.a),
    nameB = block(lines.b),
    hello = block(lines.c);

  /* ---------- screens ---------- */
  const W = 640,
    H = 1340,
    scr = (fn) =>
      paint(W, H, (x) => {
        x.fillStyle = "#071b1e";
        x.fillRect(0, 0, W, H);
        txt(x, "9:41", 54, 70, 30, "#e9f6f3", 600);
        box(x, W - 110, 48, 56, 24, 8, "#e9f6f3");
        fn(x);
      });
  const person = (x, cx, cy, r, a, b) => {
    x.save();
    x.beginPath();
    x.arc(cx, cy, r, 0, 7);
    x.clip();
    x.fillStyle = a;
    x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    x.fillStyle = b;
    x.beginPath();
    x.arc(cx, cy - r * 0.18, r * 0.36, 0, 7);
    x.fill();
    x.beginPath();
    x.ellipse(cx, cy + r * 0.85, r * 0.66, r * 0.6, 0, 0, 7);
    x.fill();
    x.restore();
  };
  const screens = [
    scr((x) => {
      txt(x, "Shipped", 48, 190, 76);
      [
        "OneID",
        "Hey Smarty",
        "Library",
        "Enrich Kids",
        "PhotoBooth",
        "TradeFindry",
        "TeeSquare",
        "Multi Timer",
      ].forEach((n, i) => {
        const X = 48 + (i % 2) * 280,
          Y = 240 + (i >> 1) * 262;
        box(
          x,
          X,
          Y,
          264,
          246,
          34,
          ["#d8efe9", "#0e8a88", "#0c4a52", "#ffb08a", "#e8784f", "#123338", "#0b646a", "#b4dcd5"][i],
        );
        txt(x, n, X + 24, Y + 214, 33, [0, 3, 7].includes(i) ? "#052024" : "#effaf7", 650);
        x.fillStyle = "#ffffff30";
        x.beginPath();
        x.arc(X + 200, Y + 64, ((i % 3) + 2) * 13, 0, 7);
        x.fill();
      });
    }),
    scr((x) => {
      txt(x, "Member", 48, 190, 70);
      box(x, 40, 240, 560, 350, 36, "#d8efe9");
      person(x, 150, 370, 74, "#0e8a88", "#ffd9c4");
      txt(x, "Sample member", 250, 350, 38, "#052024");
      txt(x, "ID 0000 0000", 250, 402, 30, "#2f6266", 500);
      for (let i = 0; i < 46; i++) {
        x.fillStyle = "#052024";
        x.fillRect(80 + i * 10.5, 490, ((i * 7) % 5) + 2, 64);
      }
      txt(x, "Directory", 48, 690, 42);
      ["Bakery", "Clinic", "Bookshop", "Tailor"].forEach((n, i) => {
        const Y = 730 + i * 138;
        box(x, 40, Y, 560, 120, 26, "#0d2b30");
        box(x, 62, Y + 22, 76, 76, 20, ["#ffb08a", "#0e8a88", "#d8efe9", "#0b646a"][i]);
        txt(x, n, 166, Y + 56, 34, "#e9f6f3", 650);
        txt(x, (i * 3 + 4) / 10 + " km away", 166, Y + 94, 26, "#b3cfcd", 400);
      });
    }),
    scr((x) => {
      txt(x, "Smarty", 48, 190, 70);
      box(x, 190, 250, 410, 130, 40, "#0e8a88");
      txt(x, "Plan my Saturday", 224, 328, 36, "#fff", 500);
      box(x, 40, 410, 480, 300, 40, "#0d2b30");
      wrap(
        x,
        "Morning run at seven, groceries by ten, then the afternoon is free. Shall I set reminders?",
        74,
        470,
        420,
        35,
        "#e9f6f3",
      );
      box(x, 300, 740, 300, 110, 40, "#0e8a88");
      txt(x, "Yes please", 334, 808, 36, "#fff", 500);
      for (let i = 0; i < 34; i++) {
        const h = 20 + Math.abs(Math.sin(i * 0.9) * Math.sin(i * 0.28 + 0.4)) * 150;
        box(x, 50 + i * 16, 1000 - h / 2, 8, h, 4, "#ffb08a");
      }
      x.fillStyle = "#d8efe9";
      x.beginPath();
      x.arc(320, 1200, 72, 0, 7);
      x.fill();
      box(x, 302, 1158, 36, 62, 18, "#052024");
      x.strokeStyle = "#052024";
      x.lineWidth = 7;
      x.beginPath();
      x.arc(320, 1200, 32, 0, Math.PI);
      x.stroke();
    }),
    scr((x) => {
      x.fillStyle = "#eef5ee";
      x.fillRect(0, 110, W, H);
      txt(x, "Chapter one", 56, 220, 58, "#052024");
      for (let i = 0; i < 17; i++) {
        const Y = 270 + i * 46;
        if (i > 5 && i < 9) box(x, 48, Y - 10, i < 8 ? 544 : 330, 40, 6, "#ffb08a");
        box(x, 56, Y, [528, 510, 520, 360][i % 4], 14, 7, "#7a9c9b");
      }
      box(x, 330, 650, 270, 130, 22, "#0e8a88");
      txt(x, "Note saved", 360, 705, 32, "#fff", 650);
      txt(x, "Page 12", 360, 748, 26, "#cdeeea", 400);
      box(x, 0, 1090, W, 250, 40, "#0d2b30");
      ["#ffb08a", "#0e8a88", "#d8efe9", "#0b646a", "#e8784f"].forEach((c, i) =>
        box(x, 40 + i * 114, 1130, 100, 150, 10, c),
      );
    }),
    scr((x) => {
      txt(x, "Pick one", 48, 190, 70);
      [
        ["#0e8a88", "#ffc7a8"],
        ["#d8efe9", "#0b646a"],
        ["#ffb08a", "#08363b"],
      ].forEach(([a, b], i) => {
        const Y = 240 + i * 300;
        box(x, 40, Y, 560, 280, 40, "#0d2b30");
        person(x, 190, Y + 140, 112, a, b);
        if (i === 1) {
          x.strokeStyle = b;
          x.lineWidth = 12;
          x.beginPath();
          x.arc(172, Y + 116, 18, 0, 7);
          x.arc(214, Y + 116, 18, 0, 7);
          x.stroke();
        }
        if (i === 2) {
          x.fillStyle = "#fff";
          x.beginPath();
          x.moveTo(140, Y + 84);
          x.lineTo(150, Y + 46);
          x.lineTo(172, Y + 70);
          x.lineTo(190, Y + 36);
          x.lineTo(208, Y + 70);
          x.lineTo(230, Y + 46);
          x.lineTo(240, Y + 84);
          x.fill();
        }
        txt(x, ["Portrait", "Studio", "Royal"][i], 340, Y + 155, 42, "#e9f6f3", 650);
      });
      box(x, 40, 1170, 560, 110, 55, "#ffb08a");
      txt(x, "Print", 320, 1240, 40, "#052024", 700, "center");
    }),
  ];

  /* ---------- the phone, front to back ---------- */
  const phone = new T.Group();
  S.add(phone);
  const L = [0, 1, 2, 3, 4].map(() => {
      const g = new T.Group();
      phone.add(g);
      return g;
    }),
    rest = [0.15, 0.07, 0.0, -0.05, -0.1];
  const black = mat("#080f11", 0.18, 0.1, { envMapIntensity: 1 }),
    steel = mat("#84979a", 0.32, 1, { envMapIntensity: 0.9 }),
    dark = mat("#12272b", 0.5, 0.5),
    bone = mat("#d8efe9", 0.6),
    wine = mat("#0e8a88", 0.5),
    deep = mat("#0c4a52", 0.55);
  // 1 glass
  mesh(slab(2.2, 4.6, 0.3, 0.07), black, L[0]);
  const scrM = new T.MeshStandardMaterial({
    color: C("#051214"),
    roughness: 0.12,
    envMap: env,
    envMapIntensity: 0.7,
    emissive: 0xffffff,
    emissiveMap: screens[0],
    emissiveIntensity: 0.7,
  });
  mesh(face(2.06, 4.44, 0.24), scrM, L[0], 0, 0, 0.037).castShadow = false;
  box3(0.5, 0.12, 0.06, 0.04, black, L[0], 0, 2.02, 0.05);
  function box3(w, h, r, d, m, p, x, y, z) {
    return mesh(slab(w, h, r, d, 0.012), m, p, x, y, z);
  }
  const label = (
    s: string,
    w: number,
    h: number,
    p: T.Object3D,
    x: number,
    y: number,
    z: number,
    c = "#052024",
    size = 64,
  ) => {
    const t = paint(512, Math.round((512 * h) / w), (k, a, b) => {
      k.textBaseline = "middle";
      s.split("|").forEach((q, i, A) =>
        txt(k, q, a / 2, b / 2 + (i - (A.length - 1) / 2) * size * 1.15, size, "#fff", 700, "center"),
      );
    });
    const m = mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshStandardMaterial({
        color: C(c),
        alphaMap: t,
        transparent: true,
        depthWrite: false,
        roughness: 0.7,
        envMap: env,
        envMapIntensity: 0.2,
      }),
      p,
      x,
      y,
      z,
    );
    m.castShadow = false;
    return m;
  };
  // 2 app: component blocks on a sheet
  mesh(slab(1.98, 4.38, 0.22, 0.03, 0.01), dark, L[1]);
  (
    [
      ["React Native", 1.78, 1.0, 0, 1.55, bone, 1, 66],
      ["Flutter", 1.08, 1.0, -0.35, 0.45, wine, 0, 96],
      ["Kotlin", 0.6, 1.0, 0.59, 0.45, deep, 0, 130],
      ["Java", 0.6, 0.9, -0.59, -0.6, deep, 0, 150],
      ["Redux", 1.08, 0.9, 0.35, -0.6, bone, 1, 104],
      ["GetX", 0.84, 0.86, -0.47, -1.58, wine, 0, 130],
      ["Room", 0.84, 0.86, 0.47, -1.58, deep, 0, 126],
    ] as [string, number, number, number, number, T.Material, number, number][]
  ).forEach(([s, w, h, x, y, m, d, z]) => {
    box3(w, h, 0.1, 0.07, m, L[1], x, y, 0.045);
    label(s, w, h, L[1], x, y, 0.084, d ? "#052024" : "#effaf7", z);
  });
  // 3 services: board, traces, chips
  const pin = new T.BoxGeometry(0.05, 0.035, 0.03);
  const pcb = paint(512, 1132, (x, w, h) => {
    x.fillStyle = "#07393d";
    x.fillRect(0, 0, w, h);
    x.strokeStyle = "#e0a27e";
    x.lineWidth = 3;
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 80; i++) {
      let X = r() * w,
        Y = r() * h;
      x.beginPath();
      x.moveTo(X, Y);
      const a = (r() < 0.5 ? -1 : 1) * (20 + r() * 50),
        b = 40 + r() * 170;
      x.lineTo(X, (Y += b));
      x.lineTo((X += a), (Y += Math.abs(a)));
      x.lineTo(X, (Y += b * 0.5));
      x.stroke();
      x.fillStyle = "#ffc29c";
      x.beginPath();
      x.arc(X, Y, 6, 0, 7);
      x.fill();
    }
  });
  mesh(slab(1.98, 4.38, 0.2, 0.04, 0.01), deep, L[2]);
  mesh(
    face(1.94, 4.34, 0.18),
    new T.MeshStandardMaterial({ map: pcb, roughness: 0.4, metalness: 0.3, envMap: env, envMapIntensity: 0.6 }),
    L[2],
    0,
    0,
    0.022,
  );
  (
    [
      ["NestJS", 1.15, 1.15, -0.2, 1.25, 120],
      ["RabbitMQ", 1.3, 0.72, 0.15, 0.05, 92],
      ["Node.js", 0.8, 0.8, -0.45, -0.98, 122],
      ["Webhooks", 0.72, 0.44, 0.52, -0.85, 92],
      ["Wallet", 0.72, 0.44, 0.52, -1.5, 110],
    ] as [string, number, number, number, number, number][]
  ).forEach(([s, w, h, x, y, z]) => {
    box3(w, h, 0.03, 0.1, black, L[2], x, y, 0.07);
    label(s, w, h, L[2], x, y, 0.122, "#d8efe9", z);
    for (let i = 0, n = Math.floor(h / 0.09); i < n; i++)
      for (const q of [-1, 1])
        mesh(pin, steel, L[2], x + q * (w / 2 + 0.025), y - h / 2 + 0.06 + (i * (h - 0.12)) / (n - 1), 0.035);
  });
  // 4 data: cells
  mesh(slab(1.96, 4.34, 0.2, 0.025, 0.008), dark, L[3]);
  (
    [
      ["PostgreSQL", 1.78, 1.3, 1.4],
      ["MongoDB", 1.78, 1.3, 0],
      ["Firestore", 1.78, 1.3, -1.4],
    ] as [string, number, number, number][]
  ).forEach(([s, w, h, y], i) => {
    box3(w, h, 0.12, 0.13, [wine, bone, deep][i], L[3], 0, y, 0.07);
    label(s, w, h, L[3], -0.08, y, 0.139, i === 1 ? "#052024" : "#effaf7", 74);
    box3(0.1, 0.5, 0.02, 0.14, steel, L[3], 0.79, y, 0.07);
  });
  // 5 delivery: chassis, back plate, cameras
  {
    const o = rr(2.22, 4.62, 0.32);
    o.holes.push(rr(2.04, 4.44, 0.24, new T.Path()));
    const g = new T.ExtrudeGeometry(o, {
      depth: 0.24,
      bevelSize: 0.025,
      bevelThickness: 0.025,
      bevelSegments: 3,
      curveSegments: 12,
    });
    mesh(g, steel, L[4], 0, 0, 0);
    mesh(slab(2.2, 4.6, 0.3, 0.05), mat("#0b4249", 0.35, 0.3, { envMapIntensity: 0.9 }), L[4], 0, 0, -0.01);
    label("Docker|Azure|Firebase", 1.7, 1.9, L[4], 0, -0.3, 0.03, "#d8efe9", 104);
    box3(1.05, 1.05, 0.22, 0.09, deep, L[4], 0.45, 1.6, -0.07);
    for (const [x, y] of [
      [0.22, 1.83],
      [0.68, 1.83],
      [0.22, 1.37],
    ]) {
      const c = mesh(new T.CylinderGeometry(0.19, 0.19, 0.1, 40), steel, L[4], x, y, -0.14);
      c.rotation.x = Math.PI / 2;
      const d = mesh(new T.CylinderGeometry(0.155, 0.155, 0.11, 40), black, L[4], x, y, -0.142);
      d.rotation.x = Math.PI / 2;
    }
    const f = mesh(new T.CircleGeometry(0.07, 24), bone, L[4], 0.68, 1.37, -0.118);
    f.rotation.y = Math.PI;
    const nm = label("Sadiq", 1.2, 0.5, L[4], 0, -1.5, -0.038, "#d8efe9", 170);
    nm.rotation.y = Math.PI;
  }
  // screws and assembly axes
  const screws = [],
    axes = [];
  for (const x of [-0.92, 0.92])
    for (const y of [-2.1, 2.1]) {
      const s = mesh(new T.CylinderGeometry(0.05, 0.05, 0.05, 20), steel, phone, x, y, 0);
      s.rotation.x = Math.PI / 2;
      const t = mesh(new T.CylinderGeometry(0.022, 0.022, 0.2, 10), steel, s, 0, 0.1, 0);
      screws.push(s);
      const a = mesh(
        new T.BoxGeometry(0.012, 0.012, 1),
        new T.MeshBasicMaterial({ color: C("#ff9a6b") }),
        phone,
        x,
        y,
        0,
      );
      a.castShadow = false;
      axes.push(a);
    }

  /* ---------- dust: bright points that open into bokeh ---------- */
  const N = 230,
    dp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    dp[i * 3] = (Math.random() - 0.5) * 20;
    dp[i * 3 + 1] = (Math.random() - 0.5) * 14;
    dp[i * 3 + 2] = -5 + Math.random() * 17;
  }
  const dg = new T.BufferGeometry();
  dg.setAttribute("position", new T.BufferAttribute(dp, 3));
  const dust = new T.Points(dg, new T.PointsMaterial({ color: C("#ffd0b0").multiplyScalar(2.4), size: 0.035 }));
  dust.frustumCulled = false;
  S.add(dust);

  /* ---------- depth of field: one gather pass over colour + depth ---------- */
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
  rt.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
  const U = {
    c: { value: rt.texture },
    d: { value: rt.depthTexture },
    px: { value: new T.Vector2() },
    f: { value: 10 },
    a: { value: 1 },
    m: { value: 16 },
    nf: { value: new T.Vector2(0.5, 80) },
    t: { value: 0 },
    v: { value: 1 },
  };
  const post = new T.ShaderMaterial({
    uniforms: U,
    depthTest: false,
    depthWrite: false,
    vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `
varying vec2 u;uniform sampler2D c,d;uniform vec2 px,nf;uniform float f,a,m,t,v;
float z(vec2 p){float n=texture2D(d,p).x;return nf.x*nf.y/(nf.y-n*(nf.y-nf.x));}
float coc(float q){return clamp((abs(q-f)/q-.022)*a,0.,1.)*m;}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){float cz=z(u),cs=coc(cz),tot=1.,r=m*.06;vec3 col=texture2D(c,u).rgb;
 float an=h(gl_FragCoord.xy)*.25;
 for(int i=0;i<110;i++){if(r>m)break;an+=2.39996323;vec2 p=u+vec2(cos(an),sin(an))*px*r;vec3 s=min(texture2D(c,p).rgb,vec3(6.));float sz=z(p),ss=coc(sz);
  if(sz>cz)ss=clamp(ss,0.,cs*2.);float k=smoothstep(r-1.5,r+.5,ss);col+=mix(col/tot,s,k);tot+=1.;r+=m*m*.0046/r;}
 col/=tot;vec2 q=u-.5;col*=1.-dot(q,q)*1.1*v;
 col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);col=pow(clamp(col,0.,1.),vec3(1./2.2));
 col+=(h(gl_FragCoord.xy+fract(t)*91.)-.5)*.035;
 gl_FragColor=vec4(col,1.);}`,
  });
  const qs = new T.Scene();
  {
    const q = new T.Mesh(new T.PlaneGeometry(2, 2), post);
    q.frustumCulled = false;
    qs.add(q);
  }
  const qc = new T.Camera();

  /* ---------- shots: one per section, interpolated by scroll ---------- */
  let K: Shot[] = [],
    Ys: number[] = [],
    tall = false,
    w = 1,
    h = 1,
    q = Math.min(devicePixelRatio || 1, 1.75);
  const TH = 154;
  type Shot = Record<string, any>;
  type Vec3 = [number, number, number];
  function layout() {
    w = cv.clientWidth;
    h = cv.clientHeight;
    const A = w / h;
    tall = innerWidth < 900;
    R.setPixelRatio(q);
    R.setSize(w, h, false);
    const W = Math.round(w * q),
      H = Math.round(h * q);
    rt.setSize(W, H);
    U.px.value.set(1 / W, 1 / H);
    U.m.value = Math.min(H * 0.021, 30);
    cam.aspect = A;
    const hw = 4.555 * A,
      z = -1.1,
      far = (17 - z) / 17; // half-width of frame at the phone, 17 units away
    const nm = A < 0.95 ? nameA : nameB;
    nameA.visible = nameB.visible = false;
    nm.visible = true;
    S.userData.nm = nm;
    const sz = Math.min((hw * 2 * far * (tall ? 0.9 : 0.8)) / nm.userData.w, (tall ? 4.9 : 6.6) / nm.userData.n);
    nm.scale.setScalar(sz);
    nm.userData.y = 4.555 * far * (tall ? 0.8 : 0.76) - sz * 0.74;
    nm.position.set(-hw * far * (tall ? 0.9 : 0.9), nm.userData.y, z);
    const gap = 1.75,
      s = (o: Shot): Shot => ({
        th: 0,
        ph: 0,
        d: 17,
        p: [0, 0, 0],
        r: [0, 0, 0],
        t: [0, 0, 0],
        f: [0, 0, 0],
        e: 0,
        a: 2.6,
        sx: tall ? 0 : 0.36,
        sy: tall ? 0.3 : 0,
        b: 0,
        sc: 1,
        ...o,
      });
    const lay = (i: number, th: number, ph: number) =>
      s({
        th,
        ph,
        e: 1,
        d: tall ? Math.max(15, 7.4 / A) : 11.5,
        t: [0, 0, (2 - i) * gap],
        f: [0, 0, (2 - i) * gap],
        a: 3.4,
      });
    const proj = (th: number, ph: number) => s({ th, ph, d: tall ? 18 : 13, f: [0, 0, 0.18], a: 3.6 });
    K = [
      s({
        p: tall ? [hw * 0.34, -2.15, 0.6] : [hw * 0.5, -0.75, 0.8],
        r: [-0.55, -0.42, 0.2],
        f: [0, 0.6, -0.55],
        a: 3,
        sx: 0,
        sy: 0,
        sc: 0,
      }),
      s({ th: 50, ph: 16, e: 1, d: tall ? Math.max(20, 12.5 / A) : 19, a: 1.1 }),
      lay(0, 40, 8),
      lay(1, 53, 10),
      lay(2, 52, 14),
      lay(3, 54, 9),
      lay(4, 50, 12),
      proj(-24, 6),
      proj(20, -5),
      proj(-16, 12),
      proj(24, 4),
      s({
        th: TH,
        ph: -4,
        d: 17,
        p: ((u) => [u * Math.cos((TH * Math.PI) / 180), tall ? -1.5 : -0.5, -u * Math.sin((TH * Math.PI) / 180)])(
          tall ? hw * 0.42 : hw * 0.42,
        ),
        r: [0.12, 0.5, -0.16],
        a: 2,
        b: 1.5,
        sc: 0,
        f: [-1.0 * Math.sin((TH * Math.PI) / 180), 0, -1.0 * Math.cos((TH * Math.PI) / 180)],
        sx: 0,
        sy: tall ? 0.1 : 0,
      }),
    ];
    {
      // closing words face the last camera
      const a = (TH * Math.PI) / 180,
        c = Math.cos(a),
        n = Math.sin(a),
        rx = -hw * 0.95,
        sz = tall ? Math.min((hw * 1.7) / hello.userData.w, 2.4) : Math.min((hw * 0.9) / hello.userData.w, 2.9),
        ry = tall ? 2.2 : 2.1,
        bk = -1.4;
      hello.userData.y = ry;
      hello.scale.setScalar(sz);
      hello.rotation.y = a;
      hello.position.set(rx * c + bk * n, ry, -rx * n + bk * c);
    }
    Ys = [...document.querySelectorAll<HTMLElement>("[data-k]")].map((e) => {
      const b = e.getBoundingClientRect();
      return b.top + scrollY + b.height / 2;
    });
    Ys[11] = document.documentElement.scrollHeight - innerHeight / 2;
  }
  const ease = (t) => {
    t = Math.min(1, Math.max(0, (t - 0.12) / 0.76));
    return t * t * t * (t * (t * 6 - 15) + 10);
  };
  function aim() {
    const y = scrollY + innerHeight / 2;
    let i = 0;
    while (i < Ys.length - 2 && y > Ys[i + 1]) i++;
    return i + Math.min(1, Math.max(0, (y - Ys[i]) / (Ys[i + 1] - Ys[i])));
  }
  const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t),
    v = new T.Vector3(),
    fv = new T.Vector3(),
    tv = new T.Vector3();
  const caps = [...document.querySelectorAll<HTMLElement>("[data-k]")]
    .slice(0, 11)
    .map((e) => e.querySelector<HTMLElement>(".glass")!);
  let cur = 0,
    mx = 0,
    my = 0,
    ox = 0,
    oy = 0;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && !still) {
      mx = e.clientX / innerWidth - 0.5;
      my = e.clientY / innerHeight - 0.5;
    }
  };
  addEventListener("pointermove", onMove);
  function draw(t: number) {
    const i = Math.min(K.length - 2, Math.floor(cur)),
      k = ease(cur - i),
      A = K[i],
      B = K[i + 1],
      s: Shot = {};
    for (const n in A) s[n] = mix(A[n], B[n], k);
    phone.position.set(...(s.p as Vec3));
    phone.rotation.set(...(s.r as Vec3));
    L.forEach((g, j) => {
      g.position.z = rest[j] + s.e * ((2 - j) * 1.75 - rest[j]);
      if (j && j < 4) g.visible = s.e > 0.004;
    });
    screws.forEach((o) => {
      o.position.z = -0.2 - s.e * 4.6;
      o.visible = s.e > 0.004;
    });
    axes.forEach((o) => {
      o.scale.z = Math.max(0.01, s.e * 8);
      o.position.z = -s.e * 0.55;
      o.visible = s.e > 0.02;
    });
    const fade = Math.min(1, Math.max(0, 1 - (cur - 10) * 3));
    wall.material.opacity = fade;
    wall.visible = fade > 0;
    const nm = S.userData.nm;
    nm.position.y = nm.userData.y + Math.min(1, cur) * 9 * (tall ? 1 : 1);
    nm.visible = cur < 0.98;
    const up = Math.min(1, Math.max(0, (cur - 10.72) / 0.26));
    hello.visible = up > 0;
    hello.position.y = hello.userData.y - (1 - up * (2 - up)) * 11;
    const a = ((s.th + ox * 7) * Math.PI) / 180,
      p = ((s.ph - oy * 5) * Math.PI) / 180;
    tv.set(...(s.t as Vec3));
    cam.position
      .set(Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p))
      .multiplyScalar(s.d)
      .add(tv);
    cam.lookAt(tv);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[8] = -s.sx;
    cam.projectionMatrix.elements[9] = -s.sy;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    fv.set(...(s.f as Vec3)).applyMatrix4(cam.matrixWorldInverse);
    U.f.value = -fv.z;
    U.a.value = s.a;
    key.target.position.set(0, 0, s.t[2] * 0.8);
    key.position.set(-7 + s.e * 20, 9 - s.e * 3, 11 - s.e * 2.5 + s.t[2] * 0.8);
    back.intensity = s.b * Math.PI;
    const near = Math.round(cur),
      id = near >= 7 && near <= 10 ? near - 6 : 0;
    if (scrM.emissiveMap !== screens[id]) scrM.emissiveMap = screens[id];
    const swap = cur > 6 && cur < 10.6 ? Math.min(1, Math.pow(Math.abs(cur - Math.floor(cur) - 0.5) * 2.6, 1.4)) : 1;
    scrM.emissiveIntensity = 0.62 * swap;
    caps.forEach((e, j) => {
      e.style.opacity = Math.min(1, Math.max(0, 2.1 - Math.abs(cur - j) * 3.4)).toFixed(2);
      e.style.visibility = +e.style.opacity > 0 ? "" : "hidden";
    });
    if (!still) {
      dust.rotation.y = t * 0.00003;
      dust.position.y = Math.sin(t * 0.00016) * 0.3;
      U.t.value = t * 0.001;
    }
    R.setRenderTarget(rt);
    R.render(S, cam);
    R.setRenderTarget(null);
    R.render(qs, qc);
  }
  let last = 0,
    slow = 0,
    n = 0,
    dirty = true;
  let raf = 0;
  function tick(t: number) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(80, t - last);
    last = t;
    const to = aim(),
      old = cur;
    cur = still ? to : cur + (to - cur) * (1 - Math.exp(-dt / 110));
    if (Math.abs(to - cur) < 0.0004) cur = to;
    ox += (mx - ox) * 0.05;
    oy += (my - oy) * 0.05;
    if (still && old === cur && !dirty) return;
    dirty = false;
    draw(t);
    if (++n > 20) {
      slow = slow * 0.95 + dt * 0.05;
      if (slow > 27 && q > 0.8 && n > 70) {
        q = Math.max(0.8, q * 0.8);
        n = 0;
        slow = 0;
        layout();
      }
    }
  }
  const ro = new ResizeObserver(() => {
    layout();
    dirty = true;
  });
  ro.observe(document.body);
  ro.observe(cv);
  layout();
  cur = aim();
  draw(0);
  root.classList.add("live");
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    removeEventListener("pointermove", onMove);
    root.classList.remove("live");
    caps.forEach((e) => {
      e.style.opacity = "";
    });
    S.traverse((o) => {
      const m = o as T.Mesh;
      m.geometry?.dispose();
      (m.material as T.Material)?.dispose?.();
    });
    screens.forEach((t) => t.dispose());
    pcb.dispose();
    env.dispose();
    rt.dispose();
    R.dispose();
  };
}
