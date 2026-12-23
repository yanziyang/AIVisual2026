using V = System.Numerics.Vector3;
using static System.MathF;
partial class Flight
{
    void bloom()
    {
        int step = W >= 1600 ? 8 : 4, w = W / step, h = L / step;
        V[] a = new V[w * h], b = new V[w * h];
        for (int i = 0; i < h; i++)
        for (int j = 0; j < w; j++)
        {
            V sum = default;
            for (int y = 0; y < step; y += 2)
            for (int x = 0; x < step; x += 2)
            {
                V c = rgb(pixels[(i * step + y) * W + j * step + x]);
                sum += c * smooth(154, 248, c.X * .42f + c.Y * .5f + c.Z * .08f);
            }
            a[i * w + j] = sum * (4f / (step * step));
        }
        for (int pass = 0; pass < 3; pass++)
        {
            for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
            {
                V t = default;
                for (int i = -4; i <= 4; i++)
                    t += a[y * w + Math.Clamp(x + i, 0, w - 1)];
                b[y * w + x] = t / 9;
            }
            for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
            {
                V t = default;
                for (int i = -4; i <= 4; i++)
                    t += b[Math.Clamp(y + i, 0, h - 1) * w + x];
                a[y * w + x] = t / 9;
            }
        }
        for (int y = 0; y < L; y++)
        for (int x = 0; x < W; x++)
        {
            int u = MinI(x / step, w - 2), v = MinI(y / step, h - 2), k = v * w + u;
            float f = (x % step) / (float)step, g = (y % step) / (float)step;
            V c = rgb(pixels[y * W + x]);
            V glow = V.Lerp(V.Lerp(a[k], a[k + 1], f), V.Lerp(a[k + w], a[k + w + 1], f), g);
            pixels[y * W + x] = pack(c + glow * new V(.26f, .20f, .15f) * (V.One - c / 280));
        }
    }
}
