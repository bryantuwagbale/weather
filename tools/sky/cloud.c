// Clouds, worked out offline: a grid of density, light marched through it, then a picture with 4 layers that the app lights for any hour:
// day light from high up, low light for dawn and dusk, light of the whole sky, and how much sky is hidden. Tiles from side to side.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <pthread.h>
#include <stdint.h>
typedef float f; typedef struct { f x, y, z; } v3;
static inline f clampf(f x, f a, f b) { return x < a ? a : x > b ? b : x; }
static inline f mixf(f a, f b, f t) { return a + (b - a) * t; }
static inline f sm(f a, f b, f x) { f t = clampf((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
static inline uint32_t h3(int x, int y, int z, uint32_t s) { uint32_t h = s ^ ((uint32_t)x * 374761393u) ^ ((uint32_t)y * 668265263u) ^ ((uint32_t)z * 2147483647u + (uint32_t)z * 1274126177u); h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; h *= 2246822519u; return h ^ (h >> 13); }
static inline int wrap(int a, int n) { a %= n; return a < 0 ? a + n : a; }
static int MODE; static inline int wz(int a, int n) { return MODE ? wrap(a, n) : a; }
// Gradient noise and cells. px: period in x, in cells.
static f grad(uint32_t h, f x, f y, f z) { int k = h & 15; f u = k < 8 ? x : y, v = k < 4 ? y : (k == 12 || k == 14) ? x : z; return ((k & 1) ? -u : u) + ((k & 2) ? -v : v); }
static f perlin(f x, f y, f z, int px, uint32_t s) {
  int X = floorf(x), Y = floorf(y), Z = floorf(z); f a = x - X, b = y - Y, c = z - Z, u = a*a*a*(a*(a*6-15)+10), v = b*b*b*(b*(b*6-15)+10), w = c*c*c*(c*(c*6-15)+10); int x0 = wrap(X, px), x1 = wrap(X + 1, px);
#define G(i, j, k) grad(h3(i ? x1 : x0, Y + j, wz(Z + k, px), s), a - i, b - j, c - k)
  return mixf(mixf(mixf(G(0,0,0), G(1,0,0), u), mixf(G(0,1,0), G(1,1,0), u), v), mixf(mixf(G(0,0,1), G(1,0,1), u), mixf(G(0,1,1), G(1,1,1), u), v), w); }
static f cells(f x, f y, f z, int px, uint32_t s) {   // distance to the nearest point, 0 to about 1
  int X = floorf(x), Y = floorf(y), Z = floorf(z); f best = 9;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { uint32_t h = h3(wrap(X + i, px), Y + j, wz(Z + k, px), s); f dx = X + i + (h & 1023) / 1023.f - x, dy = Y + j + ((h >> 10) & 1023) / 1023.f - y, dz = Z + k + ((h >> 20) & 1023) / 1023.f - z, d = dx*dx + dy*dy + dz*dz; if (d < best) best = d; }
  return sqrtf(best); }

// THE GRID: X (tiles) x Y (up) x Z (away)
static int NX, NY, NZ; static f DX; static uint8_t *D; static f *Ls, *Ll, *La; static int LX, LY, LZ;
static f PX; // width of the tile in units
static uint32_t SEED;
typedef struct { f x, y, z, r; } ball; static ball *B; static int NB;
static f rnd(uint32_t *s) { *s = *s * 1664525u + 1013904223u; return (*s >> 8) / 16777216.f; }
static f gauss(uint32_t *s) { return (rnd(s) + rnd(s) + rnd(s) + rnd(s) - 2) * 1.1f; }

static void heaps(void) {   // cumulus: heaps of balls on a flat base
  B = malloc(sizeof(ball) * 4000); NB = 0; uint32_t s = SEED;
  struct { f x, w, h, y, z; } C[] = {{1.5, 1.25, 1.0, .22, 1.5}, {4.15, .62, .42, .62, 1.7}, {5.75, .95, .66, .34, 1.3}, {7.75, 1.55, 1.18, .16, 1.55}, {9.95, .48, .30, .80, 1.4}, {11.15, .72, .50, .48, 1.8}};
  for (int c = 0; c < 6; c++) for (int i = 0; i < 95; i++) {
    f a = gauss(&s) * .5f, e = gauss(&s) * .5f, core = expf(-(a*a*3.2f + e*e*2.6f)); f top = C[c].h * core * (0.55f + .45f * rnd(&s)), y = top * powf(rnd(&s), .7f), r = C[c].w * (.10f + .17f * rnd(&s)) * (.45f + .55f * core) * (1 - .35f * y / C[c].h);
    B[NB++] = (ball){C[c].x + a * C[c].w * 1.15f, C[c].y + y + r * .55f, C[c].z + e * C[c].w * .8f, r}; } }
static f basefield(f x, f z) { f k = NX * DX / PX; (void)k; f n = 0, a = 1, q = 1; for (int o = 0; o < 4; o++) { n += a * perlin(x * q * .5f, 7.3f, z * q * .5f, (int)(PX * q * .5f), SEED + o); a *= .5f; q *= 2; } return n; }

static f density(f x, f y, f z, f sd) {
  if (MODE == 0) {   // heaps
    f amp = .115f; if (sd > amp * 1.6f) return 0; if (sd < -amp * 2.2f) return 1;
    f wx = x + .05f * perlin(x * 3, y * 3, z * 3, (int)(PX * 3), 11), wy = y + .05f * perlin(x * 3, y * 3 + 9, z * 3, (int)(PX * 3), 12);
    f b = 1 - cells(wx * 4, wy * 4, z * 4, (int)(PX * 4), 21), b2 = 1 - cells(wx * 9, wy * 9, z * 9, (int)(PX * 9), 22), b3 = 1 - cells(wx * 20, wy * 20, z * 20, (int)(PX * 20), 23), b4 = 1 - cells(wx * 44, wy * 44, z * 44, (int)(PX * 44), 24);
    f p1 = perlin(x * 6, y * 6, z * 6, (int)(PX * 6), 25), p2 = perlin(x * 13, y * 13, z * 13, (int)(PX * 13), 26), p3 = perlin(x * 28, y * 28, z * 28, (int)(PX * 28), 27);
    f n = (b - .45f) * 1.0f + (b2 - .45f) * .48f + (b3 - .45f) * .20f + (b4 - .45f) * .09f + p1 * .22f + p2 * .13f + p3 * .08f, d = -(sd - amp * n * 1.6f), wisp = sm(-.1f, .45f, perlin(x * 1.3f + 3, y * 1.3f, z * 1.3f, (int)(PX * 1.3f), 28));
    f soft = .016f + .06f * wisp + .06f * sm(.50f, .05f, y);   // the underside is softer than the top
    return sm(0, soft, d); }
  // deck: rolls and pouches under a thick layer, with thin places that let light through
  f wx = x + .55f * perlin(x * .5f, y * .5f, z * .5f, (int)(PX * .5f), 31) + .16f * perlin(x * 1.5f, y * 1.5f, z * 1.5f, (int)(PX * 1.5f), 33), wz = z + .55f * perlin(x * .5f, y * .5f + 5, z * .5f, (int)(PX * .5f), 32) + .16f * perlin(x * 1.5f, y * 1.5f + 5, z * 1.5f, (int)(PX * 1.5f), 34);
  f big = basefield(wx, wz), roll = perlin(wx * .5f, 3.1f, wz * 1.f, (int)(PX * .5f), SEED + 9); f base = .62f - .34f * big - .16f * roll;
  if (y < base - .55f) return 0;
  f b = 1 - cells(wx, y * 1.2f, wz, (int)PX, 41), b2 = 1 - cells(wx * 2.5f, y * 2.7f, wz * 2.5f, (int)(PX * 2.5f), 42), b3 = 1 - cells(wx * 6, y * 6.5f, wz * 6, (int)(PX * 6), 43), b4 = 1 - cells(wx * 14, y * 15, wz * 14, (int)(PX * 14), 44), p = perlin(wx * 4, y * 4, wz * 4, (int)(PX * 4), 45) * .5f + perlin(wx * 9, y * 9, wz * 9, (int)(PX * 9), 46) * .28f + perlin(wx * 20, y * 20, wz * 20, (int)(PX * 20), 47) * .15f;
  f n = (b - .45f) * .42f + (b2 - .45f) * .20f + (b3 - .45f) * .085f + (b4 - .45f) * .035f + p * .13f, d = y - base + n * 1.1f, top = 1.25f + .30f * big + .2f * roll;
  return sm(0, .16f, d) * sm(top + .25f, top - .1f, y) * (.55f + .45f * sm(-.3f, .3f, big)); }

static void *fill(void *arg) { long id = (long)arg;
  for (int k = id; k < NZ; k += 2) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) { f x = i * DX, y = j * DX, z = k * DX, sd = 9;
      if (MODE == 0) { // smooth union of the balls, from a coarse grid
        extern f sdAt(f, f, f); sd = sdAt(x, y, z); if (sd > .2f) { D[((size_t)k * NY + j) * NX + i] = 0; continue; } }
      D[((size_t)k * NY + j) * NX + i] = (uint8_t)(clampf(density(x, y, z, sd), 0, 1) * 255 + .5f); }
  return 0; }
static f *SD; static int SX, SY, SZ; static f SDX;
f sdAt(f x, f y, f z) { x /= SDX; y /= SDX; z /= SDX; int i = x, j = y, k = z; f a = x - i, b = y - j, c = z - k; i = wrap(i, SX); int i1 = wrap(i + 1, SX); j = j > SY - 2 ? SY - 2 : j; k = k > SZ - 2 ? SZ - 2 : k;
#define S(i, j, k) SD[((size_t)(k) * SY + (j)) * SX + (i)]
  return mixf(mixf(mixf(S(i,j,k), S(i1,j,k), a), mixf(S(i,j+1,k), S(i1,j+1,k), a), b), mixf(mixf(S(i,j,k+1), S(i1,j,k+1), a), mixf(S(i,j+1,k+1), S(i1,j+1,k+1), a), b), c); }
static void *sdfill(void *arg) { long id = (long)arg;
  for (int k = id; k < SZ; k += 2) for (int j = 0; j < SY; j++) for (int i = 0; i < SX; i++) { f x = i * SDX, y = j * SDX, z = k * SDX, e = 0;
      for (int n = 0; n < NB; n++) { f dx = fabsf(x - B[n].x); if (dx > PX / 2) dx = PX - dx; f dy = y - B[n].y, dz = z - B[n].z, d = sqrtf(dx*dx + dy*dy*(dy < 0 ? 2.2f : 1) + dz*dz) - B[n].r; if (d < .5f) e += expf(-d * 26); }
      f sd = e > 0 ? -logf(e) / 26 : 1; S(i, j, k) = sd; }
  return 0; }
static inline f at(f x, f y, f z) {   // trilinear, 0 to 1. In grid steps
  if (y < 0 || y >= NY - 1 || (!MODE && (z < 0 || z >= NZ - 1))) return 0; int i = floorf(x), j = y, k = floorf(z); f a = x - i, b = y - j, c = z - k; i = wrap(i, NX); int i1 = i + 1 == NX ? 0 : i + 1, k1 = k + 1; if (MODE) { k = wrap(k, NZ); k1 = k + 1 == NZ ? 0 : k + 1; }
  const uint8_t *p = D + ((size_t)k * NY + j) * NX, *q = p + NX, *r = D + ((size_t)k1 * NY + j) * NX, *t = r + NX;
  return mixf(mixf(mixf(p[i], p[i1], a), mixf(q[i], q[i1], a), b), mixf(mixf(r[i], r[i1], a), mixf(t[i], t[i1], a), b), c) * (1 / 255.f); }
static f near_(f x, f y, f z) { int j = y + .5f, k = floorf(z + .5f); if (MODE) k = wrap(k, NZ); if (j < 0 || k < 0 || j >= NY || k >= NZ) return 0; int i = wrap((int)floorf(x + .5f), NX); return D[((size_t)k * NY + j) * NX + i] * (1 / 255.f); }

static v3 HIGH = {-.45f, .80f, -.40f}, LOW = {.80f, .12f, -.59f}; static f SIG = 34;   // extinction per unit
static v3 unit(v3 a) { f l = sqrtf(a.x*a.x + a.y*a.y + a.z*a.z); return (v3){a.x/l, a.y/l, a.z/l}; }
static f depthTo(f x, f y, f z, v3 d, f far, f grow) { f t = 0, s = 1.0f, od = 0; while (t < far) { f h = near_(x + d.x * (t + s*.5f), y + d.y * (t + s*.5f), z + d.z * (t + s*.5f)); od += h * s; t += s; s *= grow; f yy = y + d.y * t; if (yy > NY || yy < 0) break; if (od * DX * SIG > 60) break; } return od * DX; }
static void *light(void *arg) { long id = (long)arg; v3 hi = unit(HIGH), lo = unit(LOW); v3 amb[9] = {{0,1,0},{.6f,.8f,0},{-.6f,.8f,0},{0,.8f,.6f},{0,.8f,-.6f},{.85f,.5f,.2f},{-.85f,.5f,-.2f},{.2f,.45f,-.87f},{-.3f,.1f,-.95f}};
  for (int k = id; k < LZ; k += 2) for (int j = 0; j < LY; j++) for (int i = 0; i < LX; i++) { f x = i * 2 + .5f, y = j * 2 + .5f, z = k * 2 + .5f; size_t q = ((size_t)k * LY + j) * LX + i;
      f any = near_(x, y, z) + near_(x + 2, y, z) + near_(x - 2, y, z) + near_(x, y + 2, z) + near_(x, y - 2, z) + near_(x, y, z + 2) + near_(x, y, z - 2); if (any <= 0) { Ls[q] = Ll[q] = La[q] = 0; continue; }
      Ls[q] = depthTo(x, y, z, hi, 400, 1.03f); Ll[q] = depthTo(x, y, z, lo, 420, 1.03f);
      f a = 0; for (int n = 0; n < 9; n++) { f od = depthTo(x, y, z, unit(amb[n]), 260, 1.10f) * SIG; a += MODE ? expf(-od * .42f) * .6f + expf(-od * .13f) * .4f : expf(-od * .20f) * .6f + expf(-od * .055f) * .4f; } La[q] = a / 9; }
  return 0; }
static f lat(const f *L, f x, f y, f z) { x = (x - .5f) * .5f; y = clampf((y - .5f) * .5f, 0, LY - 1.001f); z = (z - .5f) * .5f; if (!MODE) z = clampf(z, 0, LZ - 1.001f); int i = floorf(x), j = y, k = floorf(z); f a = x - i, b = y - j, c = z - k; i = wrap(i, LX); int i1 = wrap(i + 1, LX), k1 = k + 1; if (MODE) { k = wrap(k, LZ); k1 = wrap(k1, LZ); }
#define Q(i, j, k) L[((size_t)(k) * LY + (j)) * LX + (i)]
  return mixf(mixf(mixf(Q(i,j,k), Q(i1,j,k), a), mixf(Q(i,j+1,k), Q(i1,j+1,k), a), b), mixf(mixf(Q(i,j,k1), Q(i1,j,k1), a), mixf(Q(i,j+1,k1), Q(i1,j+1,k1), a), b), c); }
static f hg(f c, f g) { f d = 1 + g*g - 2*g*c; return (1 - g*g) / (4 * M_PI * d * sqrtf(d)); }
static f scatter(f od, f c) { f a = 1, b = 1, e = 1, L = 0; for (int i = 0; i < 7; i++) { L += b * (.72f * hg(c, .72f * e) + .28f * hg(c, -.25f * e)) * expf(-od * SIG * a); a *= .40f; b *= .64f; e *= .55f; } return L * 4 * M_PI; }

static int W, H; static f E0, E1, CAMH; static uint8_t *OUT; static f gainS, gainL, gainA;
static void *view(void *arg) { long id = (long)arg; v3 hi = unit(HIGH), lo = unit(LOW);
  for (int py = id; py < H; py += 2) for (int px = 0; px < W; px++) {
      f u = (px + .5f) / W * NX, v = 1 - (py + .5f) / H, x, y, z; v3 d;
      if (MODE == 0) { f e = E0; d = (v3){0, sinf(e), cosf(e)}; x = u; y = (v * H * PX / W - .40f) / DX; z = 0; }
      else { d = (v3){0, 1, 0}; x = u; y = 0; z = (py + .5f) / H * NZ; }
      f T = 1, s1 = 0, s2 = 0, am = 0, ds = MODE ? 1.3f : .8f, c1 = d.x*hi.x + d.y*hi.y + d.z*hi.z, c2 = d.x*lo.x + d.y*lo.y + d.z*lo.z; uint32_t j = h3(px, py, 5, 77); f t = (j & 255) / 255.f * ds;
      for (; t < 1600; t += ds) { f X = x + d.x * t, Y = y + d.y * t, Z = z + d.z * t; if ((!MODE && Z >= NZ - 1) || Y >= NY - 1) break; if (Y < 0) { t += -Y / d.y * .5f; continue; }
        f q = near_(X, Y, Z); if (q <= 0 && near_(X, Y + 1, Z) <= 0) { t += ds * 1.5f; continue; } q = at(X, Y, Z); if (q <= .002f) continue;
        f o = expf(-q * SIG * DX * ds), w = T * (1 - o); s1 += w * scatter(lat(Ls, X, Y, Z), c1); s2 += w * scatter(lat(Ll, X, Y, Z), c2); am += w * lat(La, X, Y, Z); T *= o; if (T < .004f) break; }
      f a = 1 - T; if (a > .002f) { s1 /= a; s2 /= a; am /= a; } size_t p = (size_t)py * W + px, n = (size_t)W * H;
      f tone[3] = {s1 * gainS, s2 * gainL, am * gainA}; for (int c = 0; c < 3; c++) OUT[c * n + p] = (uint8_t)(clampf(sqrtf(clampf(tone[c], 0, 1)), 0, 1) * 255 + .5f); OUT[3 * n + p] = (uint8_t)(clampf(a, 0, 1) * 255 + .5f); }
  return 0; }
static void run(void *(*fn)(void *)) { pthread_t t; pthread_create(&t, 0, fn, (void *)1); fn((void *)0); pthread_join(t, 0); }
static void *wisp(void *arg) { long id = (long)arg;
  for (int py = id; py < H; py += 2) for (int px = 0; px < W; px++) { f x = (px + .5f) / W * 8, y = (py + .5f) / W * 8, w1 = 0, w2 = 0, a = 1, q = 1;
      for (int o = 0; o < 4; o++) { w1 += a * perlin(x * q * .5f, y * q * .5f, 1.5f, (int)(8 * q * .5f), 61 + o); w2 += a * perlin(x * q * .5f, y * q * .5f, 8.5f, (int)(8 * q * .5f), 71 + o); a *= .5f; q *= 2; }
      f X = x + w1 * .9f, Y = y + w2 * .55f + .22f * sinf(x * (f)M_PI / 4), n = 0; a = 1; q = 1; for (int o = 0; o < 5; o++) { n += a * perlin(X * q * .5f, Y * q * 2.6f, 3.5f, (int)(8 * q * .5f), 81 + o); a *= .56f; q *= 2; }
      f patch = sm(-.35f, .45f, perlin(x * .5f, y * .75f, 5.5f, 4, 93) + .55f * w1 + .05f), hair = perlin(X * 4, Y * 22, 2.5f, 32, 95) * .5f + perlin(X * 8, Y * 46, 2.5f, 64, 96) * .3f, d = sm(-.20f, 1.15f, n + .10f + hair * .28f) * patch, edge = sm(0, .16f, (f)py / H) * sm(1, .84f, (f)py / H);
      OUT[(size_t)py * W + px] = (uint8_t)(clampf(d * edge, 0, 1) * 255 + .5f); }
  return 0; }
int main(int n, char **a) {
  MODE = atoi(a[1]); SEED = atoi(a[2]); f q = atof(a[3]); W = atoi(a[4]); H = atoi(a[5]); const char *out = a[6];
  if (MODE == 2) { MODE = 1; OUT = malloc((size_t)W * H); run(wisp); FILE *o = fopen(out, "wb"); fprintf(o, "P5\n%d %d\n255\n", W, H); fwrite(OUT, 1, (size_t)W * H, o); fclose(o); return 0; }
  if (MODE == 0) { PX = 12; DX = .0125f / q; NX = PX / DX; NX &= ~1; DX = PX / NX; NY = 2.3f / DX; NZ = 3.2f / DX; E0 = .20f; SIG = 30; gainS = .56f; gainL = .56f; gainA = 1.1f; }
  else { PX = 8; DX = .016f / q; NX = PX / DX; NX &= ~1; DX = PX / NX; NY = 1.9f / DX; NZ = NX; SIG = 5.5f; gainS = .34f; gainL = .66f; gainA = 1.12f; HIGH = (v3){-.35f, .88f, .32f}; LOW = (v3){.75f, -.05f, .66f}; }
  D = malloc((size_t)NX * NY * NZ); LX = NX / 2; LY = NY / 2; LZ = NZ / 2; size_t m = (size_t)LX * LY * LZ * sizeof(f); Ls = malloc(m); Ll = malloc(m); La = malloc(m); OUT = malloc((size_t)W * H * 4);
  fprintf(stderr, "grid %d %d %d\n", NX, NY, NZ);
  if (MODE == 0) { heaps(); SDX = .03f; SX = PX / SDX; SY = 2.4f / SDX + 2; SZ = 3.3f / SDX + 2; SD = malloc((size_t)SX * SY * SZ * sizeof(f)); run(sdfill); }
  run(fill); fprintf(stderr, "filled\n"); run(light); fprintf(stderr, "lit\n"); run(view);
  FILE *o = fopen(out, "wb"); fprintf(o, "P5\n%d %d\n255\n", W, H * 4); fwrite(OUT, 1, (size_t)W * H * 4, o); fclose(o); return 0; }
