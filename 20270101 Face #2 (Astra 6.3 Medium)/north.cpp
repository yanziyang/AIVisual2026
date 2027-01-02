// True North | Offline CPU renderer. Build instructions in Making True North.html.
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
  return .858 * root(1 - sq((y - .13) / 1.26)) *
         (1 + .208 * sm(-.31, -.91, y) + .33 * sm(-.86, -1.11, y));
}
float seam(float x) {
  return -.631 - .013 * sq(x / .35) + .088 * sq(x / .35) * smile + .005 * cosf(31 * x);
}
float lip(float x, float y) {
  float h = y - seam(x);
  return sm(.367, .29, x) * sm(.02, -.012, fabsf(h) - sm(.392, .1, x) * (h > 0 ? .045 : .069));
}
float sculpt(float x, float y) {
  float a = fabsf(x), h = y - seam(a);
  float z = .106 * G(a - .32, y - .257 - .066 * a, .29, .134) -
            .128 * G(a - .353, y - .084, .235, .121) + .101 * G(a - .5, y + .128, .229, .168) -
            .041 * G(a - .537, y + .414, .131, .142) + .145 * G(a, y + .54, .375, .267) +
            .22 * G(a, y + .92, .349, .184) + .189 * G(a, y + .062, .112, .382) +
            .259 * G(a, y + .277, .126, .147) + .137 * G(a - .133, y + .333, .077, .075) -
            .054 * G(a - .103, y + .371, .054, .025) + .064 * G(a, y + .387, .056, .072) +
            .011 * G(a - .044, y + .47, .021, .086);
  z += sm(.38, .14, a) * (.045 * g(h - .028, .04) + .061 * g(h + .032, .046) - .027 * g(h, .011)) -
       .025 * G(a - .343, h, .061, .046) -
       .018 * G(a - .262 + (y + .44) * .61, y + .48, .032, .173) -
       .01 * G(a - .046 - .18 * (y - .31), y - .326, .018, .094);
  return z;
}
float base(float y) { return .14 + .199 * sm(-.45, -1.12, y); }
float depth(float y) { return .8 * root(1 - sq((y - .13) / 1.26)); }
float face(float x, float y) {
  float c = root(1 - sq(x / radius(y)));
  return base(y) + depth(y) * c + sculpt(x, y) * sm(0, .5, c);
}
V on(float x, float y, float d = 0) { return V(x, y, face(x, y) + d); }
float eyeline(float u) { return .075 - .007 * u; }
float aperture(float u, int s) {
  return (1 - u * u) * (s > 0 ? .066f * (1 - .24 * u) : -.049f) * (1 - blink) * (1 - .14 * smile);
}
float eyeY(float u, int s) { return eyeline(u) + aperture(u, s) - .048 * blink * (1 - u * u); }
V eyePt(int side, float u, float y) {
  float x = .346 + .179 * u;
  return V(side * x, y,
           face(x, y) + .00025 +
               (.078 - .014 * u) * (1 - u * u) * (1 - .48 * sm(.78, 1, fabsf(u))) -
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
        float x = (v - .5) * (.702 + .033 * smile);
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
        float b = eyeY(u, s), x = .346 + .179 * u,
              y = b + s * v * (s > 0 ? .114 + .042 * blink : .143);
        float z = face(x, y), lift = (eyePt(side, u, b).z - face(x, b)) *
                                     mix(1.f, sm(1, .81, fabsf(u)), sm(0, .59, v));
        return V(side * x, y,
                 z + .00009 + lift * (1 - sm(0, .98, v)) +
                     (1 - u * u) * (((.006 * g(v - .13, .15) - .003 * g(v - .67, .091)) *
                                     sm(1, .76, fabsf(u))) *
                                    sm(1, .65, v)));
      });
      strand(
          104, LASH, s > 0 ? .1 : .7,
          [=](float v) {
            float u = v * 2 - 1;
            return eyePt(side, u, eyeY(u, s)) + V(0, 0, .006);
          },
          [=](float v) { return (.001 + (s > 0 ? .007 : .001) * sqrtf(v)) * sm(1, .92, v); });
    }
    F (h, 105) {
      float u = -.93 + 1.91 * (h + rnd()) / 105, b = eyeY(u, 1),
            l = (.019 + .028 * rnd()) * (.66 + .4 * u);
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
    F (h, 922) {
      float u = rnd(), w = rnd() - .5;
      strand(
          6, BROW, rnd(),
          [=](float v) {
            float k = u + .087 * v, x = .142 + .018 * sinf(5 * u + 13 * w) + .46 * k,
                  y = .222 + .062 * sinf(k * 2.67) - .018 * k + (brow + .013 * side) * (1 - k) +
                      (.124 * w + .026 * v) * (1 - k * k);
            if (side < 0 && fabsf(x - .438f - .31f * (y - .26f)) < .018)
              return on(side * x, y, -.04);
            return on(side * x, y, .009 + .004 * sinf(pi * v));
          },
          [](float v) { return .0048 * (1 - .94 * v) * (.32 + .68 * sm(0, .25, v)); }, 3);
    }
    strand(
        34, MOUTH, 0,
        [=](float v) { return on(side * (.069 + .114 * v), -.377 + .024 * sinf(v * pi), .002); },
        [](float v) { return .013 * sm(0, .27, v) * sm(1, .55, v); });
    ball(V(.79 * side, -.18, .05), V(.154, .25, .106), SKIN);
  }
  mesh(112, 80, NECK, [](float u, float v) {
    float a = u * tau, r = .48 + .41 * powf(1 - v, 5) + .065 * v;
    return V(r * sinf(a), -1.97 + 1.37 * v, r * cosf(a) - .07);
  });
}
V key, fill, rim, hero;
// Material response in linear light. Skin details use head-local coordinates.
V shade(Pixel a) {
  V p = a.p, n = rot(a.n.unit()), view = (V(0, 0, 7) - rot(p)).unit();
  if (n.dot(view) < 0)
    n = n * (-1);
  if (a.m == LID) {
    float x = p.x, y = p.y, e = .0004;
    V normal =
        rot(V(face(x - e, y) - face(x + e, y), face(x, y - e) - face(x, y + e), 2 * e).unit());
    n = mix(normal, n, sm(0, .17, a.u) * sm(1, .83, a.u) * sm(1, .76, a.v)).unit();
  }
  float x = p.x, y = p.y, b = fabsf(x), u = a.u, v = a.v, D = n.dot(view);
  V l = (hero - rot(p)), l0 = l.unit();
  float hot = .218 / (.033 + l.dot(l));
  float light = sat((n.dot(key) + .35) * .74), edge = powf(1 - D, 3);
  float fres = powf(sat(n.dot(rim)), 2) * (.29 + edge * 2.25);
  V h = (view + key).unit(), R = n * (2 * D) - view;
  V sky(.22, .44, .78), fire(1, .45, .124), white(1, .84, .63);
  float spec = .044, shine = 39, ao = 1;
  V al(.36, .145, .082), extra;
  float freckles = 0;
  if (a.m == SKIN || a.m == LID || a.m == NECK) {
    float mask = sm(.23, .62, p.z), cheek = G(b - .427, y + .16, .24, .174) * mask,
          eye = G(b - .35, y - .118, .242, .16) * mask;
    float micro = noise(440 * x, 440 * y), cloud = noise(x * 28, y * 28);
    float h = y - seam(b);
    float lipmask = lip(b, y) * mask;
    al = mix(al, V(.452, .121, .086), .61 * cheek + .31 * G(b, y + .28, .12, .11) * mask);
    al = mix(al, V(.324, .093, .072) * (1 + .24 * tanhf(-h * 56)), lipmask);
    al = al * (.92 + .11 * cloud + .086 * micro + .07 * (noise(x * 8, y * 8) - .5));
    ao = (1 - .43 * eye) * (1 - .52 * sm(.63, .98, y)) *
         (1 - .62 * G(b, y + .37, .177, .052) * mask) * (1 - .54 * lipmask * g(h, .019));
    if (a.m == NECK)
      ao = .26 + .48 * sm(-.76, -1.51, y);
    if (a.m == LID) {
      float f = sm(0, .2, u) * sm(1, .83, u);
      al = al * (1 - .26 * f * sm(.7, 0, v));
    }
    // Weathering, forehead lines and an old scar through the left brow.
    float crease = 0;
    F (j, 3)
      crease +=
          g(y - .447 - .064 * j - .017 * cosf(9 * x + j * .48) - .007 * cloud, .006) * g(x, .415);
    F (j, 3)
      crease += g(y - .044 + .051 * j - (b - .56) * (.21 - .2 * j), .005) *
                G(b - .611, y - .01, .081, .099);
    float scar =
        g(x + .438 + .31 * (y - .26) + .004 * cloud, .013) * G(x + .44, y - .284, .16, .179);
    al = mix(al, V(.67, .39, .267), .37 * scar);
    al = al * (1 - .183 * crease) * (.96 + .08 * noise(x * 81, y * 81));
    float beardLine = -.42 + .61 * powf(min(1, b / .82), 3);
    al = al * (1 - .73 * sm(beardLine + .051, beardLine - .12, y) * sm(.197, .364, b));

    spec = (.039 + .072 * lipmask + .032 * g(x, .15)) * (.49 + micro);
    shine = 42 + lipmask * 56;
  } else if (a.m == EYE) {
    float dx = b - .346 - (x > 0 ? 1 : -1) * lookx + .004, dy = y - .081 - looky;
    float r = sqrtf(dx * dx + dy * dy) / .085, ang = atan2f(dy, dx);
    float fibre = noise(ang * 45, r * 3) + .42 * noise(ang * 118, r * 5);
    fibre += .31 * noise(ang * 86 + 3 * noise(ang * 12, r * 2), r * 16) - .09;
    V iris = mix(V(.027, .131, .215), V(.287, .676, .796), sat(.7 - dy * 5 + fibre * .36));
    iris = iris * (.23 + fibre * .85) * sm(1, .79, r) * sm(.49, .525, r);
    iris = iris + V(.44, .22, .036) * (g(r - .5, .084) * fibre);
    al = mix(iris * .44 + V(.007, .009, .017), V(.57, .46, .433), sm(.97, 1.02, r));
    ao = (.155 + .57 * sm(1, .28, v) * sm(0, .19, u) * sm(1, .88, u)) * (.74 + .26 * sm(0, .21, v));
    n = rot(V((x - (x > 0 ? .346 : -.346)) * 3.74, (y - .08) * 3.74, 1).unit());
    float X = (x > 0 ? u : 1 - u) - .5 * lookx;
    extra = V(.85, .97, 1) * (3 * G(X - .398, y - .108 - looky * .55, .017, .007) +
                              G(X - .473, y - .118 - looky * .55, .013, .006)) +
            sky * (.5 * G(X - .62, y - .052 - looky * .48, .018, .007));
    extra = extra + white * (.23 * g(v - .043, .017) * g(u - .48, .26)) + iris * (.105 * ao) +
            fire * (hot * .75 * powf(sat(n.dot((view + l0).unit())), 660));
    extra =
        extra + V(.041, .78, .62) *
                    (sun * .46 * g(y - .109 - .007 * sinf(48 * x + .84 * t) - .32 * looky, .006) *
                     sm(1.05, .68, r));
    spec = .03;
    shine = 260;
  } else if (a.m == GOLD) {
    float da = R.dot(key), db = R.dot(rim);
    V col = V(1, .53, .129) * (.057 + 1.4 * sm(.31, .99, R.y) + .31 * sm(-.28, -1, R.y) +
                               .74 * g(R.y + .24, .064) + .77 * edge);
    return col + white * (powf(sat(da), 21) * 7 + g(R.x + .58, .058) * sm(0, .42, R.y) * 2) +
           fire * (powf(sat(db), 8) * 8 + hot * powf(sat(R.dot(l0)), 15) * 4);
  } else if (a.m == STONE || a.m == PEARL) {
    al = V(.266, .023, .009) * (.74 + .46 * noise(x * 286, y * 286));
    extra = V(.033, .006, .001);
    spec = .022;
    shine = 90;
  } else if (a.m == VELVET) {
    al = V(.014, .033, .057) * (.74 + noise(x * 324, y * 324) * .5);
    spec = .055;
    shine = 16;
  } else if (a.m == HAIR || a.m == BROW || a.m == LASH) {
    float silver = sm(.709, .956, v);
    al = mix(V(.051, .029, .023) * (.39 + v), V(.261, .236, .213), silver);
    spec = a.m == HAIR ? .016 : .009;
    shine = 56;
    fres *= a.m == HAIR ? .056 : .027;
  } else
    return V(.019, .002, .004);
  V tint = mix(V(1, .72, .6), V(.865, .842, .837), sun);
  V diffuse = tint * (1.84 * light * light + .092) + sky * (.27 + .59 * sat(n.dot(fill))) +
              fire * (hot * sat(.35 + n.dot(l0)));
  float gloss = powf(sat(n.dot(h)), shine) * spec;
  return al * diffuse * ao + extra + white * (gloss * ao) +
         mix(sky, V(.114, 1, .787), sun) * fres * (.27 + sun * .41) +
         sky * (edge * (a.m == HAIR ? .008 : .049)) +
         fire * (hot * spec * powf(sat(n.dot((view + l0).unit())), shine));
}
void dress();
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
// Grow whiskers from the actual jaw surface and drape a second set over the upper lip.
void dress() {
  seed = 871;
  for (int side = -1; side <= 1; side += 2) {
    F (i, 6800) {
      float a = -.033 + 1.46 * rnd(), b = rnd(),
            top = -.749 + .442 * sm(.182, .83, a) + .52 * sm(.93, 1.42, a);
      float y = mix(-1.124f, top, b), x = side * radius(y) * sinf(a);
      float z = base(y) + depth(y) * cosf(a) + sculpt(x, y) * sm(0, .5, cosf(a));
      if (fabsf(x) < .33 && y > -.741 + .047 * smile)
        continue;
      float salt = rnd(), len = (.083 + .169 * rnd()) * (1 + .429 * sm(-.67, -1.11, y)),
            curl = .034 * rnd(), w = .004 + .007 * rnd();
      V p(x, y, z - .011), d(side * (-.013 - .021 * a), -len, .084 + .025 * rnd() - .075 * a);
      float shade = salt > .80 - .21 * sm(.42, .12, fabsf(x)) ? .79 + .179 * rnd() : rnd() * .73;
      strand(
          6, HAIR, shade,
          [=](float v) {
            return p + d * v +
                   V(side * curl * sinf(v * 4), 0,
                     .033 * sinf(v * pi) + .053 * sm(-.88, -1.12, y) * v);
          },
          [=](float v) { return w * (1 - .92 * v); }, 3);
    }
    F (i, 1040) {
      float u = rnd(), j = rnd(), a = -.009 + .292 * u,
            y = -.448 - .063 * j - .069 * u * u + .025 * smile * u * u;
      V p = on(a * side, y, -.005);
      float len = .094 + .063 * rnd(), droop = .124 + .046 * u * u + .031 * j;
      strand(
          8, HAIR, rnd() * .898,
          [=](float v) {
            float x = a + len * v;
            return V(side * x,
                     y - droop * v + .052 * smile * v * u + .026 * sinf(v * pi) +
                         .007 * cosf(u * 24) * v,
                     p.z + .059 * sinf(v * pi) + v * (.055 - .15 * u));
          },
          [=](float v) { return .0061 * (1 - .94 * v); }, 3);
    }
  }
  // Wind-combed hair, with silver concentrated over the temples.
  ball(V(0, .39, -.294), V(.917, 1.044, .932), HAIR, .21);
  for (int s = -1; s <= 1; s += 2) {
    F (i, 34) {
      float u = (i + rnd()) / 34, k = .04 * rnd();
      V a(s * (.708 + .13 * u), .81 - .974 * u, .53 - .284 * u);
      V b(s * (.863 + .101 * u), 1.02 - .92 * u, .389);
      V c(s * .882, .823 - .591 * u, -.162), d(s * .662, .568 - .743 * u, -.694);
      auto path = [=](float v) { return bez(a, b, c, d, v); };
      strand(
          22, HAIR, rnd() * .55, path,
          [=](float v) { return (.059 + k) * (.65 + .38 * sinf(pi * v)); }, 8);
      F (j, 14) {
        float r = .106 * rnd(), h = .076 * rnd();
        strand(
            19, HAIR, rnd() * (.86 + .16 * u),
            [=](float v) { return path(v) + V(r * s, h, .028 * r) * sinf(pi * (.21 + v * .7)); },
            [](float v) { return .0037 * (1 - .87 * v); }, 3);
      }
    }
  }
  F (i, 92) {
    float u = rnd(), x = -.79 + 1.56 * u, y = .855 - .301 * sq(x) + .056 * sinf(x * 9),
          z = face(x, y);
    if (fabsf(x) > radius(y))
      z = .51;
    V a(x, y - .166, z - .116), b(x - .074, 1.34 + .236 * rnd() - .44 * x * x, .939 - .52 * x * x),
        c(.82 * x + .44, 1.69 + .19 * rnd() - .41 * x * x, .01),
        d(.59 * x + .25, 1.08 + .28 * rnd(), -.81);
    float phase = rnd() * tau, w = .056 + .053 * rnd();
    auto path = [=](float v) {
      return bez(a, b, c, d, v) +
             V(.064 * sinf(6 * v + phase) * v + .166 * v * v * sinf(t * 2 + phase),
               .041 * sinf(7 * v + phase) * v, 0);
    };
    strand(
        36, HAIR, .53 * rnd(), path,
        [=](float v) { return w * (.46 + .81 * sinf(v * pi)) * (1 - .75 * v); }, 9);
    F (j, 15) {
      float h = rnd() * tau, r = w * (.68 + .86 * rnd());
      strand(
          30, HAIR, rnd() * .857,
          [=](float v) {
            return path(v) + V(cosf(h), sinf(h + v * 2.1), sinf(h)) * r * (.65 + v * .49) +
                   V(.092 * v * v * sinf(2.7 * t + h), .018 * sinf(13 * v + h), 0);
          },
          [](float v) { return .0032 * (1 - .92 * v); }, 3);
    }
  }
  // Woven rust scarf.
  mesh(228, 94, STONE, [](float u, float v) {
    float a = tau * u, h = -1.893 + .856 * v - .036 * cosf(a) + .089 * sinf(2 * a + 4 * v),
          r = .663 + .051 * (1 - v) + .03 * sinf(22 * v + 2 * sinf(a)) + .002 * cosf(284 * a);
    return V(r * sinf(a), h, r * cosf(a));
  });
  // Raised navy greatcoat with a rolled edge and brass fasteners.
  auto coat = [](float u, float v) {
    float a = tau * u, r = .864 + 1.163 * sm(.837, .183, v) + .18 * (1 - v),
          front = powf(max(0, cosf(a)), 5);
    return V(r * sinf(a), -2.41 + v * (1.677 - .904 * front), r * cosf(a) - .067);
  };
  mesh(220, 82, VELVET, coat);
  F (i, 6)
    strand(
        180, i == 3 ? GOLD : VELVET, 0, [=](float u) { return coat(u, 1 - i * .018f); },
        [=](float) { return i == 3 ? .006 : .019; }, 7);
  for (int s = -1; s <= 1; s += 2)
    F (i, 3) {
      V p = coat(s * .089, .924 - i * .113);
      ball(p, V(.049, .049, .047), GOLD);
    }
}
float beat(float a, float b) { return sm(a, b, t); }
float lid(float at) { return sm(at - .094, at, t) * sm(at + .193, at + .019, t); }
void pose() {
  float drift = beat(-2, 5.38), sweep = beat(5.37, 10.76), returning = beat(11.58, 16.87);
  sun = .23 * beat(4, 6.24) + .77 * beat(6.45, 10.02);
  yaw = .729 - .638 * drift - .726 * sweep + .49 * returning + .016 * cosf(t * 1.42);
  pitch = .157 - .092 * drift - .29 * beat(5.84, 9.79) + .233 * returning + .014 * sinf(t * 1.53);
  roll = .072 - .125 * sweep + .072 * returning;
  span = 3.27 - 2.207 * drift + 3.168 * sweep - 1.067 * returning;
  ox = .649 - .517 * drift - .827 * sweep + .546 * returning;
  oy = -.259 + .282 * drift + .249 * sweep - .303 * returning + .017 * sinf(1.23 * t);
  blink = max(max(lid(2.12), lid(6.35)),
              max(lid(12.88), .72 * beat(4.51, 5.11) * (1 - beat(5.38, 5.88))));
  brow = -.028 + .052 * beat(5.38, 6.66) - .028 * beat(10.46, 14);
  smile = -.081 + 1.07 * beat(11.4, 16.4);
  lookx = .024 - .033 * beat(1.94, 2.37) - .025 * beat(5.59, 5.87) + .018 * beat(8, 10.32) +
          .037 * beat(12.68, 13.14);
  looky = -.007 + .018 * beat(2.11, 2.42) - .015 * beat(4.14, 4.93) + .039 * beat(5.58, 6.01) -
          .024 * beat(12.71, 13.35);
  key = V(-.749, .32 + .29 * sun, .58).unit();
  fill = V(.91, .09, .22).unit();
  rim = V(.765, .23, -.443).unit();
  hero = V(-1.26 + .143 * cosf(1.7 * t), -.475 + .048 * sinf(6 * t), 1.28);
  exposure = .659 + .198 * sun + .11 * g(t - 6.63, .27) + .198 * g(t - 9.86, .56);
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
  float X = (x - jx - W * .5) * span / H + ox * .49, Y = (H * .5 - y + jy) * span / H + oy * .53;
  V col = V(.004, .012, .036) + V(.028, .124, .216) * g(Y + .86, 1.328);
  float fog = noise(X * 2.1 - .139 * t, Y * 2.5) + .49 * noise(X * 6 - .27 * t, Y * 6);
  col = col * (.63 + .64 * fog);
  F (i, 3) {
    float u = X + .39 * i + .129 * t - .28 * Y + .12 * sinf(2 * Y + t * .29 + i);
    float arc = .4 + .5 * sinf(u * 1.49 - .324 * t + i * 2) + .14 * sinf(4.6 * u + i) +
                .088 * noise(u * 9, t * .36) + i * .44;
    float h = Y - arc;
    float f =
        noise(u * 23, t * .61) * .5 + noise(u * 71, t * .42) * .18 + noise(u * 5, t * .33) * .55;
    float curtain =
        sm(-.18, .04, h) * expf(-max(0, h) * 2.23) * (.084 + .76 * f * f) + .192 * g(h, .221);
    col = col + mix(V(.01, .724, .469), V(.361, .132, .735), sm(.06, .84, h)) *
                    (curtain * (.07 + sun) * (.62 + .36 * sinf(u * 3 + i)));
  }
  F (j, 2) {
    float u = X + 2.7 * j;
    float peak = -1.124 - .39 * j + .77 * noise(u * 1.63, .28) + .246 * noise(u * 5, 2.3) +
                 .066 * noise(u * 23, 1.26) + .022 * noise(u * 81, .7);
    float snow = sm(.38, .02, peak - Y) *
                 sm(.26, .88, noise((u + Y * .61) * 12, Y * 4) + .18 * noise(52 * u, 64 * Y));
    col = mix(col,
              V(.006, .024, .049) * (.92 - .37 * j) +
                  V(.084, .213, .306) * (snow * (.45 + .54 * sun)),
              sm(peak + .022, peak - .021, Y));
  }
  return col;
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
  F (i, 1600) {
    float z = -2.5 + 4.84 * rnd(), speed = .26 + .632 * rnd();
    float x =
        fmodf(11 * rnd() + (.35 * t + 1.22 * sun) * speed, 11) - 5.5 + .144 * sinf(i + 1.72 * t);
    float y = 4 - fmodf(8 * rnd() + speed * t * .72, 8);
    float k = H / span * 6 / (7 - z), b = .0019 + .008 * sq(rnd()), radius = b + .005 * sq(z - .91);
    V pos(W * .5 + (x - ox) * k, H * .5 - (y - oy) * k, z);
    float value = (.15 + .784 * sq(cosf(i + t * 1.97))) * b / radius *
                  (.086 + .914 * sm(.58, 1.02, hypotf(x, y)));
    spark(pos, max(1, k * radius), V(.72, .919, 1) * value, .33);
  }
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
      p = p * mix(V(1, .834, .743), V(.878, .98, 1), .21 + .79 * sun);
      p = p * (vign * exposure * beat(-.05, .82) * (1 - beat(16.78, 17.98)));
    }
}
