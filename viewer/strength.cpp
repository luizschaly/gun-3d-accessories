// The heavy sums of strength.js, in C++ because they take most of a part's time there: the factors of its stiffness (a
// multifrontal Cholesky) and the solving with them. strength.js lays everything out in this module's memory and says where;
// tools/build_wasm.sh turns this file into strength.wasm (and strength-plain.wasm, for browsers without SIMD).
//
// A front is a piece of the part: its own nodes, worked out there, then the rest, which it passes on to a later front.
// Its matrix is square, by rows, 3 rows to a node, only the lower half used. nodes[first[f] .. first[f + 1]) are front f's
// nodes, the first own[f] of them its own; kids[kid[f] .. kid[f + 1]) the fronts whose leftovers it takes.
typedef double f64; typedef float f32; typedef int i32; typedef __INTPTR_TYPE__ at_t;
typedef f64 d2 __attribute__((vector_size(16), aligned(8), may_alias));
typedef f32 s4 __attribute__((vector_size(16), aligned(4), may_alias));
#define OUT(name) extern "C" __attribute__((export_name(#name)))
static inline f64 root(f64 x) { return __builtin_sqrt(x); }
static inline i32 least(i32 a, i32 b) { return a < b ? a : b; }
extern "C" void* memset(void* p, int v, __SIZE_TYPE__ n) { char* c = (char*)p; while (n--) *c++ = (char)v; return p; }
extern "C" void* memcpy(void* to, const void* from, __SIZE_TYPE__ n) { char* t = (char*)to; const char* f = (const char*)from; while (n--) *t++ = *f++; return to; }

// C (4 by 4, its rows m apart) -= A (4 rows of K, m apart) times B (K rows of 4)
static void four(const f64* a, const f64* b, f64* c, i32 m, i32 K) {
  const f64 *a0 = a, *a1 = a + m, *a2 = a1 + m, *a3 = a2 + m; d2 r0{}, r1{}, r2{}, r3{}, r4{}, r5{}, r6{}, r7{};
  for (i32 k = 0; k < K; k++, b += 4) {
    const d2 p = *(const d2*)b, q = *(const d2*)(b + 2); d2 x = {a0[k], a0[k]}; r0 += x * p; r1 += x * q;
    x = (d2){a1[k], a1[k]}; r2 += x * p; r3 += x * q; x = (d2){a2[k], a2[k]}; r4 += x * p; r5 += x * q; x = (d2){a3[k], a3[k]}; r6 += x * p; r7 += x * q;
  }
  *(d2*)c -= r0; *(d2*)(c + 2) -= r1; c += m; *(d2*)c -= r2; *(d2*)(c + 2) -= r3; c += m; *(d2*)c -= r4; *(d2*)(c + 2) -= r5; c += m; *(d2*)c -= r6; *(d2*)(c + 2) -= r7;
}
// What columns k0 to k1 take from the columns j0 to j1, in all rows below the diagonal. pack: room for (j1 - j0 + 3) (k1 - k0) numbers
static void take(f64* M, i32 m, i32 k0, i32 k1, i32 j0, i32 j1, f64* pack) {
  const i32 K = k1 - k0, CHUNK = 48;
  for (i32 j = j0; j < j1; j += 4) { f64* b = pack + (at_t)(j - j0) * K; for (i32 r = 0; r < 4; r++) if (j + r < m) { const f64* a = M + (at_t)(j + r) * m + k0; for (i32 k = 0; k < K; k++) b[4 * k + r] = a[k]; } else for (i32 k = 0; k < K; k++) b[4 * k + r] = 0; }
  for (i32 i0 = j0; i0 < m; i0 += CHUNK) {
    const i32 i1 = least(m, i0 + CHUNK);
    for (i32 j = j0; j < least(j1, i1); j += 4) for (i32 i = i0 > j ? i0 : j; i < i1; i += 4) {      // i0 and j are both so many fours from j0
      const f64* a = M + (at_t)i * m + k0; f64* c = M + (at_t)i * m + j;
      if (i + 4 <= m && j + 4 <= j1) { four(a, pack + (at_t)(j - j0) * K, c, m, K); continue; }
      f64 C[16] = {}; const i32 h = least(4, m - i), w = least(4, j1 - j); const f64* b = pack + (at_t)(j - j0) * K;      // at the matrix's end: only what is inside it
      for (i32 r = 0; r < h; r++) for (i32 k = 0; k < K; k++) for (i32 s = 0; s < w; s++) C[4 * r + s] += a[(at_t)r * m + k] * b[4 * k + s];
      for (i32 r = 0; r < h; r++) for (i32 s = 0; s < w; s++) c[(at_t)r * m + s] -= C[4 * r + s];
    }
  }
}
// The first p rows and columns of M factored, and what they take from the rest. False: it isn't held firmly enough
static bool cholesky(f64* M, i32 m, i32 p, f64* pack) {
  const i32 BIG = 64, SMALL = 8;
  for (i32 b = 0; b < p; b += BIG) {
    const i32 e = least(p, b + BIG);
    for (i32 s = b; s < e; s += SMALL) {
      const i32 t = least(e, s + SMALL);
      for (i32 j = s; j < t; j++) {
        f64* J = M + (at_t)j * m; f64 d = J[j]; for (i32 k = s; k < j; k++) d -= J[k] * J[k];
        if (!(d > 0)) return false;
        const f64 r = 1 / root(d); J[j] = d * r;
        for (i32 i = j + 1; i < m; i++) { f64* I = M + (at_t)i * m; f64 x = I[j]; for (i32 k = s; k < j; k++) x -= I[k] * J[k]; I[j] = x * r; }
      }
      if (t < e) take(M, m, s, t, t, e, pack);
    }
    if (e < m) take(M, m, b, e, e, m, pack);
  }
  return true;
}

