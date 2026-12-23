using V = System.Numerics.Vector3;
using static System.MathF;
partial class Flight
{
    // Local frame: x from shoulder to wing tip, y dorsal, z towards the beak.
    void eagle(V center, V facing, float bank, float beat, float scale, bool small = false, bool reflection = false)
    {
        V Z = V.Normalize(facing), X = V.Normalize(V.Cross(V.UnitY, Z)), Y = V.Cross(Z, X);
        (X, Y) = (X * Cos(bank) - Y * Sin(bank), Y * Cos(bank) + X * Sin(bank));
        float air = trans(V.Distance(center, eye));
        Pt P(V p, V c)
        {
            V world = center + (X * p.X + Y * p.Y + Z * p.Z) * scale;
            if (reflection)
                world.Y *= -1;
            return project(world, V.Lerp(mist, c, air));
        }
        V ivory = new(249, 240, 212), brown = new(70, 45, 37), sepia = new(105, 72, 49), ink = new(33, 26, 32), amber = new(242, 161, 39);
        void ell(V p, V size, V color, int count = 16)
        {
            var row = new Pt[count + 1];
            for (int i = 0; i <= 8; i++)
            {
                float phi = (i - 4) * PI / 8;
                Pt prev = default, old = default;
                for (int j = 0; j <= count; j++)
                {
                    float t = j * 2 * PI / count;
                    V d = new(Cos(phi) * Cos(t), Sin(phi), Cos(phi) * Sin(t));
                    float br = sat(.7f * d.Y + .28f * d.X + .54f * d.Z);
                    Pt pt = P(p + size * d, color * (.66f + .54f * br) + new V(17, 15, 16) * sat(d.Y));
                    if (i > 0 && j > 0)
                    {
                        tri(old, row[j], pt);
                        tri(prev, pt, old);
                    }
                    old = row[j];
                    row[j] = pt;
                    prev = pt;
                }
            }
        }
        // Each flight feather has a curved midrib, two differently lit vanes and a rounded tip.
        void plume(V root, V tip, float breadth, V col, V axis)
        {
            Pt a = default, b = default, c = default;
            for (int k = 0; k <= 7; k++)
            {
                float q = k / 7f;
                V mid = V.Lerp(root, tip, q) + V.UnitY * (.012f * Sin(q * PI));
                V span = axis * (breadth * (.53f + .47f * Sin(q * PI)) * (k == 7 ? .12f : 1));
                V hue = col * (1.15f - .4f * q);
                Pt l = P(mid - span, hue * .76f), m = P(mid + .004f * V.UnitY, hue * 1.2f), r = P(mid + span, hue * .84f);
                if (k > 0)
                {
                    tri(a, b, l);
                    tri(b, m, l);
                    tri(b, c, m);
                    tri(m, c, r);
                }
                a = l;
                b = m;
                c = r;
            }
        }
        if (!small)
        {
            for (int i = -6; i <= 6; i++)
            {
                float u = i / 6f;
                plume(new V(.045f * u, .004f, -.155f), new V(.17f * u, -.026f + .017f * Abs(u), -.54f + .039f * u * u), .027f, ivory, V.UnitX);
            }
            ell(new(0, 0, -.01f), new(.103f, .095f, .289f), brown);
            ell(new(0, .039f, .247f), new(.091f, .091f, .137f), ivory);
            ell(new(0, .022f, .371f), new(.046f, .039f, .083f), amber);
            ell(new(0, -.002f, .426f), new(.028f, .047f, .026f), amber);
            for (int s = -1; s <= 1; s += 2)
            {
                ell(new(s * .075f, .062f, .307f), new(.012f, .014f, .015f), ink, 8);
                for (int j = 0; j < 9; j++)
                {
                    float u = j / 8f;
                    plume(new(s * .067f * u, .121f - .035f * u, .233f), new(s * .087f * u, .106f - .04f * u, .129f + .022f * Sin(43 * u)), .014f, ivory, V.UnitX);
                }
            }
        }
        else
            ell(default, new(.092f, .075f, .31f), ink, 8);
        for (int s = -1; s <= 1; s += 2)
        {
            float theta = beat + .07f, flex = .12f - .22f * beat;
            V wing(float a, float z, float offset = 0)
            {
                float u = Min(.535f, a), v = Max(0, a - u);
                return new V(s * (u * Cos(theta) + v * Cos(theta + flex)), .038f + u * Sin(theta) + v * Sin(theta + flex) + .16f * sq(v) + offset, z);
            }
            if (small)
            {
                Pt A = P(wing(.02f, .135f), ink), B = P(wing(.47f, .155f), ink), C = P(wing(1.05f, -.19f), ink), D = P(wing(.50f, -.14f), ink), E = P(wing(.02f, -.16f), ink);
                tri(A, B, E);
                tri(E, D, B);
                tri(B, C, D);
                continue;
            }
            V spanAxis = V.Normalize(wing(.5f, 0) - wing(0, 0));
            Pt lastA = default, lastB = default, lastC = default;
            for (int i = 0; i <= 28; i++)
            {
                float u = i / 28f, w = .015f + .94f * u;
                float lead = .126f + .045f * Sin(PI * u) - .067f * S(.57f, 1, u);
                float trail = -.19f - .045f * Sin(PI * u) + .126f * S(.72f, 1, u);
                Pt a = P(wing(w, lead, .006f), sepia), b = P(wing(w, 0, .003f), brown), c = P(wing(w, trail, -.027f), ink);
                if (i > 0)
                {
                    tri(lastA, lastB, a);
                    tri(lastB, a, b);
                    tri(lastB, b, c);
                    tri(lastB, lastC, c);
                }
                lastA = a;
                lastB = b;
                lastC = c;
            }
            for (int j = 0; j < 17; j++)
            {
                float a = j / 16f;
                plume(wing(.055f + a * .55f, .045f + .05f * a), wing(.068f + .67f * a, -.213f - .061f * Sin(PI * a) - .026f * a, -.035f), .039f, V.Lerp(brown, ink, .3f + .18f * Sin(j * 51)), spanAxis);
            }
            for (int i = 0; i < 10; i++)
            {
                float a = i / 9f;
                float tx = .753f + a * .371f + .079f * Sin(PI * a), tz = -.264f + a * .382f;
                plume(wing(.46f + .16f * a, .027f + .109f * a), wing(tx, tz, -.012f + .019f * Sin(i * .81f)), .047f - .014f * a, V.Lerp(brown, ink, .36f + .035f * i), V.Normalize(spanAxis * (1 - a) + V.UnitZ * (a + .35f)));
            }
            for (int layer = 0; layer < 2; layer++)
            for (int i = 0; i < 22; i++)
            {
                float a = i / 21f, x = .03f + a * .69f, z = .136f + .047f * Sin(a * PI) - .049f * a * a;
                plume(wing(x, z, .012f + .008f * layer), wing(x + .083f * a, z - .254f + .116f * layer, .012f + .008f * layer), .034f, V.Lerp(brown, sepia, .35f + .28f * layer + .16f * Sin(i * 77)), spanAxis);
            }
        }
    }
    void cast(float t, bool reflection)
    {
        if (!reflection && (t < 8 || t > 19))
        {
            bool first = t < 8;
            float age = first ? t : t - 19;
            float dist = first ? 2.96f + .31f * t + .39f * sq(Max(0, t - 2)) : 2.75f + .48f * sq(age - 2);
            float x = first ? -.34f + .19f * t - .84f * S(3, 6, t) - 1.05f * S(5, 7.86f, t) : 1.22f - 1.38f * S(0, 3.8f, age) + .38f * S(4, 7, age);
            float y = first ? -.05f + .097f * Sin(t * 1.08f) - .69f * S(5, 8, t) : -.15f + .135f * Sin(age * .92f) + .21f * S(4, 7, age);
            V p = eye + dist * (forward + right * x + up * y);
            V direction = forward + right * (first ? .41f - .94f * S(2, 4, t) : -.63f + .97f * S(2.2f, 5, age)) + up * (.13f + .11f * Cos(age) - .21f * S(2, 5, age));
            float flap = .52f * Sin(10.4f * age - .32f) * S(.45f, 1.3f, age) * S(3.4f, 2.2f, age);
            eagle(p, direction, .27f * Sin(1.3f * age) + .18f, flap + .065f * Sin(3 * age), 1.08f);
        }
        if (t > 9 && t < 20)
        {
            for (int i = 0; i < 14; i++)
            {
                float phase = hash(i, 63), start = 14.2f + 1.55f * phase, age = Max(0, t - start), u = hash(i, 14) - .5f;
                float z = 385 + 47 * phase + age * 9;
                V p = new(river(z) + 15 * u + age * u * 13, .24f + age * (1.3f + phase * 2.2f) + .1f * Sin(age * 16), z);
                eagle(p, new V(u * 1.28f, .23f, 1), u * .48f, Sin(17 * t + phase * 11) * .76f, .59f, true, reflection);
            }
        }
    }
    // The camera is at the second bird's eye line. Its outer primaries sweep up in peripheral vision.
    void birds(float t)
    {
        cast(t, false);
        for (int s = -1; s <= 1; s += 2)
        {
            float stroke = .54f * Cos(8.2f * (t - 2.5f)) * S(1.9f, 2.4f, t) * S(3.95f, 3.4f, t) +
             .67f * Cos((t - 13.54f) * 7.2f) * S(12.9f, 13.45f, t) * S(14.48f, 13.88f, t) +
             .69f * Cos((t - 19.44f) * 8.3f) * S(18.85f, 19.33f, t) * S(21.25f, 20.3f, t);
            float extent = .035f + .965f * S(-.08f, .62f, stroke + s * .46f * angles(t).Z + .16f * Cos(2 * t) + .41f * S(4, 6, t) * S(8, 6, t) + .26f * S(15, 16, t) * S(18, 17, t));
            for (int n = 0; n < 10; n++)
            {
                float a = n / 9f;
                float tipX = 1.02f - .409f * extent + .29f * a - .09f * Sin(PI * a) + .023f * Sin(2 * t + .55f * n);
                float tipY = -.67f + .55f * extent - .54f * a + .021f * Sin(3 * t + n);
                V pos(float u, float v)
                {
                    float d = .31f + .35f * u;
                    return eye + d * (forward + right * (s * (lerp(1.17f - .27f * a, tipX, u) + v * .75f)) + up * (lerp(-.69f, tipY, u) + v * .54f + .114f * Sin(u * PI)));
                }
                Pt L = default, M = default, R = default;
                for (int j = 0; j <= 14; j++)
                {
                    float q = j / 14f, w = .068f * (1 - .65f * q * q) * (j == 14 ? .11f : 1);
                    V c = V.Lerp(new(24, 19, 26), new(84, 57, 43), .25f + .51f * q + .15f * Sin(34 * a));
                    Pt l = project(pos(q, -w), c * .62f), m = project(pos(q, 0), c * 1.36f), r = project(pos(q, w), c + new V(42, 27, 8) * q * q);
                    if (j > 0)
                    {
                        tri(L, M, l);
                        tri(M, m, l);
                        tri(M, R, r);
                        tri(M, r, m);
                    }
                    if (j > 0)
                    {
                        Pt q0 = project(pos(q, 0) - forward * .001f, c * 1.56f), q1 = project(pos(q, -.0019f) - forward * .001f, c * 1.23f);
                        Pt q2 = project(pos(q - 1f / 14, 0) - forward * .001f, c * 1.45f), q3 = project(pos(q - 1f / 14, -.0019f) - forward * .001f, c * 1.02f);
                        tri(q0, q1, q2);
                        tri(q2, q1, q3);
                    }
                    L = l;
                    M = m;
                    R = r;
                }
            }
        }
    }
}
