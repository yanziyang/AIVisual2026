using V = System.Numerics.Vector3;
using static System.MathF;
using System.Diagnostics;
using System.Runtime.InteropServices;
partial class Flight
{
    int W, L; float F, X0, Y0, time;
    V eye, forward, right, up;
    int[] pixels; float[] depth;
    static int[] sky = new int[2172 * 724];
    static float S(float a, float b, float t) => smooth(a, b, t);
    static float course(float t) => 20 * t + 9 * Max(0, t - 6) * S(5, 12, t) - 9 * Max(0, t - 19) * S(18, 26, t);
    static V path(float t)
    {
        float z = course(t);
        float x = lerp(-111 + 8 * t + 10 * Sin(t * .95f), river(z), S(3, 12.8f, t)) + 7 * Sin((t - 12) * 1.15f) * S(9, 13, t) * S(21, 18, t) + 26 * S(19, 26, t);
        float y = 188 - 186.1f * S(5, 13.65f, t) + 83 * S(18.7f, 27.6f, t) + 1.8f * Sin(t * 1.25f) * S(10, 5, t) + .25f * Cos(t * 2.7f);
        return new V(x, y, z);
    }
    static V angles(float t)
    {
        V v = path(t + .65f) - path(t - .25f);
        float yaw = lerp(.22f + .14f * Sin(t * .72f - .9f), Atan2(v.X, v.Z), S(6, 9, t));
        yaw = lerp(yaw, .20f + .11f * Sin(t * 1.5f), S(19, 25, t));
        float pitch = -.066f - .21f * S(.8f, 4.3f, t) - .56f * S(4.8f, 9, t) + .793f * S(9.2f, 13.9f, t) + .18f * S(18.3f, 21.2f, t) - .22f * S(21.7f, 26, t);
        float roll = .22f * Sin(t * .97f + .3f) * S(8, 5, t) + .36f * Sin((t - 8.9f) * .88f) * S(5, 8, t) * S(13.7f, 11.3f, t) + S(11, 13, t) * S(22, 19, t) * (.27f * Sin((t - 14) * .77f) - .17f * Sin((t - 12) * 1.15f)) + .23f * Sin((t - 20) * 1.07f) * S(18, 21, t) * S(26, 24, t);
        return new V(yaw, pitch + .009f * Sin(t * 2.54f), roll);
    }
    Flight(int w, int l)
    {
        W = w;
        L = l;
        X0 = w * .5f;
        Y0 = l * .5f;
        depth = new float[W * L];
        pixels = new int[W * L];
    }
    void setup(float t)
    {
        time = t;
        eye = path(t);
        V a = angles(t);
        F = W * (.625f - .076f * S(5, 11, t) * S(20, 14, t));
        forward = new V(Sin(a.X) * Cos(a.Y), Sin(a.Y), Cos(a.X) * Cos(a.Y));
        V r = new V(Cos(a.X), 0, -Sin(a.X)), u = V.Cross(forward, r);
        up = u * Cos(a.Z) + r * Sin(a.Z);
        right = r * Cos(a.Z) - u * Sin(a.Z);
        Array.Clear(depth);
    }
    static V rgb(int c) => new V((c >> 16) & 255, (c >> 8) & 255, c & 255);
    static int pack(V c)
    {
        c = V.Min(V.Max(c, V.Zero), new V(255));
        return ((int)c.X << 16) | ((int)c.Y << 8) | (int)c.Z;
    }
    V dir(float x, float y) => forward + right * ((x - X0) / F) + up * ((Y0 - y) / F);
    static V skyAt(V d)
    {
        float u = 1086 + 640 * Atan2(d.X, d.Z), v = 608 - 640 * Atan2(d.Y, Sqrt(d.X * d.X + d.Z * d.Z));
        int i = Math.Clamp((int)u, 0, 2170), j = Math.Clamp((int)v, 0, 722), index = j * 2172 + i;
        return V.Lerp(V.Lerp(rgb(sky[index]), rgb(sky[index + 1]), sat(u - i)), V.Lerp(rgb(sky[index + 2172]), rgb(sky[index + 2173]), sat(u - i)), sat(v - j));
    }
    struct Pt
    {
        public float x, y, d; public V c;
        public Pt(float x, float y, float d, V c)
        {
            this.x = x;
            this.y = y;
            this.d = d;
            this.c = c;
        }
        public static Pt Mix(Pt a, Pt b, float t) => new Pt(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.d, b.d, t), V.Lerp(a.c, b.c, t));
    }
    Pt project(V p, V c)
    {
        V v = p - eye;
        float z = V.Dot(v, forward);
        if (z <= .015f)
            return new Pt(0, 0, -1, c);
        float d = 1 / z;
        return new Pt(X0 + F * d * V.Dot(v, right), Y0 - F * d * V.Dot(v, up), d, c);
    }
    void tri(Pt a, Pt b, Pt c, byte[] tex = null, V tint = default, V fog = default)
    {
        if (a.d < 0 || b.d < 0 || c.d < 0)
            return;
        if (a.y > b.y)
            (a, b) = (b, a);
        if (b.y > c.y)
            (b, c) = (c, b);
        if (a.y > b.y)
            (a, b) = (b, a);
        int start = MaxI(0, (int)Ceiling(a.y)), end = MinI(L, (int)Ceiling(c.y));
        if (start >= end || (a.x < 0 && b.x < 0 && c.x < 0) || (a.x >= W && b.x >= W && c.x >= W))
            return;
        for (int y = start; y < end; y++)
        {
            Pt p = Pt.Mix(a, c, (y - a.y) / (c.y - a.y)), q = y < b.y ? Pt.Mix(a, b, (y - a.y) / (b.y - a.y)) : Pt.Mix(b, c, (y - b.y) / (c.y - b.y));
            if (q.x < p.x)
                (p, q) = (q, p);
            int i = MaxI(0, (int)Ceiling(p.x)), j = MinI(W, (int)Ceiling(q.x));
            if (i >= j)
                continue;
            float m = 1 / (q.x - p.x), dd = (q.d - p.d) * m, d = p.d + (i - p.x) * dd;
            V dc = (q.c - p.c) * m, col = p.c + (i - p.x) * dc;
            int idx = y * W + i, last = y * W + j;
            if (tex == null)
            {
                for (; idx < last; idx++, d += dd, col += dc)
                if (d > depth[idx])
                {
                    pixels[idx] = pack(col);
                    depth[idx] = d;
                }
            }
            else
            {
                for (; idx < last; idx++, d += dd, col += dc)
                if (d > depth[idx])
                {
                    int u = (int)(col.X / d), v = (int)(col.Y / d);
                    if ((uint)u >= TW || (uint)v >= TH)
                        continue;
                    int f = tex[v * TW + u];
                    if (f == 0)
                        continue;
                    pixels[idx] = pack(tint * (f / 145f) + fog);
                    depth[idx] = d;
                }
            }
        }
    }
    static V mist = new V(150, 183, 213);
    static float trans(float distance) => 1 / (1 + distance * .00135f + sq(distance / 565));
    void land(bool mirror)
    {
        var row = new Pt[49];
        V side = V.Normalize(new V(forward.Z, 0, -forward.X));
        float sign = mirror ? -1 : 1;
        foreach (var block in blocks)
        {
            V r = block.p;
            r.Y *= sign;
            r -= eye;
            float z = V.Dot(r, forward), radius = block.radius;
            if (z < -radius || Abs(V.Dot(r, right)) > X0 / F * z + radius * 1.5f || Abs(V.Dot(r, up)) > Y0 / F * z + radius * 1.5f)
                continue;
            int step = block.step;
            for (int j = 0; j <= 48; j += step)
            {
                Pt prev = default, old = default;
                for (int i = 0; i <= 48; i += step)
                {
                    int x = block.x + i, w = block.z + j, k = idx(x, w);
                    V point = new(x, Ht[k] * sign, w);
                    float dist = V.Distance(eye, point);
                    V col = V.Lerp(mist, Tint[k], trans(dist));
                    Pt pt = mirror && Ht[k] < -.05f ? new Pt(0, 0, -1, col) : project(point, col);
                    if (i > 0 && j > 0)
                    {
                        tri(old, row[i], pt);
                        tri(old, pt, prev);
                    }
                    prev = pt;
                    old = row[i];
                    row[i] = pt;
                }
            }
            if (z < 390)
                stones(block, sign);
            if (z > 900)
                continue;
            foreach (var tree in block.trees)
            {
                var p = tree.p;
                p.Y *= sign;
                float a = tree.height;
                V delta = p - eye;
                float d = V.Dot(delta, forward);
                if (d < .4f || Abs(V.Dot(delta, right)) > X0 / F * d + a || Abs(V.Dot(delta, up)) > Y0 / F * d + a * 1.4f)
                    continue;
                float T = trans(delta.Length());
                V tint = tree.tint * T, haze = mist * (1 - T);
                var offs = side * (a * .25f);
                var top = p + V.UnitY * (a * sign);
                Pt A = project(p - offs, default), B = project(p + offs, default), C = project(top + offs, default), D = project(top - offs, default);
                A.c = new(0, TH * A.d, 0);
                B.c = new(TW * B.d, TH * B.d, 0);
                C.c = new(TW * C.d, 0, 0);
                tri(A, B, C, trees[tree.kind], tint, haze);
                tri(C, D, A, trees[tree.kind], tint, haze);
            }
        }
    }
    static V sdir = V.Normalize(new V(.392f, .24f, 1));
    void finish(Flight mirror)
    {
        V step = right / F;
        for (int j = 0; j < L; j++)
        {
            V ray = dir(0, j);
            for (int i = 0; i < W; i++, ray += step)
            {
                int k = j * W + i;
                V color;
                float plane = -ray.Y / eye.Y;
                if (plane > depth[k] && plane > 1f / 1600)
                {
                    float d = 1 / plane;
                    V p = eye + ray * d;
                    float a = N(p.X * 1.8f, p.Z * 6 + time * 2.4f) - .5f, b = N(p.X * .55f, p.Z * 2.2f - time) - .5f;
                    float chop = (.65f * b + .35f * a) * (.35f + .65f * smooth(130, 14, d));
                    int u = Math.Clamp((int)(i + chop * W * .009f), 0, W - 1), v = Math.Clamp((int)(j + chop * W * .029f), 0, L - 1);
                    V refc = mirror.depth[v * W + u] > 0 ? rgb(mirror.pixels[v * W + u]) : skyAt(new(ray.X, -ray.Y + chop * .07f, ray.Z));
                    float cosine = -ray.Y / ray.Length(), fr = .19f + .78f * sq(1 - cosine);
                    float shallows = 1 - smooth(0, 2.6f, depth[k] == 0 ? 20 : (plane - depth[k]) * eye.Y / depth[k]);
                    V baseC = V.Lerp(new V(14, 91, 104), new V(68, 177, 159), shallows) + new V(12, 24, 22) * chop;
                    color = V.Lerp(baseC, refc, sat(fr + chop * .24f));
                    if (Abs(p.X) < 800 && p.Z < 1300)
                    {
                        int xx = (int)Floor(p.X), zz = (int)p.Z;
                        float shadow = lerp(lerp(shade(xx, zz), shade(xx + 1, zz), p.X - xx), lerp(shade(xx, zz + 1), shade(xx + 1, zz + 1), p.X - xx), p.Z - zz);
                        color *= .78f + .22f * shadow;
                    }
                    float e = ray.X / ray.Z - .392f;
                    float glint = sq(e + chop * .106f) + sq((-ray.Y / ray.Z - .24f) + .38f * chop);
                    color += new V(255, 197, 102) * (1.6f * sat(1 - glint * 650) + .22f * sat(1 - glint * 22));
                    color = V.Lerp(color, mist, smooth(160, 900, d) * .77f);
                    color = V.Lerp(color, new V(174, 207, 178), .32f * sq(sq(shallows)));
                    color += new V(71, 78, 64) * smooth(.9993f, 1, shallows) * (.39f + chop);
                    depth[k] = plane;
                }
                else if (depth[k] == 0)
                    color = skyAt(ray);
                else
                    color = rgb(pixels[k]);
                float f = sat(V.Dot(ray, sdir) / ray.Length());
                f *= f;
                f *= f;
                f *= f;
                f *= f;
                float vig = 1 - .10f * (sq((i - X0) / X0) + sq((j - Y0) / Y0));
                color += new V(34, 20, 6) * (f + f * f * f);
                if (depth[k] > 0)
                {
                    float dist = 1 / depth[k];
                    V p = eye + ray * dist;
                    if (dist > 9 && dist < 820)
                    {
                        float haze = smooth(8, 260, dist) * smooth(86, 3, p.Y);
                        float streak = N(p.X * .016f - time * .044f, p.Z * .033f + p.Y * .11f);
                        color += new V(62, 45, 23) * (haze * smooth(.35f, .95f, streak) * (.5f + f));
                        color += new V(18, 10, 4) * smooth(25, 220, dist) * f;
                    }
                }
                pixels[k] = pack((color * 1.072f - new V(6, 6, 7)) * vig);
            }
        }
    }
    void frame(float t, Flight mirror)
    {
        setup(t);
        mirror.setup(t);
        land(false);
        mirror.land(true);
        mirror.cast(t, true);
        finish(mirror);
        birds(t);
        bloom();
    }
    static void Main(string[] args)
    {
        int w = int.Parse(args[0]), l = w * 9 / 16;
        var watch = Stopwatch.StartNew();
        Buffer.BlockCopy(File.ReadAllBytes("work/sky.bin"), 0, sky, 0, sky.Length * 4);
        Build();
        Console.Error.WriteLine("world " + watch.Elapsed + " trees " + blocks.Sum(b => b.trees.Count));
        int start = int.Parse(args[1]), end = int.Parse(args[2]), stride = int.Parse(args[3]);
        using Stream output = Console.OpenStandardOutput();
        int threads = 6;
        Flight[] cams = Enumerable.Range(0, threads * 2).Select(_ => new Flight(w, l)).ToArray();
        for (int j = start; j < end; j += threads * stride)
        {
            int n = MinI(threads, (end - j + stride - 1) / stride);
            Parallel.For(0, n, i => { float t = (j + i * stride) / 30f; cams[i].frame(t, cams[i + threads]); });
            for (int i = 0; i < n; i++)
                output.Write(MemoryMarshal.AsBytes(cams[i].pixels.AsSpan()));
            Console.Error.WriteLine($"{j} {watch.Elapsed.TotalSeconds:F2} s");
        }
    }
}