// Every front in turn. start, to, W: the stiffness by rows of 3 by 3 blocks; when: the front that works a node out; seat: room for a
// number per node; L: where the factors go (single precision; put[f]: front f's place in it); room: the leftovers, a stack, then the front being
// worked on. 0: done, 1: not held firmly enough
OUT(factor) i32 factor(i32 fronts, const i32* first, const i32* own, const i32* nodes, const i32* kid, const i32* kids, const i32* when, i32* seat, const i32* start, const i32* to, const f64* W, f32* L, const i32* put, i32* spot, f64* room) {
  i32 top = 0;                                         // the stack's height, in numbers
  for (i32 f = 0; f < fronts; f++) {
    const i32 *N = nodes + first[f], n = first[f + 1] - first[f], m = 3 * n, p = 3 * own[f]; f64* M = room + top;
    for (at_t i = 0; i < (at_t)m * m; i++) M[i] = 0;
    for (i32 i = 0; i < n; i++) seat[N[i]] = i;
    for (i32 i = 0; i < own[f]; i++) for (i32 k = start[N[i]]; k < start[N[i] + 1]; k++) {
      const i32 y = to[k]; if (y < 0 || when[y] < f) continue; const i32 j = seat[y]; if (when[y] == f && j > i) continue; const f64* w = W + (at_t)9 * k;
      for (i32 r = 0; r < 3; r++) for (i32 s = 0; s < 3; s++) if (j <= i) M[(at_t)(3 * i + r) * m + 3 * j + s] += w[3 * r + s]; else M[(at_t)(3 * j + s) * m + 3 * i + r] += w[3 * r + s];
    }
    for (i32 k = kid[f]; k < kid[f + 1]; k++) {        // the order of the nodes is the same in both
      const i32 g = kids[k], *R = nodes + first[g] + own[g], q = first[g + 1] - first[g] - own[g]; const f64* C = room + spot[g];
      for (i32 i = 0; i < q; i++) for (i32 r = 0; r < 3; r++) { f64* I = M + (at_t)(3 * seat[R[i]] + r) * m; for (i32 j = 0; j < i; j++, C += 3) { f64* c = I + 3 * seat[R[j]]; c[0] += C[0]; c[1] += C[1]; c[2] += C[2]; } f64* c = I + 3 * seat[R[i]]; for (i32 s = 0; s <= r; s++) c[s] += *C++; }
    }
    if (!cholesky(M, m, p, M + (at_t)m * m)) return 1;
    f32* l = L + put[f]; for (i32 i = 0; i < m; i++) { const f64* I = M + (at_t)i * m; for (i32 j = 0, e = least(i + 1, p); j < e; j++) *l++ = (f32)I[j]; }
    if (kid[f] < kid[f + 1]) top = spot[kids[kid[f]]];      // the leftovers just used were the stack's last
    f64* left = room + top; spot[f] = top; for (i32 i = p; i < m; i++) { const f64* I = M + (at_t)i * m; for (i32 j = p; j <= i; j++) *left++ = I[j]; }
    top = (i32)(left - room);
  }
  return 0;
}

