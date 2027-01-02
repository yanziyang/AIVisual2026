// Daybreak | Offline CPU renderer. Build instructions in Making Daybreak.html.
// Usage: day.exe width time_seconds output.ppm [samples] [pass]
// Omit pass for final color, or use 1 for clay, 2 for normals, 3 for occlusion.
// Scene units follow the head. Y is up and the camera looks along negative Z.
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#define F(i, n) for (int i = 0; i < (n); i++)
const float pi = 3.14159265f, tau = pi * 2;
float min(float x, float y) { return x < y ? x : y; }
float max(float x, float y) { return x > y ? x : y; }
float sat(float x) { return min(1, max(0, x)); }
float sq(float x) { return x * x; }
float sm(float a, float b, float x) {
  x = sat((x - a) / (b - a));
  return x * x * (3 - 2 * x);
}
float g(float x, float w) { return expf(-sq(x / w)); }
float G(float x, float y, float w, float h) { return expf(-sq(x / w) - sq(y / h)); }
float root(float x) { return sqrtf(max(0, x)); }
struct V {
  float x, y, z;
  V(float X = 0, float Y = 0, float Z = 0) : x(X), y(Y), z(Z) {}
  V operator+(V a) const { return V(x + a.x, y + a.y, z + a.z); }
  V operator-(V a) const { return V(x - a.x, y - a.y, z - a.z); }
  V operator*(float a) const { return V(x * a, y * a, z * a); }
  V operator*(V a) const { return V(x * a.x, y * a.y, z * a.z); }
  float dot(V a) const { return x * a.x + y * a.y + z * a.z; }
  V cross(V a) const { return V(y * a.z - z * a.y, z * a.x - x * a.z, x * a.y - y * a.x); }
  float len() const { return sqrtf(dot(*this)); }
  V unit() const { return *this * (1 / max(.0000001, len())); }
  V ry(float a) const { return V(x * cosf(a) + z * sinf(a), y, z * cosf(a) - x * sinf(a)); }
  V rx(float a) const { return V(x, y * cosf(a) - z * sinf(a), z * cosf(a) + y * sinf(a)); }
  V rz(float a) const { return V(x * cosf(a) - y * sinf(a), y * cosf(a) + x * sinf(a), z); }
};
template <class T> T mix(T a, T b, float t) { return a + (b - a) * t; }
uint32_t hash32(uint32_t x) {
  x ^= x >> 16;
  x *= 0x7feb352d;
  x ^= x >> 15;
  x *= 0x846ca68b;
  return x ^ (x >> 16);
}
float hash(uint32_t x) { return (hash32(x) >> 8) * (1.f / 16777216); }
int seed;
float rnd() { return hash(++seed); }
float noise(float x, float y) {
  int i = floorf(x), j = floorf(y);
  unsigned k = i + j * 65537u;
  float u = sm(0, 1, x - i), v = sm(0, 1, y - j);
  return mix(mix(hash(k), hash(k + 1), u), mix(hash(k + 65537), hash(k + 65538), u), v);
}
enum { SKIN = 1, EYE, LID, LASH, BROW, HAIR, GOLD, STONE, VELVET, MOUTH, NECK, PEARL };
struct Pixel {
  float z;
  V n, p;
  float u, v;
  int m;
};
struct Vert {
  V p, n, s;
  float u, v;
};
int W, H;
Pixel *buf;
V *rgb;
float exposure;
float t, yaw, pitch, roll, span, ox, oy, blink, smile, brow, lookx, looky, sun;
V rot(V p) { return p.ry(yaw).rx(pitch).rz(roll); }
float jx, jy, lx, ly;
V proj(V p) {
  V q = rot(p);
  float k = H / span * 6 / (7 - q.z);
  return V(W * .5f + (q.x - ox) * k + jx + lx * (q.z - .91),
           H * .5f - (q.y - oy) * k + jy + ly * (q.z - .91), q.z);
}
// Retain the closest fragment, with local coordinates for procedural shading.
void tri(Vert a, Vert b, Vert c, int m) {
  V A = a.s, B = b.s, C = c.s;
  int l = max(0, ceilf(min(A.x, min(B.x, C.x)))), r = min(W - 1, max(A.x, max(B.x, C.x)));
  int top = max(0, ceilf(min(A.y, min(B.y, C.y)))), bot = min(H - 1, max(A.y, max(B.y, C.y)));
  if (l > r || top > bot)
    return;
  V e = B - A, f = C - A;
  float d = e.x * f.y - e.y * f.x;
  if (fabsf(d) < 1e-8)
    return;
  float ix = f.y / d, iy = -f.x / d, jx = -e.y / d, jy = e.x / d;
  for (int y = top; y <= bot; y++)
    for (int x = l; x <= r; x++) {
      float i = (x - A.x) * ix + (y - A.y) * iy, j = (x - A.x) * jx + (y - A.y) * jy, k = 1 - i - j;
      if (i < -.00001 || j < -.00001 || k < -.00001)
        continue;
      Pixel &p = buf[y * W + x];
      float z = A.z + e.z * i + f.z * j;
      if (z <= p.z)
        continue;
      p = {z,
           a.n * k + b.n * i + c.n * j,
           a.p * k + b.p * i + c.p * j,
           a.u * k + b.u * i + c.u * j,
           a.v * k + b.v * i + c.v * j,
           m};
    }
}
Vert grid[1024 * 1024];
template <class Fn> void mesh(int w, int h, int m, Fn fn, float val = -1) {
  int s = w + 1;
  F (j, h + 1)
    F (i, s) {
      Vert &a = grid[j * s + i];
      float u = float(i) / w, v = float(j) / h;
      a.p = fn(u, v);
      a.s = proj(a.p);
      a.u = u;
      a.v = val < 0 ? v : val;
    }
  F (j, h + 1)
    F (i, s) {
      int k = j * s + i;
      Vert &a = grid[k];
      a.n = (grid[k + (i < w)].p - grid[k - (i > 0)].p)
                .cross(grid[k + s * (j < h)].p - grid[k - s * (j > 0)].p)
                .unit();
      if (i && j) {
        tri(grid[k - s - 1], grid[k - s], a, m);
        tri(grid[k - s - 1], a, grid[k - 1], m);
      }
    }
}
template <class Fn, class Width>
void strand(int count, int m, float val, Fn fn, Width width, int sides = 5) {
  V x(0, 0, 1);
  mesh(
      sides, count, m,
      [&](float u, float v) {
        V p = fn(v), n = (fn(min(1, v + .001)) - fn(max(0, v - .001))).unit();
        if (u == 0) {
          if (fabsf(x.dot(n)) > .99)
            x = V(1, 0, 0);
          x = (x - n * x.dot(n)).unit();
        }
        return p + (x * cosf(tau * u) + n.cross(x) * sinf(tau * u)) * width(v);
      },
      val);
}
void ball(V c, V r, int m, float val = 0, int size = 28) {
  mesh(
      size, size / 2, m,
      [=](float u, float v) {
        float a = (v - .5) * pi;
        return c + V(cosf(a) * sinf(u * tau), sinf(a), cosf(a) * cosf(u * tau)) * r;
      },
      val);
}
float radius(float y) {
  return .842 * root(1 - sq((y - .13) / 1.26)) * (1 - .125 * sm(-.29, -1.12, y));
}
float seam(float x) {
  return -.635 + .052 * sq(x / .29) * smile - .006 * g(x, .046) + .006 * g(x - .087, .046);
}
float lip(float x, float y) {
  float f = sm(.3 + .035 * smile, .075, x), h = y - seam(x);
  return sm(.33 + .03 * smile, .23, x) *
         sm(.006, -.008, fabsf(h) - f * (h > 0 ? .063 + .024 * g(x - .075, .051) : .099));
}
// Add local depth offsets to a stack of elliptical rings.
float sculpt(float x, float y) {
  float a = fabsf(x), h = y - seam(a), r = sm(.34 + .04 * smile, .075, a);
  float z = .05 * G(a - .31, y - .28, .255, .11) - .106 * G(a - .347, y - .09, .24, .14) +
            (.081 + .035 * smile) * G(a - .44, y + .193 - .055 * smile, .24, .19) +
            .125 * G(a, y + .59, .37, .23) + .155 * G(a, y + .92, .25, .15) +
            .148 * G(a, y + .076, .11, .325) + .233 * G(a, y + .268, .128, .114) +
            .114 * G(a - .122, y + .314, .071, .068) - .047 * G(a - .09, y + .351, .048, .024) +
            .046 * G(a, y + .36, .044, .072) + .013 * G(a - .04, y + .47, .021, .08);
  z += r * (.055 * g(h - .033, .051) + .069 * g(h + .049, .064) - .028 * g(h, .012)) -
       .016 * G(a - .29 - .03 * smile, h, .035, .03);
  return z;
}
float base(float y) { return .14 + .199 * sm(-.45, -1.12, y); }
float depth(float y) { return .8 * root(1 - sq((y - .13) / 1.26)); }
float face(float x, float y) {
  float c = root(1 - sq(x / radius(y)));
  return base(y) + depth(y) * c + sculpt(x, y) * sm(0, .5, c);
}
V on(float x, float y, float d = 0) { return V(x, y, face(x, y) + d); }
float eyeline(float u) { return .076 + .024 * u; }
float aperture(float u, int s) {
  return (1 - u * u) * (s > 0 ? .099f * (1 - .24 * u) : -.059f) * (1 - blink) * (1 - .14 * smile);
}
float eyeY(float u, int s) { return eyeline(u) + aperture(u, s) - .048 * blink * (1 - u * u); }
V eyePt(int side, float u, float y) {
  float x = .346 + .209 * u;
  return V(side * x, y,
           face(x, y) + .00025 +
               (.103 - .017 * u) * (1 - u * u) * (1 - .48 * sm(.78, 1, fabsf(u))) -
               .85 * sq(y - eyeline(u)));
}
// Surface patches for both lids meet the eye along a shared boundary.
void head() {
  mesh(800, 640, SKIN, [](float u, float v) {
    float y = -1.1299 + v * 2.5198, a = (u - .5) * tau, c = cosf(a), x = radius(y) * sinf(a);
    return V(x, y, base(y) + depth(y) * c + sculpt(x, y) * sm(0, .5, c));
  });
  strand(
      120, MOUTH, 0,
      [](float v) {
        float x = (v - .5) * (.58 + .07 * smile);
        return on(x, seam(fabsf(x)), .004);
      },
      [](float v) { return .0055 * powf(sinf(pi * v) + .00001, .5); });
  for (int side = -1; side <= 1; side += 2) {
    mesh(124, 54, EYE, [=](float u, float v) {
      u = u * 2 - 1;
      return eyePt(side, u, mix(eyeY(u, -1), eyeY(u, 1), v));
    });
    for (int s = -1; s <= 1; s += 2) {
      mesh(124, 48, LID, [=](float u, float v) {
        u = u * 2 - 1;
        float b = eyeY(u, s), x = .346 + .209 * u,
              y = b + s * v * (s > 0 ? .173 + .05 * blink : .154);
        float z = face(x, y), lift = (eyePt(side, u, b).z - face(x, b)) *
                                     mix(1.f, sm(1, .81, fabsf(u)), sm(0, .59, v));
        return V(side * x, y,
                 z + .00009 + lift * (1 - sm(0, .99, v)) +
                     (1 - u * u) * (((.009 * g(v - .13, .15) - .006 * g(v - .67, .091)) *
                                     sm(1, .76, fabsf(u))) *
                                    sm(1, .65, v)));
      });
      strand(
          104, LASH, s > 0 ? .1 : .7,
          [=](float v) {
            float u = v * 2 - 1;
            return eyePt(side, u, eyeY(u, s)) + V(0, 0, .006);
          },
          [=](float v) { return (.001 + (s > 0 ? .016 : .002) * sqrtf(v)) * sm(1, .92, v); });
    }
    F (h, 105) {
      float u = -.93 + 1.91 * (h + rnd()) / 105, b = eyeY(u, 1),
            l = (.052 + .063 * rnd()) * (.66 + .4 * u);
      V p = eyePt(side, u, b);
      strand(
          8, LASH, rnd() * .2,
          [=](float v) {
            return p + V(side * (.44 + .41 * u) * v, (.72 * v * v - .24 * v - .67 * blink * v),
                         v - .37 * v * v) *
                           l;
          },
          [](float v) { return .0027 * (1 - .91 * v); }, 4);
    }
    F (h, 625) {
      float u = rnd(), w = rnd() - .5;
      strand(
          6, BROW, rnd(),
          [=](float v) {
            float k = u + .087 * v, x = .142 + .018 * sinf(5 * u + 13 * w) + .46 * k,
                  y = .315 + .076 * sinf(k * 3.18) - .053 * k + (brow + .013 * side) * (1 - k) +
                      (.062 * w + .036 * v) * (1 - k * k);
            return on(side * x, y, .002 + .003 * sinf(pi * v));
          },
          [](float v) { return .0033 * (1 - .94 * v) * (.32 + .68 * sm(0, .25, v)); }, 3);
    }
    strand(
        34, MOUTH, 0,
        [=](float v) { return on(side * (.058 + .102 * v), -.359 + .023 * sinf(v * pi), .002); },
        [](float v) { return .013 * sm(0, .27, v) * sm(1, .55, v); });
    ball(V(.79 * side, -.18, .05), V(.154, .25, .106), SKIN);
  }
  mesh(112, 80, NECK, [](float u, float v) {
    float a = u * tau, r = .356 + .41 * powf(1 - v, 5) + .065 * v;
    return V(r * sinf(a), -1.97 + 1.37 * v, r * cosf(a) - .07);
  });
}
V key, fill, rim, hero;
// Material response in linear light. Freckles use head-local coordinates.
V shade(Pixel a) {
  V p = a.p, n = rot(a.n.unit()), view = (V(0, 0, 7) - rot(p)).unit();
  if (n.dot(view) < 0)
    n = n * (-1);
  if (a.m == LID) {
    float x = p.x, y = p.y, e = .0004;
    V normal =
        rot(V(face(x - e, y) - face(x + e, y), face(x, y - e) - face(x, y + e), 2 * e).unit());
    n = mix(normal, n, sm(0, .11, a.u) * sm(1, .89, a.u) * sm(1, .76, a.v)).unit();
  }
  float x = p.x, y = p.y, b = fabsf(x), u = a.u, v = a.v, D = n.dot(view);
  V l = (hero - rot(p)), l0 = l.unit();
  float hot = .218 / (.033 + l.dot(l));
  float light = sat((n.dot(key) + .35) * .74), edge = powf(1 - D, 3);
  float fres = powf(sat(n.dot(rim)), 2) * (.29 + edge * 2.25);
  V h = (view + key).unit(), R = n * (2 * D) - view;
  V sky(.22, .44, .78), fire(1, .45, .124), white(1, .84, .63);
  float spec = .044, shine = 39, ao = 1;
  V al(.27, .091, .048), extra;
  float freckles = 0;
  if (a.m == SKIN || a.m == LID || a.m == NECK) {
    float mask = sm(.23, .62, p.z), cheek = G(b - .427, y + .16, .24, .174) * mask,
          eye = G(b - .35, y - .118, .242, .16) * mask;
    float micro = noise(440 * x, 440 * y), cloud = noise(x * 28, y * 28);
    float h = y - seam(b);
    float lipmask = lip(b, y) * mask;
    al = mix(al, V(.4, .063, .047), .61 * cheek + .31 * G(b, y + .28, .12, .11) * mask);
    al = mix(al, V(.32, .039, .038) * (1 + .24 * tanhf(-h * 56)), lipmask);
    al = al * (.92 + .11 * cloud + .086 * micro + .07 * (noise(x * 8, y * 8) - .5));
    ao = (1 - .43 * eye) * (1 - .52 * sm(.63, .98, y)) *
         (1 - .62 * G(b, y + .37, .177, .052) * mask) * (1 - .54 * lipmask * g(h, .019));
    if (a.m == NECK)
      ao = .26 + .48 * sm(-.76, -1.51, y);
    if (a.m == LID) {
      float f = sm(0, .2, u) * sm(1, .83, u);
      al = mix(al, V(.094, .018, .031),
               f * sm(.87, .17, v) * (y > eyeY(2 * u - 1, 1) - .003 ? 1 : .34));
      extra = fire * (.058 * f * g(v - .28, .18) * sq(cloud));
    }
    float freckleMask = sm(-.282, -.104, y) * sm(.06, -.043, y) * mask;
    F (k, 3) {
      float X = x * (28 + 9 * k) + k * 22, Y = y * (28 + 9 * k);
      int i = floorf(X), j = floorf(Y);
      unsigned q = i * 5431u + j * 41177u;
      float f = sq(X - i - .21 - .58 * hash(q)) + sq(Y - j - .21 - .58 * hash(q + 1));
      float fleck = sm(.037 * sq(hash(q + 2)), 0, f) * freckleMask;
      if (hash(q + 3) > .82)
        freckles += fleck;
      else
        al = al * (1 - .37 * fleck);
    }
    extra = extra +
            V(1, .53, .125) * (freckles * (.23 + 1.1 * sun + .52 * light +
                                           4 * sun * powf(sat(cosf(15 * x + 27 * y + t * 3)), 18)));
    spec = (.039 + .072 * lipmask + .032 * g(x, .15)) * (.49 + micro);
    shine = 42 + lipmask * 56;
  } else if (a.m == EYE) {
    float dx = b - .346 - (x > 0 ? 1 : -1) * lookx + .004, dy = y - .081 - looky;
    float r = sqrtf(dx * dx + dy * dy) / .117, ang = atan2f(dy, dx);
    float fibre = noise(ang * 45, r * 3) + .42 * noise(ang * 118, r * 5);
    fibre += .31 * noise(ang * 86 + 3 * noise(ang * 12, r * 2), r * 16) - .09;
    V iris = mix(V(.024, .23, .24), V(.37, .79, .51), sat(.7 - dy * 5 + fibre * .36));
    iris = iris * (.23 + fibre * .85) * sm(1, .79, r) * sm(.49, .525, r);
    iris = iris + V(.44, .22, .036) * (g(r - .5, .084) * fibre);
    al = mix(iris * .44 + V(.007, .009, .017), V(.57, .46, .433), sm(.97, 1.02, r));
    ao = (.155 + .57 * sm(1, .28, v) * sm(0, .19, u) * sm(1, .88, u)) * (.74 + .26 * sm(0, .21, v));
    n = rot(V((x - (x > 0 ? .346 : -.346)) * 3.74, (y - .08) * 3.74, 1).unit());
    float X = (x > 0 ? u : 1 - u) - .5 * lookx;
    extra = V(1, .97, .86) * (3 * G(X - .398, y - .123 - looky * .47, .026, .012) +
                              G(X - .473, y - .136 - looky * .47, .013, .006)) +
            sky * (.5 * G(X - .62, y - .052 - looky * .48, .018, .007));
    extra = extra + white * (.23 * g(v - .043, .017) * g(u - .48, .26)) + iris * (.105 * ao) +
            fire * (hot * .75 * powf(sat(n.dot((view + l0).unit())), 660));
    spec = .03;
    shine = 260;
  } else if (a.m == GOLD) {
    float da = R.dot(key), db = R.dot(rim);
    V col = V(1, .53, .129) * (.057 + 1.4 * sm(.31, .99, R.y) + .31 * sm(-.28, -1, R.y) +
                               .74 * g(R.y + .24, .064) + .77 * edge);
    return col + white * (powf(sat(da), 21) * 7 + g(R.x + .58, .058) * sm(0, .42, R.y) * 2) +
           fire * (powf(sat(db), 8) * 8 + hot * powf(sat(R.dot(l0)), 15) * 4);
  } else if (a.m == STONE || a.m == PEARL) {
    al = V(.009, .235, .254);
    extra = V(.018, .56, .62) * (.12 + sun * .51 + edge);
    spec = 1;
    shine = 90;
  } else if (a.m == VELVET) {
    al = V(.006, .043, .073) * (.74 + noise(x * 324, y * 324) * .5);
    spec = .055;
    shine = 16;
  } else if (a.m == HAIR || a.m == BROW || a.m == LASH) {
    al = V(.014, .006, .012) * (.45 + v);
    spec = a.m == HAIR ? .033 : .012;
    shine = 56;
    fres *= a.m == HAIR ? .76 : .23;
  } else
    return V(.019, .002, .004);
  V tint = mix(V(1, .72, .6), V(1, .81, .61), sun);
  V diffuse = tint * (1.67 * light * light + .16) + sky * (.27 + .59 * sat(n.dot(fill))) +
              fire * (hot * sat(.35 + n.dot(l0)));
  float gloss = powf(sat(n.dot(h)), shine) * spec;
  return al * diffuse * ao + extra + white * (gloss * ao) +
         mix(sky, fire, sun) * fres * (.27 + sun * .41) + sky * (edge * .062) +
         fire * (hot * spec * powf(sat(n.dot((view + l0).unit())), shine));
}
void crown();
void dress() {
  crown();
  ball(V(0, .49, -.29), V(1.014, 1.088, 1.011), HAIR);
  for (int s = -1; s <= 1; s += 2) {
    V ear(.884 * s, -.305, .21);
    ball(ear, V(.077, .077, .072), GOLD);
    ball(ear + V(0, 0, .046), V(.052, .052, .048), STONE);
    for (int k = 0; k < 2; k++)
      strand(
          96, GOLD, 0,
          [=](float v) {
            float a = tau * v;
            return ear + V((.19 - .038 * k) * sinf(a), (.292 - .052 * k) * (cosf(a) - 1), .02)
                             .ry(.37 * s)
                             .rz(.07 * s + .045 * sinf(t * 3));
          },
          [=](float v) { return k ? .006 : .014; }, 9);
    F (i, 13) {
      float a = i * .18 - 1.08;
      ball(ear + V(.19 * sinf(a), .292 * (-cosf(a) - 1), .02)
                     .ry(.37 * s)
                     .rz(.07 * s + .045 * sinf(t * 3)),
           V(.016, .021, .016), GOLD);
    }
  }
  mesh(160, 42, VELVET, [](float u, float v) {
    float a = tau * u, r = .435 + 1.46 * powf(1 - v, 2.23);
    return V(r * sinf(a), -2.19 + .94 * v - .096 * cosf(a), r * cosf(a));
  });
  F (i, 8)
    strand(
        150, GOLD, 0,
        [=](float v) {
          float a = tau * v, r = .44 + 1.46 * powf(i * .065, 2.23);
          return V(r * sinf(a), -1.25 - .0611 * i - .096 * cosf(a), r * cosf(a));
        },
        [=](float) { return i % 3 ? .006 : .016; });
}

