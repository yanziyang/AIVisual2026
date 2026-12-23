using V = System.Numerics.Vector3;
using static System.MathF;
partial class Flight
{
    static void Rocks()
    {
        Random random = new(129);
        float R() => random.NextSingle();
        foreach (var b in blocks)
        {
            if (Abs(b.p.X) > 260 || b.p.Z > 950)
                continue;
            for (int n = 0; n < 34; n++)
            {
                float x = b.x + 48 * R(), z = b.z + 48 * R(), d = bank(x, z);
                if (d > 12 && R() > .19f || d < -6)
                    continue;
                float scale = .18f + sq(R()) * 1.6f;
                for (int j = 0; j < 7; j++)
                {
                    float X = x + scale * (R() - .5f) * 6, Z = z + scale * (R() - .5f) * 6;
                    int u = (int)Floor(X), w = (int)Floor(Z);
                    float y = lerp(lerp(h(u, w), h(u + 1, w), X - u), lerp(h(u, w + 1), h(u + 1, w + 1), X - u), Z - w);
                    float sz = scale * (.24f + .76f * R()) * (j == 0 ? 1 : .65f);
                    if (y + sz < 0 || y > 50)
                        continue;
                    var mesh = new (V p, V c)[13];
                    V pos = new(X, y - sz * .29f, Z);
                    V tint = V.Lerp(new(38, 52, 62), new(128, 111, 101), R());
                    float amp = .45f + .52f * R();
                    for (int a = 0; a < 6; a++)
                    {
                        float rad = a * PI / 3 + .25f * R(), l = sz * (.79f + R() * .4f);
                        V delta = new V(Cos(rad) * 1.27f, 0, Sin(rad)) * l;
                        mesh[a] = (pos + delta - V.UnitY * sz * .44f, tint * .58f);
                        mesh[a + 6] = (pos + delta * (.57f + .34f * R()) + V.UnitY * sz * amp * (.63f + .28f * R()), tint * (.85f + R() * .23f));
                    }
                    mesh[12] = (pos + V.UnitY * sz * amp, tint * 1.32f + new V(12, 9, 5));
                    b.stones.Add(mesh);
                }
            }
        }
    }
    void stones(Block b, float sign)
    {
        Span<Pt> pts = stackalloc Pt[13];
        foreach (var mesh in b.stones)
        {
            V center = mesh[12].p;
            center.Y *= sign;
            float d = V.Dot(center - eye, forward);
            if (d < .5f || d > 315 || Abs(V.Dot(center - eye, right)) > X0 / F * d + 4 || Abs(V.Dot(center - eye, up)) > Y0 / F * d + 4)
                continue;
            for (int i = 0; i < 13; i++)
            {
                var (pos, c) = mesh[i];
                pos.Y *= sign;
                pts[i] = project(pos, V.Lerp(mist, c, trans(d)));
            }
            for (int i = 0; i < 6; i++)
            {
                int j = (i + 1) % 6;
                tri(pts[i], pts[j], pts[i + 6]);
                tri(pts[j], pts[j + 6], pts[i + 6]);
                tri(pts[i + 6], pts[j + 6], pts[12]);
            }
        }
    }
}
