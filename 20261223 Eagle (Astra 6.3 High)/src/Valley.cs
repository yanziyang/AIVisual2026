using static System.MathF;
using V = System.Numerics.Vector3;
using System.Runtime.CompilerServices;
partial class Flight
{
    static float sat(float f) => Math.Clamp(f, 0, 1);
    static float lerp(float a, float b, float t) => a + (b - a) * t;
    static float smooth(float a, float b, float t)
    {
        t = sat((t - a) / (b - a));
        return t * t * (3 - 2 * t);
    }
    static float sq(float a) => a * a;
    static float hash(int x, int y)
    {
        uint a = (uint)(x * 14278303 + y * 13345391);
        a = (a ^ (a >> 15)) * 0x2c1b3c6d;
        a = (a ^ (a >> 12)) * 0x297a2d39;
        return (a ^ (a >> 15)) * (1f / 4294967296f);
    }
    static float N(float x, float z)
    {
        int i = (int)Floor(x), j = (int)Floor(z);
        float u = x - i, v = z - j;
        u = u * u * (3 - 2 * u);
        v = v * v * (3 - 2 * v);
        return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
    }
    static float river(float z) => 32 * Sin((z - 405) / 60) + 24 * Sin(z / 116);
    static float width(float z) => 18 + 5 * Sin(z * .037f) + 3 * Sin(z * .079f) + 48 * smooth(545, 770, z) + 4 * Cos(z * .017f);
    static float bank(float x, float z) => Abs(x - river(z)) - width(z);
    static float ground(float x, float z)
    {
        float b = bank(x, z) + 7 * (N(x * .071f, z * .071f) - .5f) + 2 * (N(x * .31f, z * .31f) - .5f);
        float q = Max(b, 0);
        float n = N(x / 120, z / 120), r = Abs(N(x / 61, z / 61) * 2 - 1), m = N(x * .059f, z * .059f);
        float cliffs = smooth(.28f, .74f, n + .25f * r) * smooth(13, 110, q);
        float baseH = b * .127f + Min(q, 30) * (.3f * m + .12f * N(x * .24f, z * .24f));
        float h = baseH + smooth(24, 230, q) * (n * .45f + .24f * r) * q + cliffs * (44 * r + 19 * m + 6 * N(x / 6, z / 6) + 10 * n);
        h += smooth(0, 18, q) * (.9f * N(x, z) + 1.3f * N(x * .41f, z * .41f));
        h += smooth(50, 105, q) * 69 * smooth(145, 30, z) * smooth(-50, -130, x);
        h *= 1 - .66f * smooth(680, 1200, z);
        return h;
    }
    const int A = 1152, Z = 2112, Off = 240;
    static readonly float[] Ht = new float[2 * A * Z], Shadow = new float[2 * A * Z];
    static readonly V[] Tint = new V[2 * A * Z];
    static int idx(int x, int z) => (z + Off) * 2 * A + x + A;
    static float h(int x, int z) => Ht[idx(Math.Clamp(x, -A, A - 1), Math.Clamp(z, -Off, Z - Off - 1))];
    static float shade(float x, float z) => Shadow[idx((int)x, (int)z)];
    record struct Tree(V p, float height, int kind, V tint);
    class Block
    {
        public V p; public float radius; public int step, x, z; public List<Tree> trees = new(); public List<(V p, V c)[]> stones = new();
    }
    static List<Block> blocks = new();
    static readonly V sun = V.Normalize(new V(.228f, .31f, 1));
    static void Build()
    {
        Parallel.For(-Off, Z - Off, z => { for (int x = -A; x < A; x++) Ht[idx(x, z)] = ground(x, z); });
        // Horizon test along the incoming light. Blurred transitions suggest scattered light.
        Parallel.For(-Off, Z - Off, z =>
        {
            for (int x = -A; x < A; x++)
            {
                float y = h(x, z), occ = 0;
                for (float k = 2; k < 310; k = k * 1.16f + 1)
                    occ = Max(occ, (h(x + (int)(k * .228f), z + (int)k) - y) / k);
                Shadow[idx(x, z)] = 1 - smooth(.24f, .53f, occ) * .80f;
            }
        });
        var rnd = new Random(9843);
        float R() => rnd.NextSingle();
        for (int z = -192; z < 1824; z += 48)
        for (int x = -1104; x < 1104; x += 48)
        {
            var b = new Block() { x = x, z = z, step = (Abs(x + 24) < 312 && z < 864) ? 1 : (Abs(x + 24) < 600 && z < 1152) ? 2 : 4 };
            float lo = 9999, hi = -999;
            for (int j = 0; j <= 48; j += 2)
            for (int i = 0; i <= 48; i += 2)
            {
                lo = Min(lo, h(x + i, z + j));
                hi = Max(hi, h(x + i, z + j));
            }
            b.p = new V(x + 24, (hi + lo) * .5f + 7, z + 24);
            b.radius = 38 + (hi - lo) * .5f + 12;
            blocks.Add(b);
            if (z > 1152 || Abs(x) > 720)
                continue;
            for (int j = 0; j < 270; j++)
            {
                float X = x + R() * 48, F = z + R() * 48;
                int u = (int)X, w = (int)F;
                float y = lerp(lerp(h((int)Floor(X), w), h((int)Floor(X) + 1, w), X - Floor(X)), lerp(h((int)Floor(X), w + 1), h((int)Floor(X) + 1, w + 1), X - Floor(X)), F - w), population = N(X * .024f, F * .024f) * .62f + N(X * .073f, F * .073f) * .38f;
                if (y < .52f || y > 180 + population * 130 || Abs(h(u + 1, w) - h(u - 1, w)) + Abs(h(u, w + 1) - h(u, w - 1)) > 4 || population < .19f + .48f * R())
                    continue;
                float size = (4 + 13 * R()) * (.52f + .78f * population) * (.4f + .6f * smooth(.6f, 4, y));
                int k = (int)(R() * 4);
                bool gold = N(X * .036f + 16, F * .036f) > .66f && y < 75;
                if (gold)
                {
                    k += 4;
                    size *= .78f;
                }
                float l = shade(X, F), v = .74f + .38f * R();
                V c = (gold ? V.Lerp(new(233, 92, 25), new(255, 208, 65), R()) : V.Lerp(new(28, 68, 64), new(106, 135, 66), R())) * v;
                c = V.Lerp(gold ? new V(98, 67, 53) : new V(21, 46, 54), c, l);
                b.trees.Add(new(new(X, y - size * .105f, F), size, k, c));
                // Project a tapering crown onto the bank.
                for (int a = 0; a < size * 2.75f; a++)
                {
                    int zz = w - a, xx = u - (int)(a * .228f);
                    if (zz <= -Off)
                        break;
                    float rad = size * .17f * (1 - a / (size * 3.2f)) + .65f;
                    for (int i = (int)-rad; i <= rad; i++)
                    {
                        int t = idx(xx + i, zz);
                        Shadow[t] = Min(Shadow[t], .20f + .35f * Abs(i) / rad + .20f * a / (size * 2.75f));
                    }
                }
            }
        }
        Parallel.For(-Off, Z - Off, z =>
        {
            for (int x = -A; x < A; x++)
            {
                float y = h(x, z);
                V norm = V.Normalize(new(h(x - 1, z) - h(x + 1, z), 2, h(x, z - 1) - h(x, z + 1)));
                float light = shade(x, z), m = N(x * .062f, z * .062f), j = hash(x, z), f = N(x * .26f, z * .26f);
                float grass = smooth(.55f, .9f, norm.Y + .24f * (m - .5f)) * smooth(220, 115, y);
                V rock = V.Lerp(new(80, 70, 80), new(177, 152, 133), .58f * f + .42f * m);
                V meadow = V.Lerp(new(62, 100, 68), new(203, 167, 70), sat(m * .95f + .3f * f - .13f));
                V color = V.Lerp(rock, meadow, grass);
                color = V.Lerp(new V(196, 171, 139) * (.8f + .32f * f), color, smooth(.35f, 2.3f, y));
                color = V.Lerp(color, new V(233, 222, 214), smooth(238, 286, y + norm.Y * 62 + 24 * f));
                float direct = sat(.18f + 1.21f * V.Dot(sun, norm)) * light;
                color *= new V(.44f, .52f, .62f) + new V(.92f, .76f, .45f) * direct;
                Tint[idx(x, z)] = color * (.76f + .39f * j) + new V(6, 12, 26) * (1 - direct);
            }
        });
        MakeTrees();
        Rocks();
    }
    // Small hand-built alpha atlases with a luminance channel for backlit branch tips.
    const int TW = 192, TH = 384;
    static byte[][] trees = new byte[8][];
    static void MakeTrees()
    {
        for (int k = 0; k < 8; k++)
        {
            var rng = new Random(583 + k);
            float R() => rng.NextSingle();
            var p = trees[k] = new byte[TW * TH];
            void dab(float x, float y, float r, float c)
            {
                for (int j = MaxI(0, (int)(y - r)); j <= MinI(TH - 1, (int)(y + r)); j++)
                    for (int i = MaxI(0, (int)(x - r)); i <= MinI(TW - 1, (int)(x + r)); i++)
                    if (sq(i - x) + sq(j - y) < sq(r))
                        p[j * TW + i] = (byte)Math.Clamp((int)c, 1, 255);
            }
            float lean = R() * 11 - 5;
            for (int i = 2; i < TH; i++)
                dab(96 + lean * (1 - i / 384f), i, 1.2f + i * .008f, 55);
            bool gold = k >= 4;
            for (int b = 0; b < (gold ? 140 : 156); b++)
            {
                float t = R(), y = (gold ? 89 : 14) + t * (gold ? 197 : 280), w = (gold ? 69 * Pow(Sin(t * 2.73f), .53f) : (4 + 76 * Pow(t, .82f))) * (.42f + R() * .61f);
                float side = R() < .5f ? -1 : 1, drop = (gold ? -34 : 5 + 42 * t) * (R() + .6f), c = (.94f - t * .54f) * 96 + R() * 43;
                for (float a = 0; a <= 1; a += .028f)
                {
                    float u = 96 + lean * (1 - y / 384) + a * w * side, v = y + a * drop - sq(a) * (gold ? 10 : 4 + t * 9);
                    dab(u, v, (1 - a) * 2 + 1, 56);
                    if (gold && a < .68f)
                        continue;
                    for (int j = 0; j < 4; j++)
                    {
                        float dx = (R() - .5f) * (gold ? 22 : 7), dy = (R() - .5f) * (gold ? 32 : 12) * (1.3f - a * .6f);
                        dab(u + dx, v + dy, gold ? 1 + R() * 4 : .9f + R() * 1.6f, c + R() * 47 - dy * 2 + a * 24);
                    }
                }
            }
        }
    }
    static int MaxI(int x, int y) => Math.Max(x, y);
    static int MinI(int x, int y) => Math.Min(x, y);
}