unsigned char encode(float x) {
  x = max(0, x);
  return 255 * powf(sat((x * (2.51f * x + .03f)) / (x * (2.43f * x + .59f) + .14f)), .45455f) +
         .499f;
}
void pose();
void finish();
V background(int, int);
float contact(int, int);
int main(int argc, char **argv) {
  W = atoi(argv[1]);
  H = W * 9 / 16;
  float time = atof(argv[2]);
  int count = argc > 4 ? atoi(argv[4]) : 1;
  V *sum = (V *)calloc(W * H, sizeof(V));
  buf = (Pixel *)calloc(W * H, sizeof(Pixel));
  rgb = (V *)calloc(W * H, sizeof(V));
  F (pass, count) {
    float s = (pass + .5f) / count;
    t = time + (s - .5f) * .018;
    pose();
    jx = count == 1 ? 0 : fmodf(.5f + pass * .618034f, 1.f) - .5f;
    jy = count == 1 ? 0 : fmodf(.5f + pass * .414214f, 1.f) - .5f;
    float a = pass * 1.85398, r = count == 1 ? 0 : sqrtf(s) * 3.65f / span;
    lx = r * cosf(a);
    ly = r * sinf(a);
    F (i, W * H) {
      buf[i].z = -99;
      buf[i].m = 0;
    }
    seed = 132;
    head();
    dress();
    F (y, H)
      F (x, W) {
        int i = y * W + x;
        rgb[i] = buf[i].m ? shade(buf[i]) * contact(x, y) : background(x, y);
      }
    if (argc > 5) {
      int mode = atoi(argv[5]);
      F (y, H)
        F (x, W) {
          int i = y * W + x;
          Pixel &p = buf[i];
          if (!p.m) {
            rgb[i] = V(.009, .016, .027);
            continue;
          }
          V n = rot(p.n.unit());
          if (n.z < 0)
            n = n * (-1);
          float lambert = sat(.29 + .71 * n.dot(V(-.63, .51, .58)));
          float ao = contact(x, y);
          rgb[i] = V(.69, .625, .55) * ((.09 + .81 * lambert) * ao);
          if (mode == 2)
            rgb[i] = (n + V(1, 1, 1)) * .29;
          if (mode == 3)
            rgb[i] = V(.76, .79, .83) * sq(ao);
        }
    } else
      finish();
    F (i, W * H)
      sum[i] = sum[i] + rgb[i] * (1.f / count);
  }
  FILE *f = fopen(argv[3], "wb");
  fprintf(f, "P6\n%d %d\n255\n", W, H);
  F (i, W * H) {
    V p = sum[i];
    putc(encode(p.x), f);
    putc(encode(p.y), f);
    putc(encode(p.z), f);
  }
  fclose(f);
  fprintf(stderr, "%.3f s\n", clock() / float(CLOCKS_PER_SEC));
}