static inline f32 sum(s4 a) { return a[0] + a[1] + a[2] + a[3]; }
static inline f32 dot(const f32* a, const f32* b, i32 n) {
  s4 s{}, t{}; i32 i = 0; for (; i + 7 < n; i += 8) { s += *(const s4*)(a + i) * *(const s4*)(b + i); t += *(const s4*)(a + i + 4) * *(const s4*)(b + i + 4); }
  f32 r = sum(s + t); for (; i < n; i++) r += a[i] * b[i]; return r;
}
static inline void less(f32* b, const f32* a, f32 k, i32 n) {
  const s4 q = {k, k, k, k}; i32 i = 0; for (; i + 7 < n; i += 8) { *(s4*)(b + i) -= *(const s4*)(a + i) * q; *(s4*)(b + i + 4) -= *(const s4*)(a + i + 4) * q; } for (; i < n; i++) b[i] -= a[i] * k;
}
// x through the factors: forwards, then back. buf: room for the biggest front's rows
OUT(through) void through(i32 fronts, const i32* first, const i32* own, const i32* nodes, const f32* L, const i32* put, f64* x, f32* buf) {
  for (i32 f = 0; f < fronts; f++) {
    const i32 *N = nodes + first[f], n = first[f + 1] - first[f], p = 3 * own[f]; const f32* l = L + put[f];
    for (i32 i = 0; i < p; i++) { buf[i] = ((f32)x[3 * N[i / 3] + i % 3] - dot(l, buf, i)) / l[i]; l += i + 1; }
    for (i32 i = 0; i < p; i++) x[3 * N[i / 3] + i % 3] = buf[i];
    for (i32 i = own[f]; i < n; i++) for (i32 r = 0; r < 3; r++, l += p) x[3 * N[i] + r] -= dot(l, buf, p);
  }
  for (i32 f = fronts; f--;) {
    const i32 *N = nodes + first[f], n = first[f + 1] - first[f], p = 3 * own[f]; const f32* l = L + put[f] + (at_t)p * (p + 1) / 2;
    for (i32 i = 0; i < p; i++) buf[i] = (f32)x[3 * N[i / 3] + i % 3];
    for (i32 i = own[f]; i < n; i++) for (i32 r = 0; r < 3; r++, l += p) less(buf, l, (f32)x[3 * N[i] + r], p);
    l = L + put[f] + (at_t)p * (p + 1) / 2;
    for (i32 i = p; i--;) { l -= i + 1; const f32 s = buf[i] /= l[i]; less(buf, l, s, i); x[3 * N[i / 3] + i % 3] = s; }
  }
}
// y = the stiffness times x
OUT(times) void times(i32 nn, const i32* start, const i32* to, const f64* W, const f64* x, f64* y) {
  for (i32 a = 0; a < nn; a++) {
    f64 p = 0, q = 0, r = 0;
    for (i32 k = start[a]; k < start[a + 1]; k++) if (to[k] >= 0) { const f64 *w = W + (at_t)9 * k, *u = x + 3 * to[k]; p += w[0] * u[0] + w[1] * u[1] + w[2] * u[2]; q += w[3] * u[0] + w[4] * u[1] + w[5] * u[2]; r += w[6] * u[0] + w[7] * u[1] + w[8] * u[2]; }
    y[3 * a] = p; y[3 * a + 1] = q; y[3 * a + 2] = r;
  }
}