V bez(V a, V b, V c, V d, float t) {
  float z = 1 - t;
  return a * (z * z * z) + b * (3 * z * z * t) + c * (3 * z * t * t) + d * (t * t * t);
}
// Cubic guide curves carry a moving frame for the swept hair.
void crown() {
  seed = 909;
  ball(V(-.13, 1.214, -.355), V(.88, .751, .755), HAIR);
  for (int s = -1; s <= 1; s += 2) {
    F (i, 34) {
      float u = i / 33.f, k = .055 * rnd(), w = .076 + .019 * rnd(), phase = tau * rnd();
      V p0 = V(.16 - .32 * u, .719 + .845 * u, .859 - .55 * u);
      V p1 = V(s * (.38 + .38 * u), .606 + 1.08 * u + .16 * s, .98 - .5 * u);
      V p2 = V(s * (1.055 + .176 * u), .56 + .94 * u + .09 * s, .654 - .57 * u);
      V p3 = V(s * (.853 + .04 * u), -.09 + 1.05 * u, -.135);
      auto loc = [=](float v) {
        return bez(p0, p1, p2, p3, v) +
               V(0, k + .009 * sinf(phase + v * 16), .014 * cosf(v * 25 + phase));
      };
      strand(
          72, HAIR, rnd(), loc, [=](float v) { return w * (1 + .037 * cosf(v * 114 + phase)); },
          12);
      F (j, 14) {
        float a = rnd() * tau, b = 3 * rnd(), z = w * (.97 + .12 * rnd());
        strand(
            66, HAIR, rnd(),
            [=](float v) {
              V N = (loc(v + .001) - loc(v)).unit(), X = N.cross(V(0, 0, 1)).unit();
              float f = a + b * v + .19 * sinf(21 * v + phase);
              return loc(v) + (X * cosf(f) + X.cross(N) * sinf(f)) * z;
            },
            [](float v) { return .0021; }, 3);
      }
      if (i == 4 || i == 14 || i == 25)
        F (j, 4) {
          float v = .47 + .14 * s + .003 * i + j * .009;
          V N = (loc(v + .001) - loc(v)).unit(), X = N.cross(V(0, 0, 1)).unit();
          strand(
              33, GOLD, 0,
              [=](float u) {
                return loc(v) + (X * cosf(u * tau) + X.cross(N) * sinf(u * tau)) * (w + .005);
              },
              [](float) { return .006; }, 6);
        }
    }
    F (i, 15) {
      float u = rnd(), k = .2 * rnd(), j = rnd() * .056;
      strand(
          90, HAIR, rnd(),
          [=](float v) {
            float r = .043 + .019 * v, a = v * 12 + u * 2;
            return V(s * (.825 + k + r * cosf(a) + v * v * .07 * sinf(t * 2 + u)),
                     .685 - v * (1.08 + j * 4) - u * .28, .475 + r * sinf(a) - .15 * u);
          },
          [=](float v) { return (.006 + .011 * j) * sm(1, .68, v); }, 4);
    }
  }
  for (int s = -1; s <= 1; s += 2)
    F (k, 3)
      strand(
          110, GOLD, 0,
          [=](float v) {
            float a = v * 1.46;
            return V(s * .918 * sinf(a), .545 + .172 * sinf(v * pi) + .042 * k - .27 * v,
                     .994 * cosf(a));
          },
          [=](float) { return k == 1 ? .012 : .005; }, 7);
  V center(0, .554, 1.016);
  strand(
      64, GOLD, 0,
      [=](float v) {
        float a = tau * v;
        return center + V(.088 * sinf(a) * (.78 - .24 * cosf(a)), .132 * cosf(a), 0);
      },
      [](float v) { return .012; }, 9);
  ball(center, V(.056, .106, .046), STONE, 0, 18);
  F (i, 4)
    ball(V(0, .392 - .033 * i, face(0, .392 - .033 * i) + .008), V(1, 1, 1) * (.016 - .003 * i),
         GOLD);
}

float beat(float a, float b) { return sm(a, b, t); }
float lid(float at) { return sm(at - .094, at, t) * sm(at + .193, at + .019, t); }
V mote(float q) {
  return V(-1.58 + 1.16 * sm(.08, 2.94, q) + 1.37 * sm(3.42, 6.76, q) - .96 * sm(7.2, 10.91, q) +
               .06 * sinf(q * 3),
           -.55 + .923 * sm(.2, 3, q) - .633 * sm(3.3, 5.94, q) + .52 * sm(6, 8.74, q) +
               2.4 * sm(8.2, 11.79, q) + .09 * cosf(3 * q),
           1.46 + .25 * cosf(q * 1.37));
}
// Animate the eye targets independently of the head and camera.
void pose() {
  sun = beat(9.38, 11.51);
  float reveal = beat(7.98, 12.6), settle = beat(12.85, 18.9);
  float pan = beat(3.66, 7.95), start = beat(-1.7, 3.85);
  yaw = -.61 + .45 * start + .61 * pan - .51 * beat(7.75, 12.68) + .175 * settle +
        .024 * sinf(t * 1.37);
  pitch = .151 - .12 * beat(1, 3.62) + .084 * beat(3.62, 5.68) - .32 * beat(6.28, 10.91) +
          .18 * beat(12, 15.86) + .011 * sinf(2 * t);
  roll = -.064 + .138 * pan - .105 * reveal + .125 * settle;
  span = .64 + .53 * start + .61 * pan + 2.38 * reveal - 1.69 * settle;
  ox = -.64 + .326 * start + .612 * pan - .325 * reveal + .105 * settle;
  oy = -.01 + .103 * start - .277 * pan + .35 * beat(6.11, 10.4) + .076 * reveal - .243 * settle +
       .023 * cosf(1.64 * t);
  blink = max(max(1 - beat(2.63, 3.19), lid(6.54)),
              max(lid(13.52), beat(9.85, 10.31) * (1 - beat(10.59, 11.04))));
  smile = .26 * beat(3.4, 5.7) - .22 * beat(6, 7.3) + .88 * beat(10.58, 14.94) +
          .11 * sinf(t * 3) * beat(14, 16);
  brow = .038 * beat(2.54, 3.09) - .032 * beat(3.17, 4.2) + .024 * beat(6, 7) -
         .036 * beat(9.67, 10.25) + .045 * beat(10.46, 11.15) - .04 * beat(12, 15);
  lookx = -.038 + .024 * beat(3.56, 3.77) + .048 * beat(4.55, 4.87) + .009 * beat(6.42, 6.69) -
          .048 * beat(8.15, 9.4) - .006 * beat(13.4, 13.68);
  looky = .015 - .032 * beat(3.25, 5.31) + .024 * beat(6.38, 6.78) + .029 * beat(7.94, 9.3) -
          .033 * beat(13.36, 13.74);
  key = V(-.62 + .34 * sun, .51 + .24 * sun, .58).unit();
  rim = V(.73, .35, -.46).unit();
  fill = V(.88, .05, .32).unit();
  hero = mote(t);
  exposure = .37 + .21 * start + .17 * pan + .26 * sun + .54 * g(t - 10.81, .32);
}
// Screen-space occlusion from a spiral of 24 depth comparisons.
float contact(int x, int y) {
  Pixel &p = buf[y * W + x];
  if (p.m == GOLD || p.m == STONE || p.m == EYE)
    return 1;
  float z = p.z, amount = 0, scale = span / H;
  V n = rot(p.n.unit());
  if (n.z < 0)
    n = n * (-1);
  F (j, 24) {
    float r = (j + .6f) / 24;
    r = .002 + .114 * r * r;
    float a = j * 2.39996, dx = r * cosf(a), dy = r * sinf(a);
    int i = x + roundf(dx / scale), k = y - roundf(dy / scale);
    if (i < 0 || i >= W || k < 0 || k >= H)
      continue;
    float dz = buf[k * W + i].z - z;
    if (dz < -.14 || dz > .29)
      continue;
    V d(dx, dy, dz);
    amount += max(0, n.dot(d.unit()) - .096) * sm(.27, .048, d.len());
  }
  return max(.37, 1 - amount * .062);
}
V background(int x, int y) {
  float X = (x - jx - W * .5) * span / H + ox * .47, Y = (H * .5 - y + jy) * span / H + oy * .46;
  float a = atan2f(Y, X) + .078 * t, r = sqrtf(X * X + sq(Y - .18));
  float cloud = noise(X * 1.5 + t * .035, Y * 1.5) + .4 * noise(X * 4, Y * 4 - .065 * t);
  V c = V(.002, .005, .017) + V(.028, .135, .217) * ((.54 + .55 * cloud) * g(r, 1.86));
  c = c + V(1, .372, .084) * (sun * (.123 + .159 * cloud) * g(r - 1.52, .57) * sm(-2.2, 1.23, Y));
  float ray = powf(.5 + .5 * cosf(a * 98), 12);
  float ring = g(r - 1.622, .009) + .36 * g(r - 1.71, .022) + .54 * g(r - 1.85, .007) +
               ray * sm(1.73, 1.76, r) * sm(1.87, 1.8, r);
  c = c + V(1, .41, .107) * ((.083 + sun) * ring +
                             .235 * sun * powf(.5 + .5 * sinf(16 * a), 10) * g(r - 1.71, .52));
  return c;
}
void spark(V c, float r, V color, float fall = 1) {
  int b = r * 2.8 + 1;
  for (int y = max(0, c.y - b); y <= min(H - 1, c.y + b); y++)
    for (int x = max(0, c.x - b); x <= min(W - 1, c.x + b); x++) {
      int i = y * W + x;
      if (buf[i].z > c.z)
        continue;
      float q = (sq(x - c.x) + sq(y - c.y)) / sq(r);
      rgb[i] = rgb[i] + color * mix(expf(-q), sm(1.05, .69, q), fall);
    }
}
void blur(V *a, V *b, int w, int h, int radius) {
  F (y, h) {
    V s;
    for (int x = -radius; x < w; x++) {
      if (x + radius < w)
        s = s + a[y * w + x + radius];
      if (x > radius)
        s = s - a[y * w + x - radius - 1];
      if (x >= 0)
        b[x * h + y] = s * (1.f / (min(w - 1, x + radius) - max(0, x - radius) + 1));
    }
  }
}
void finish() {
  seed = 825;
  V light(1, .509, .097);
  F (i, 820) {
    float a = rnd() * tau, r = 1.14 + 2.93 * rnd(), z = -1.3 + 3.45 * rnd(),
          speed = .03 + .117 * rnd();
    V c(r * sinf(a + .044 * t), fmodf(8 * rnd() + speed * t + sun * .58, 8) - 4, z);
    float k = H / span * 6 / (7 - z);
    c = V(W * .5 + (c.x - ox) * k, H * .5 - (c.y - oy) * k, z);
    float b = .001 + .006 * sq(rnd()), radius = b + .008 * sq(z - .83);
    float strength = (.1 + sq(sinf(i + .94 * t)) * (.74 + sun)) *
                     sm(.74, 1.18, hypotf((c.x - W * .5) / k, (c.y - H * .5) / k));
    spark(c, max(1, k * radius),
          mix(light, V(.27, .84, 1), rnd() > .83 ? 1.f : 0.f) * (strength * b / radius), .73);
  }
  // A radial release of gold dust on the orchestral accent.
  F (i, 560) {
    float a = rnd() * tau, age = t - 10.5 - .37 * rnd(),
          r = .41 + (1 - expf(-max(0, age) * .88)) * (1.1 + 3.3 * rnd());
    V p(cosf(a) * r, .19 + sinf(a) * r, -.4 + .69 * rnd());
    float k = H / span * 6 / (7 - p.z);
    V pos(W * .5 + (p.x - ox) * k, H * .5 - (p.y - oy) * k, p.z);
    spark(pos, k * (.002 + .014 * rnd()), light * (6 * sm(0, .14, age) * sm(3.76, .37, age)), .25);
  }
  F (i, 128) {
    float age = rnd(), q = t - .88 * age;
    V p = mote(q) + V(rnd() - .5, rnd() - .5, rnd() - .5) * (.26 * age);
    float k = H / span * 6 / (7 - p.z);
    V c(W * .5 + (p.x - ox) * k, H * .5 - (p.y - oy) * k, p.z);
    spark(c, k * (.001 + .006 * rnd()), light * (4 * sq(1 - age)), .32);
  }
  float k = H / span * 6 / (7 - hero.z);
  V c(W * .5 + (hero.x - ox) * k, H * .5 - (hero.y - oy) * k, hero.z);
  spark(c, k * .159, light * .16, 0);
  spark(c, k * .05, light * 1.76, 0);
  spark(c, k * .017, V(11, 9, 5), 0);
  // Four downsampled bloom scales.
  int w = W / 4, h = H / 4;
  V *a = (V *)calloc(w * h, sizeof(V)), *b = (V *)calloc(w * h, sizeof(V));
  F (y, h)
    F (x, w) {
      V s;
      F (j, 4)
        F (i, 4) {
          V p = rgb[(4 * y + j) * W + 4 * x + i];
          s = s + p * sm(.39, 1.81, max(p.x, max(p.y, p.z)));
        }
      a[y * w + x] = s * .0625;
    }
  F (j, 4) {
    int r = max(1, h * (.003 * powf(3.6, j)));
    F (it, 2) {
      blur(a, b, w, h, r);
      blur(b, a, h, w, r);
    }
    F (y, H)
      F (x, W) {
        int l = min(w - 2, x / 4), u = min(h - 2, y / 4);
        V *s = a + l + u * w;
        rgb[y * W + x] = rgb[y * W + x] + mix(mix(s[0], s[1], x * .25f - l),
                                              mix(s[w], s[w + 1], x * .25f - l), y * .25f - u) *
                                              .099;
      }
  }
  free(a);
  free(b);
  F (y, H)
    F (x, W) {
      float vx = (x - W * .5f) / W, vy = (y - H * .5f) / H;
      float vign = 1 - .96 * vx * vx - .54 * vy * vy;
      V &p = rgb[y * W + x];
      p = p * mix(V(.596, .806, 1), V(1, .974, .94), .21 + .79 * sun);
      p = p * (vign * exposure * beat(-.05, .82) * (1 - beat(16.78, 17.98)));
    }
}
