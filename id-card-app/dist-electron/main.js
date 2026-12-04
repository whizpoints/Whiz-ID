import { BrowserWindow, app, dialog, ipcMain, nativeImage, safeStorage, shell } from "electron";
import * as path from "path";
import * as fs from "fs";
import * as http from "http";
import * as os from "os";
import * as crypto from "crypto";
import { fileURLToPath, pathToFileURL } from "url";
import { createRequire } from "module";
import { execFileSync } from "child_process";
//#region node_modules/fflate/esm/index.mjs
var require = createRequire("/");
var _a;
try {
	_a = require("worker_threads"), _a.Worker, _a.isMarkedAsUntransferable;
} catch (e) {}
var u8 = Uint8Array;
var u16 = Uint16Array;
var i32 = Int32Array;
var fleb = new u8([
	0,
	0,
	0,
	0,
	0,
	0,
	0,
	0,
	1,
	1,
	1,
	1,
	2,
	2,
	2,
	2,
	3,
	3,
	3,
	3,
	4,
	4,
	4,
	4,
	5,
	5,
	5,
	5,
	0,
	0,
	0,
	0
]);
var fdeb = new u8([
	0,
	0,
	0,
	0,
	1,
	1,
	2,
	2,
	3,
	3,
	4,
	4,
	5,
	5,
	6,
	6,
	7,
	7,
	8,
	8,
	9,
	9,
	10,
	10,
	11,
	11,
	12,
	12,
	13,
	13,
	0,
	0
]);
var clim = new u8([
	16,
	17,
	18,
	0,
	8,
	7,
	9,
	6,
	10,
	5,
	11,
	4,
	12,
	3,
	13,
	2,
	14,
	1,
	15
]);
var freb = function(eb, start) {
	var b = new u16(31);
	for (var i = 0; i < 31; ++i) b[i] = start += 1 << eb[i - 1];
	var r = new i32(b[30]);
	for (var i = 1; i < 30; ++i) for (var j = b[i]; j < b[i + 1]; ++j) r[j] = j - b[i] << 5 | i;
	return {
		b,
		r
	};
};
var _a = freb(fleb, 2);
var fl = _a.b;
var revfl = _a.r;
fl[28] = 258, revfl[258] = 28;
var _b = freb(fdeb, 0);
var fd = _b.b;
var revfd = _b.r;
var rev = new u16(32768);
for (var i = 0; i < 32768; ++i) {
	var x = (i & 43690) >> 1 | (i & 21845) << 1;
	x = (x & 52428) >> 2 | (x & 13107) << 2;
	x = (x & 61680) >> 4 | (x & 3855) << 4;
	rev[i] = ((x & 65280) >> 8 | (x & 255) << 8) >> 1;
}
var hMap = (function(cd, mb, r) {
	var s = cd.length;
	var i = 0;
	var l = new u16(mb);
	for (; i < s; ++i) if (cd[i]) ++l[cd[i] - 1];
	var le = new u16(mb);
	for (i = 1; i < mb; ++i) le[i] = le[i - 1] + l[i - 1] << 1;
	var co;
	if (r) {
		co = new u16(1 << mb);
		var rvb = 15 - mb;
		for (i = 0; i < s; ++i) if (cd[i]) {
			var sv = i << 4 | cd[i];
			var r_1 = mb - cd[i];
			var v = le[cd[i] - 1]++ << r_1;
			for (var m = v | (1 << r_1) - 1; v <= m; ++v) co[rev[v] >> rvb] = sv;
		}
	} else {
		co = new u16(s);
		for (i = 0; i < s; ++i) if (cd[i]) co[i] = rev[le[cd[i] - 1]++] >> 15 - cd[i];
	}
	return co;
});
var flt = new u8(288);
for (var i = 0; i < 144; ++i) flt[i] = 8;
for (var i = 144; i < 256; ++i) flt[i] = 9;
for (var i = 256; i < 280; ++i) flt[i] = 7;
for (var i = 280; i < 288; ++i) flt[i] = 8;
var fdt = new u8(32);
for (var i = 0; i < 32; ++i) fdt[i] = 5;
var flm = /*#__PURE__*/ hMap(flt, 9, 0);
var flrm = /*#__PURE__*/ hMap(flt, 9, 1);
var fdm = /*#__PURE__*/ hMap(fdt, 5, 0);
var fdrm = /*#__PURE__*/ hMap(fdt, 5, 1);
var max = function(a) {
	var m = a[0];
	for (var i = 1; i < a.length; ++i) if (a[i] > m) m = a[i];
	return m;
};
var bits = function(d, p, m) {
	var o = p / 8 | 0;
	return (d[o] | d[o + 1] << 8) >> (p & 7) & m;
};
var bits16 = function(d, p) {
	var o = p / 8 | 0;
	return (d[o] | d[o + 1] << 8 | d[o + 2] << 16) >> (p & 7);
};
var shft = function(p) {
	return (p + 7) / 8 | 0;
};
var slc = function(v, s, e) {
	if (s == null || s < 0) s = 0;
	if (e == null || e > v.length) e = v.length;
	return new u8(v.subarray(s, e));
};
var ec = [
	"unexpected EOF",
	"invalid block type",
	"invalid length/literal",
	"invalid distance",
	"stream finished",
	"no stream handler",
	,
	"no callback",
	"invalid UTF-8 data",
	"extra field too long",
	"date not in range 1980-2099",
	"filename too long",
	"stream finishing",
	"invalid zip data"
];
var err = function(ind, msg, nt) {
	var e = new Error(msg || ec[ind]);
	e.code = ind;
	if (Error.captureStackTrace) Error.captureStackTrace(e, err);
	if (!nt) throw e;
	return e;
};
var inflt = function(dat, st, buf, dict) {
	var sl = dat.length, dl = dict ? dict.length : 0;
	if (!sl || st.f && !st.l) return buf || new u8(0);
	var noBuf = !buf;
	var resize = noBuf || st.i != 2;
	var noSt = st.i;
	if (noBuf) buf = new u8(sl * 3);
	var cbuf = function(l) {
		var bl = buf.length;
		if (l > bl) {
			var nbuf = new u8(Math.max(bl * 2, l));
			nbuf.set(buf);
			buf = nbuf;
		}
	};
	var final = st.f || 0, pos = st.p || 0, bt = st.b || 0, lm = st.l, dm = st.d, lbt = st.m, dbt = st.n;
	var tbts = sl * 8;
	do {
		if (!lm) {
			final = bits(dat, pos, 1);
			var type = bits(dat, pos + 1, 3);
			pos += 3;
			if (!type) {
				var s = shft(pos) + 4, l = dat[s - 4] | dat[s - 3] << 8, t = s + l;
				if (t > sl) {
					if (noSt) err(0);
					break;
				}
				if (resize) cbuf(bt + l);
				buf.set(dat.subarray(s, t), bt);
				st.b = bt += l, st.p = pos = t * 8, st.f = final;
				continue;
			} else if (type == 1) lm = flrm, dm = fdrm, lbt = 9, dbt = 5;
			else if (type == 2) {
				var hLit = bits(dat, pos, 31) + 257, hcLen = bits(dat, pos + 10, 15) + 4;
				var tl = hLit + bits(dat, pos + 5, 31) + 1;
				pos += 14;
				var ldt = new u8(tl);
				var clt = new u8(19);
				for (var i = 0; i < hcLen; ++i) clt[clim[i]] = bits(dat, pos + i * 3, 7);
				pos += hcLen * 3;
				var clb = max(clt), clbmsk = (1 << clb) - 1;
				var clm = hMap(clt, clb, 1);
				for (var i = 0; i < tl;) {
					var r = clm[bits(dat, pos, clbmsk)];
					pos += r & 15;
					var s = r >> 4;
					if (s < 16) ldt[i++] = s;
					else {
						var c = 0, n = 0;
						if (s == 16) n = 3 + bits(dat, pos, 3), pos += 2, c = ldt[i - 1];
						else if (s == 17) n = 3 + bits(dat, pos, 7), pos += 3;
						else if (s == 18) n = 11 + bits(dat, pos, 127), pos += 7;
						while (n--) ldt[i++] = c;
					}
				}
				var lt = ldt.subarray(0, hLit), dt = ldt.subarray(hLit);
				lbt = max(lt);
				dbt = max(dt);
				lm = hMap(lt, lbt, 1);
				dm = hMap(dt, dbt, 1);
			} else err(1);
			if (pos > tbts) {
				if (noSt) err(0);
				break;
			}
		}
		if (resize) cbuf(bt + 131072);
		var lms = (1 << lbt) - 1, dms = (1 << dbt) - 1;
		var lpos = pos;
		for (;; lpos = pos) {
			var c = lm[bits16(dat, pos) & lms], sym = c >> 4;
			pos += c & 15;
			if (pos > tbts) {
				if (noSt) err(0);
				break;
			}
			if (!c) err(2);
			if (sym < 256) buf[bt++] = sym;
			else if (sym == 256) {
				lpos = pos, lm = null;
				break;
			} else {
				var add = sym - 254;
				if (sym > 264) {
					var i = sym - 257, b = fleb[i];
					add = bits(dat, pos, (1 << b) - 1) + fl[i];
					pos += b;
				}
				var d = dm[bits16(dat, pos) & dms], dsym = d >> 4;
				if (!d) err(3);
				pos += d & 15;
				var dt = fd[dsym];
				if (dsym > 3) {
					var b = fdeb[dsym];
					dt += bits16(dat, pos) & (1 << b) - 1, pos += b;
				}
				if (pos > tbts) {
					if (noSt) err(0);
					break;
				}
				if (resize) cbuf(bt + 131072);
				var end = bt + add;
				if (bt < dt) {
					var shift = dl - dt, dend = Math.min(dt, end);
					if (shift + bt < 0) err(3);
					for (; bt < dend; ++bt) buf[bt] = dict[shift + bt];
				}
				for (; bt < end; ++bt) buf[bt] = buf[bt - dt];
			}
		}
		st.l = lm, st.p = lpos, st.b = bt, st.f = final;
		if (lm) final = 1, st.m = lbt, st.d = dm, st.n = dbt;
	} while (!final);
	return bt != buf.length && noBuf ? slc(buf, 0, bt) : buf.subarray(0, bt);
};
var wbits = function(d, p, v) {
	v <<= p & 7;
	var o = p / 8 | 0;
	d[o] |= v;
	d[o + 1] |= v >> 8;
};
var wbits16 = function(d, p, v) {
	v <<= p & 7;
	var o = p / 8 | 0;
	d[o] |= v;
	d[o + 1] |= v >> 8;
	d[o + 2] |= v >> 16;
};
var hTree = function(d, mb) {
	var t = [];
	for (var i = 0; i < d.length; ++i) if (d[i]) t.push({
		s: i,
		f: d[i]
	});
	var s = t.length;
	var t2 = t.slice();
	if (!s) return {
		t: et,
		l: 0
	};
	if (s == 1) {
		var v = new u8(t[0].s + 1);
		v[t[0].s] = 1;
		return {
			t: v,
			l: 1
		};
	}
	t.sort(function(a, b) {
		return a.f - b.f;
	});
	t.push({
		s: -1,
		f: 25001
	});
	var l = t[0], r = t[1], i0 = 0, i1 = 1, i2 = 2;
	t[0] = {
		s: -1,
		f: l.f + r.f,
		l,
		r
	};
	while (i1 != s - 1) {
		l = t[t[i0].f < t[i2].f ? i0++ : i2++];
		r = t[i0 != i1 && t[i0].f < t[i2].f ? i0++ : i2++];
		t[i1++] = {
			s: -1,
			f: l.f + r.f,
			l,
			r
		};
	}
	var maxSym = t2[0].s;
	for (var i = 1; i < s; ++i) if (t2[i].s > maxSym) maxSym = t2[i].s;
	var tr = new u16(maxSym + 1);
	var mbt = ln(t[i1 - 1], tr, 0);
	if (mbt > mb) {
		var i = 0, dt = 0;
		var lft = mbt - mb, cst = 1 << lft;
		t2.sort(function(a, b) {
			return tr[b.s] - tr[a.s] || a.f - b.f;
		});
		for (; i < s; ++i) {
			var i2_1 = t2[i].s;
			if (tr[i2_1] > mb) {
				dt += cst - (1 << mbt - tr[i2_1]);
				tr[i2_1] = mb;
			} else break;
		}
		dt >>= lft;
		while (dt > 0) {
			var i2_2 = t2[i].s;
			if (tr[i2_2] < mb) dt -= 1 << mb - tr[i2_2]++ - 1;
			else ++i;
		}
		for (; i >= 0 && dt; --i) {
			var i2_3 = t2[i].s;
			if (tr[i2_3] == mb) {
				--tr[i2_3];
				++dt;
			}
		}
		mbt = mb;
	}
	return {
		t: new u8(tr),
		l: mbt
	};
};
var ln = function(n, l, d) {
	return n.s == -1 ? Math.max(ln(n.l, l, d + 1), ln(n.r, l, d + 1)) : l[n.s] = d;
};
var lc = function(c) {
	var s = c.length;
	while (s && !c[--s]);
	var cl = new u16(++s);
	var cli = 0, cln = c[0], cls = 1;
	var w = function(v) {
		cl[cli++] = v;
	};
	for (var i = 1; i <= s; ++i) if (c[i] == cln && i != s) ++cls;
	else {
		if (!cln && cls > 2) {
			for (; cls > 138; cls -= 138) w(32754);
			if (cls > 2) {
				w(cls > 10 ? cls - 11 << 5 | 28690 : cls - 3 << 5 | 12305);
				cls = 0;
			}
		} else if (cls > 3) {
			w(cln), --cls;
			for (; cls > 6; cls -= 6) w(8304);
			if (cls > 2) w(cls - 3 << 5 | 8208), cls = 0;
		}
		while (cls--) w(cln);
		cls = 1;
		cln = c[i];
	}
	return {
		c: cl.subarray(0, cli),
		n: s
	};
};
var clen = function(cf, cl) {
	var l = 0;
	for (var i = 0; i < cl.length; ++i) l += cf[i] * cl[i];
	return l;
};
var wfblk = function(out, pos, dat) {
	var s = dat.length;
	var o = shft(pos + 2);
	out[o] = s & 255;
	out[o + 1] = s >> 8;
	out[o + 2] = out[o] ^ 255;
	out[o + 3] = out[o + 1] ^ 255;
	for (var i = 0; i < s; ++i) out[o + i + 4] = dat[i];
	return (o + 4 + s) * 8;
};
var wblk = function(dat, out, final, syms, lf, df, eb, li, bs, bl, p) {
	wbits(out, p++, final);
	++lf[256];
	var _a = hTree(lf, 15), dlt = _a.t, mlb = _a.l;
	var _b = hTree(df, 15), ddt = _b.t, mdb = _b.l;
	var _c = lc(dlt), lclt = _c.c, nlc = _c.n;
	var _d = lc(ddt), lcdt = _d.c, ndc = _d.n;
	var lcfreq = new u16(19);
	for (var i = 0; i < lclt.length; ++i) ++lcfreq[lclt[i] & 31];
	for (var i = 0; i < lcdt.length; ++i) ++lcfreq[lcdt[i] & 31];
	var _e = hTree(lcfreq, 7), lct = _e.t, mlcb = _e.l;
	var nlcc = 19;
	for (; nlcc > 4 && !lct[clim[nlcc - 1]]; --nlcc);
	var flen = bl + 5 << 3;
	var ftlen = clen(lf, flt) + clen(df, fdt) + eb;
	var dtlen = clen(lf, dlt) + clen(df, ddt) + eb + 14 + 3 * nlcc + clen(lcfreq, lct) + 2 * lcfreq[16] + 3 * lcfreq[17] + 7 * lcfreq[18];
	if (bs >= 0 && flen <= ftlen && flen <= dtlen) return wfblk(out, p, dat.subarray(bs, bs + bl));
	var lm, ll, dm, dl;
	wbits(out, p, 1 + (dtlen < ftlen)), p += 2;
	if (dtlen < ftlen) {
		lm = hMap(dlt, mlb, 0), ll = dlt, dm = hMap(ddt, mdb, 0), dl = ddt;
		var llm = hMap(lct, mlcb, 0);
		wbits(out, p, nlc - 257);
		wbits(out, p + 5, ndc - 1);
		wbits(out, p + 10, nlcc - 4);
		p += 14;
		for (var i = 0; i < nlcc; ++i) wbits(out, p + 3 * i, lct[clim[i]]);
		p += 3 * nlcc;
		var lcts = [lclt, lcdt];
		for (var it = 0; it < 2; ++it) {
			var clct = lcts[it];
			for (var i = 0; i < clct.length; ++i) {
				var len = clct[i] & 31;
				wbits(out, p, llm[len]), p += lct[len];
				if (len > 15) wbits(out, p, clct[i] >> 5 & 127), p += clct[i] >> 12;
			}
		}
	} else lm = flm, ll = flt, dm = fdm, dl = fdt;
	for (var i = 0; i < li; ++i) {
		var sym = syms[i];
		if (sym > 255) {
			var len = sym >> 18 & 31;
			wbits16(out, p, lm[len + 257]), p += ll[len + 257];
			if (len > 7) wbits(out, p, sym >> 23 & 31), p += fleb[len];
			var dst = sym & 31;
			wbits16(out, p, dm[dst]), p += dl[dst];
			if (dst > 3) wbits16(out, p, sym >> 5 & 8191), p += fdeb[dst];
		} else wbits16(out, p, lm[sym]), p += ll[sym];
	}
	wbits16(out, p, lm[256]);
	return p + ll[256];
};
var deo = /*#__PURE__*/ new i32([
	65540,
	131080,
	131088,
	131104,
	262176,
	1048704,
	1048832,
	2114560,
	2117632
]);
var et = /*#__PURE__*/ new u8(0);
var dflt = function(dat, lvl, plvl, pre, post, st) {
	var s = st.z || dat.length;
	var o = new u8(pre + s + 5 * (1 + Math.ceil(s / 7e3)) + post);
	var w = o.subarray(pre, o.length - post);
	var lst = st.l;
	var pos = (st.r || 0) & 7;
	if (lvl) {
		if (pos) w[0] = st.r >> 3;
		var opt = deo[lvl - 1];
		var n = opt >> 13, c = opt & 8191;
		var msk_1 = (1 << plvl) - 1;
		var prev = st.p || new u16(32768), head = st.h || new u16(msk_1 + 1);
		var bs1_1 = Math.ceil(plvl / 3), bs2_1 = 2 * bs1_1;
		var hsh = function(i) {
			return (dat[i] ^ dat[i + 1] << bs1_1 ^ dat[i + 2] << bs2_1) & msk_1;
		};
		var syms = new i32(25e3);
		var lf = new u16(288), df = new u16(32);
		var lc_1 = 0, eb = 0, i = st.i || 0, li = 0, wi = st.w || 0, bs = 0;
		for (; i + 2 < s; ++i) {
			var hv = hsh(i);
			var imod = i & 32767, pimod = head[hv];
			prev[imod] = pimod;
			head[hv] = imod;
			if (wi <= i) {
				var rem = s - i;
				if ((lc_1 > 7e3 || li > 24576) && (rem > 423 || !lst)) {
					pos = wblk(dat, w, 0, syms, lf, df, eb, li, bs, i - bs, pos);
					li = lc_1 = eb = 0, bs = i;
					for (var j = 0; j < 286; ++j) lf[j] = 0;
					for (var j = 0; j < 30; ++j) df[j] = 0;
				}
				var l = 2, d = 0, ch_1 = c, dif = imod - pimod & 32767;
				if (rem > 2 && hv == hsh(i - dif)) {
					var maxn = Math.min(n, rem) - 1;
					var maxd = Math.min(32767, i);
					var ml = Math.min(258, rem);
					while (dif <= maxd && --ch_1 && imod != pimod) {
						if (dat[i + l] == dat[i + l - dif]) {
							var nl = 0;
							for (; nl < ml && dat[i + nl] == dat[i + nl - dif]; ++nl);
							if (nl > l) {
								l = nl, d = dif;
								if (nl > maxn) break;
								var mmd = Math.min(dif, nl - 2);
								var md = 0;
								for (var j = 0; j < mmd; ++j) {
									var ti = i - dif + j & 32767;
									var cd = ti - prev[ti] & 32767;
									if (cd > md) md = cd, pimod = ti;
								}
							}
						}
						imod = pimod, pimod = prev[imod];
						dif += imod - pimod & 32767;
					}
				}
				if (d) {
					syms[li++] = 268435456 | revfl[l] << 18 | revfd[d];
					var lin = revfl[l] & 31, din = revfd[d] & 31;
					eb += fleb[lin] + fdeb[din];
					++lf[257 + lin];
					++df[din];
					wi = i + l;
					++lc_1;
				} else {
					syms[li++] = dat[i];
					++lf[dat[i]];
				}
			}
		}
		for (i = Math.max(i, wi); i < s; ++i) {
			syms[li++] = dat[i];
			++lf[dat[i]];
		}
		pos = wblk(dat, w, lst, syms, lf, df, eb, li, bs, i - bs, pos);
		if (!lst) {
			st.r = pos & 7 | w[pos / 8 | 0] << 3;
			pos -= 7;
			st.h = head, st.p = prev, st.i = i, st.w = wi;
		}
	} else {
		for (var i = st.w || 0; i < s + lst; i += 65535) {
			var e = i + 65535;
			if (e >= s) {
				w[pos / 8 | 0] = lst;
				e = s;
			}
			pos = wfblk(w, pos + 1, dat.subarray(i, e));
		}
		st.i = s;
	}
	return slc(o, 0, pre + shft(pos) + post);
};
var crct = /*#__PURE__*/ (function() {
	var t = /* @__PURE__ */ new Int32Array(256);
	for (var i = 0; i < 256; ++i) {
		var c = i, k = 9;
		while (--k) c = (c & 1 && -306674912) ^ c >>> 1;
		t[i] = c;
	}
	return t;
})();
var crc = function() {
	var c = -1;
	return {
		p: function(d) {
			var cr = c;
			for (var i = 0; i < d.length; ++i) cr = crct[cr & 255 ^ d[i]] ^ cr >>> 8;
			c = cr;
		},
		d: function() {
			return ~c;
		}
	};
};
var dopt = function(dat, opt, pre, post, st) {
	if (!st) {
		st = { l: 1 };
		if (opt.dictionary) {
			var dict = opt.dictionary.subarray(-32768);
			var newDat = new u8(dict.length + dat.length);
			newDat.set(dict);
			newDat.set(dat, dict.length);
			dat = newDat;
			st.w = dict.length;
		}
	}
	return dflt(dat, opt.level == null ? 6 : opt.level, opt.mem == null ? st.l ? Math.ceil(Math.max(8, Math.min(13, Math.log(dat.length))) * 1.5) : 20 : 12 + opt.mem, pre, post, st);
};
var mrg = function(a, b) {
	var o = {};
	for (var k in a) o[k] = a[k];
	for (var k in b) o[k] = b[k];
	return o;
};
var b2 = function(d, b) {
	return d[b] | d[b + 1] << 8;
};
var b4 = function(d, b) {
	return (d[b] | d[b + 1] << 8 | d[b + 2] << 16 | d[b + 3] << 24) >>> 0;
};
var b8 = function(d, b) {
	return b4(d, b) + b4(d, b + 4) * 4294967296;
};
var wbytes = function(d, b, v) {
	for (; v; ++b) d[b] = v, v >>>= 8;
};
/**
* Compresses data with DEFLATE without any wrapper
* @param data The data to compress
* @param opts The compression options
* @returns The deflated version of the data
*/
function deflateSync(data, opts) {
	return dopt(data, opts || {}, 0, 0);
}
function inflateSync(data, opts) {
	return inflt(data, { i: 2 }, opts && opts.out, opts && opts.dictionary);
}
var fltn = function(d, p, t, o) {
	for (var k in d) {
		var val = d[k], n = p + k, op = o;
		if (Array.isArray(val)) op = mrg(o, val[1]), val = val[0];
		if (ArrayBuffer.isView(val)) t[n] = [val, op];
		else {
			t[n += "/"] = [new u8(0), op];
			fltn(val, n, t, o);
		}
	}
};
var te = typeof TextEncoder != "undefined" && /*#__PURE__*/ new TextEncoder();
var td = typeof TextDecoder != "undefined" && /*#__PURE__*/ new TextDecoder();
try {
	td.decode(et, { stream: true });
} catch (e) {}
var dutf8 = function(d) {
	for (var r = "", i = 0;;) {
		var c = d[i++];
		var eb = (c > 127) + (c > 223) + (c > 239);
		if (i + eb > d.length) return {
			s: r,
			r: slc(d, i - 1)
		};
		if (!eb) r += String.fromCharCode(c);
		else if (eb == 3) c = ((c & 15) << 18 | (d[i++] & 63) << 12 | (d[i++] & 63) << 6 | d[i++] & 63) - 65536, r += String.fromCharCode(55296 | c >> 10, 56320 | c & 1023);
		else if (eb & 1) r += String.fromCharCode((c & 31) << 6 | d[i++] & 63);
		else r += String.fromCharCode((c & 15) << 12 | (d[i++] & 63) << 6 | d[i++] & 63);
	}
};
/**
* Converts a string into a Uint8Array for use with compression/decompression methods
* @param str The string to encode
* @param latin1 Whether or not to interpret the data as Latin-1. This should
*               not need to be true unless decoding a binary string.
* @returns The string encoded in UTF-8/Latin-1 binary
*/
function strToU8(str, latin1) {
	if (latin1) {
		var ar_1 = new u8(str.length);
		for (var i = 0; i < str.length; ++i) ar_1[i] = str.charCodeAt(i);
		return ar_1;
	}
	if (te) return te.encode(str);
	var l = str.length;
	var ar = new u8(str.length + (str.length >> 1));
	var ai = 0;
	var w = function(v) {
		ar[ai++] = v;
	};
	for (var i = 0; i < l; ++i) {
		if (ai + 5 > ar.length) {
			var n = new u8(ai + 8 + (l - i << 1));
			n.set(ar);
			ar = n;
		}
		var c = str.charCodeAt(i);
		if (c < 128 || latin1) w(c);
		else if (c < 2048) w(192 | c >> 6), w(128 | c & 63);
		else if (c > 55295 && c < 57344) c = 65536 + (c & 1047552) | str.charCodeAt(++i) & 1023, w(240 | c >> 18), w(128 | c >> 12 & 63), w(128 | c >> 6 & 63), w(128 | c & 63);
		else w(224 | c >> 12), w(128 | c >> 6 & 63), w(128 | c & 63);
	}
	return slc(ar, 0, ai);
}
/**
* Converts a Uint8Array to a string
* @param dat The data to decode to string
* @param latin1 Whether or not to interpret the data as Latin-1. This should
*               not need to be true unless encoding to binary string.
* @returns The original UTF-8/Latin-1 string
*/
function strFromU8(dat, latin1) {
	if (latin1) {
		var r = "";
		for (var i = 0; i < dat.length; i += 16384) r += String.fromCharCode.apply(null, dat.subarray(i, i + 16384));
		return r;
	} else if (td) return td.decode(dat);
	else {
		var _a = dutf8(dat), s = _a.s, r = _a.r;
		if (r.length) err(8);
		return s;
	}
}
var slzh = function(d, b) {
	return b + 30 + b2(d, b + 26) + b2(d, b + 28);
};
var zh = function(d, b, z) {
	var fnl = b2(d, b + 28), efl = b2(d, b + 30), fn = strFromU8(d.subarray(b + 46, b + 46 + fnl), !(b2(d, b + 8) & 2048)), es = b + 46 + fnl;
	var _a = z64hs(d, es, efl, z, b4(d, b + 20), b4(d, b + 24), b4(d, b + 42)), sc = _a[0], su = _a[1], off = _a[2];
	return [
		b2(d, b + 10),
		sc,
		su,
		fn,
		es + efl + b2(d, b + 32),
		off
	];
};
var z64hs = function(d, b, l, z, sc, su, off) {
	var nsc = sc == 4294967295, nsu = su == 4294967295, noff = off == 4294967295, e = b + l;
	var nf = nsc + nsu + noff;
	if (z && nf) {
		for (; b + 4 < e; b += 4 + b2(d, b + 2)) if (b2(d, b) == 1) return [
			nsc ? b8(d, b + 4 + 8 * nsu) : sc,
			nsu ? b8(d, b + 4) : su,
			noff ? b8(d, b + 4 + 8 * (nsu + nsc)) : off,
			1
		];
		if (z < 2) err(13);
	}
	return [
		sc,
		su,
		off,
		0
	];
};
var exfl = function(ex) {
	var le = 0;
	if (ex) for (var k in ex) {
		var l = ex[k].length;
		if (l > 65535) err(9);
		le += l + 4;
	}
	return le;
};
var wzh = function(d, b, f, fn, u, c, ce, co) {
	var fl = fn.length, ex = f.extra, col = co && co.length;
	var exl = exfl(ex);
	wbytes(d, b, ce != null ? 33639248 : 67324752), b += 4;
	if (ce != null) d[b++] = 20, d[b++] = f.os;
	d[b] = 20, b += 2;
	d[b++] = f.flag << 1 | (c < 0 && 8), d[b++] = u && 8;
	d[b++] = f.compression & 255, d[b++] = f.compression >> 8;
	var dt = new Date(f.mtime == null ? Date.now() : f.mtime), y = dt.getFullYear() - 1980;
	if (y < 0 || y > 119) err(10);
	wbytes(d, b, y << 25 | dt.getMonth() + 1 << 21 | dt.getDate() << 16 | dt.getHours() << 11 | dt.getMinutes() << 5 | dt.getSeconds() >> 1), b += 4;
	if (c != -1) {
		wbytes(d, b, f.crc);
		wbytes(d, b + 4, c < 0 ? -c - 2 : c);
		wbytes(d, b + 8, f.size);
	}
	wbytes(d, b + 12, fl);
	wbytes(d, b + 14, exl), b += 16;
	if (ce != null) {
		wbytes(d, b, col);
		wbytes(d, b + 6, f.attrs);
		wbytes(d, b + 10, ce), b += 14;
	}
	d.set(fn, b);
	b += fl;
	if (exl) for (var k in ex) {
		var exf = ex[k], l = exf.length;
		wbytes(d, b, +k);
		wbytes(d, b + 2, l);
		d.set(exf, b + 4), b += 4 + l;
	}
	if (col) d.set(co, b), b += col;
	return b;
};
var wzf = function(o, b, c, d, e) {
	wbytes(o, b, 101010256);
	wbytes(o, b + 8, c);
	wbytes(o, b + 10, c);
	wbytes(o, b + 12, d);
	wbytes(o, b + 16, e);
};
/**
* Synchronously creates a ZIP file. Prefer using `zip` for better performance
* with more than one file.
* @param data The directory structure for the ZIP archive
* @param opts The main options, merged with per-file options
* @returns The generated ZIP archive
*/
function zipSync(data, opts) {
	if (!opts) opts = {};
	var r = {};
	var files = [];
	fltn(data, "", r, opts);
	var o = 0;
	var tot = 0;
	for (var fn in r) {
		var _a = r[fn], file = _a[0], p = _a[1];
		var compression = p.level == 0 ? 0 : 8;
		var f = strToU8(fn), s = f.length;
		var com = p.comment, m = com && strToU8(com), ms = m && m.length;
		var exl = exfl(p.extra);
		if (s > 65535) err(11);
		var d = compression ? deflateSync(file, p) : file, l = d.length;
		var c = crc();
		c.p(file);
		files.push(mrg(p, {
			size: file.length,
			crc: c.d(),
			c: d,
			f,
			m,
			u: s != fn.length || m && com.length != ms,
			o,
			compression
		}));
		o += 30 + s + exl + l;
		tot += 76 + 2 * (s + exl) + (ms || 0) + l;
	}
	var out = new u8(tot + 22), oe = o, cdl = tot - o;
	for (var i = 0; i < files.length; ++i) {
		var f = files[i];
		wzh(out, f.o, f, f.f, f.u, f.c.length);
		var badd = 30 + f.f.length + exfl(f.extra);
		out.set(f.c, f.o + badd);
		wzh(out, o, f, f.f, f.u, f.c.length, f.o, f.m), o += 16 + badd + (f.m ? f.m.length : 0);
	}
	wzf(out, o, files.length, cdl, oe);
	return out;
}
/**
* Synchronously decompresses a ZIP archive. Prefer using `unzip` for better
* performance with more than one file.
* @param data The raw compressed ZIP file
* @param opts The ZIP extraction options
* @returns The decompressed files
*/
function unzipSync(data, opts) {
	var files = {};
	var e = data.length - 22;
	for (; b4(data, e) != 101010256; --e) if (!e || data.length - e > 65558) err(13);
	var c = b2(data, e + 8);
	if (!c) return {};
	var o = b4(data, e + 16);
	var z = b4(data, e - 20) == 117853008;
	if (z) {
		var ze = b4(data, e - 12);
		z = b4(data, ze) == 101075792;
		if (z) {
			c = b4(data, ze + 32);
			o = b4(data, ze + 48);
		}
	}
	var fltr = opts && opts.filter;
	for (var i = 0; i < c; ++i) {
		var _a = zh(data, o, z), c_2 = _a[0], sc = _a[1], su = _a[2], fn = _a[3], no = _a[4], off = _a[5], b = slzh(data, off);
		o = no;
		if (!fltr || fltr({
			name: fn,
			size: sc,
			originalSize: su,
			compression: c_2
		})) {
			if (!c_2) files[fn] = slc(data, b, b + sc);
			else if (c_2 == 8) files[fn] = inflateSync(data.subarray(b, b + sc), { out: new u8(su) });
			else err(14, "unknown compression type " + c_2);
		}
	}
	return files;
}
//#endregion
//#region dist-electron/storageManager.js
const SUBDIRS = [
	"config",
	"branding",
	"database",
	"photos",
	"recovery",
	"logs",
	"exports"
];
const DEFAULT_BRANDING = {
	businessName: "WhizPoint Studio",
	taglineOrContact: "",
	logoDataUrl: null,
	showFooterOnProof: true,
	defaultWatermarkEnabled: false,
	defaultWatermarkText: "PROOF COPY — NOT FOR PRODUCTION",
	defaultWatermarkOpacity: .14,
	setupCompleted: false,
	installedAt: null,
	updatedAt: (/* @__PURE__ */ new Date()).toISOString()
};
function sanitizeKey(name) {
	return String(name || "default").replace(/[^a-zA-Z0-9_.-]/g, "_");
}
function getPointerFilePath() {
	return path.join(app.getPath("userData"), "whizid-storage-root.json");
}
function getDefaultProgramDataRoot() {
	if (process.platform === "win32") {
		const programData = process.env.ProgramData || process.env.ALLUSERSPROFILE || "C:\\ProgramData";
		return path.join(programData, "whizid");
	}
	return path.join(app.getPath("appData"), "whizid");
}
function ensureWritableDir(dirPath) {
	try {
		fs.mkdirSync(dirPath, { recursive: true });
		for (const sub of SUBDIRS) fs.mkdirSync(path.join(dirPath, sub), { recursive: true });
		const probe = path.join(dirPath, "config", `.write_probe_${process.pid}_${Date.now()}.tmp`);
		fs.writeFileSync(probe, "ok", "utf-8");
		fs.unlinkSync(probe);
		return { ok: true };
	} catch (err) {
		return {
			ok: false,
			error: err?.message || String(err)
		};
	}
}
let cachedRoot = null;
function resolveStorageRoot(forceRefresh = false) {
	const defaultPath = getDefaultProgramDataRoot();
	if (cachedRoot && !forceRefresh) return {
		...cachedRoot,
		defaultPath
	};
	let candidate = defaultPath;
	try {
		const pointerPath = getPointerFilePath();
		if (fs.existsSync(pointerPath)) {
			const parsed = JSON.parse(fs.readFileSync(pointerPath, "utf-8"));
			if (parsed?.customRoot && typeof parsed.customRoot === "string" && parsed.customRoot.trim()) candidate = path.resolve(parsed.customRoot.trim());
		}
	} catch {}
	const check = ensureWritableDir(candidate);
	if (check.ok) {
		cachedRoot = {
			rootPath: candidate,
			isFallback: false
		};
		return {
			...cachedRoot,
			defaultPath
		};
	}
	const localFallback = process.platform === "win32" ? path.join(process.env.LOCALAPPDATA || app.getPath("userData"), "whizid") : path.join(app.getPath("userData"), "whizid-data");
	ensureWritableDir(localFallback);
	cachedRoot = {
		rootPath: localFallback,
		isFallback: true,
		fallbackReason: check.error || "Primary ProgramData folder is not writable"
	};
	return {
		...cachedRoot,
		defaultPath
	};
}
function setCustomStorageRoot(newPath) {
	const pointerPath = getPointerFilePath();
	fs.mkdirSync(path.dirname(pointerPath), { recursive: true });
	if (!newPath || !newPath.trim()) {
		if (fs.existsSync(pointerPath)) fs.unlinkSync(pointerPath);
	} else {
		const resolved = path.resolve(newPath.trim());
		const check = ensureWritableDir(resolved);
		if (!check.ok) throw new Error(`Cannot write to folder "${resolved}": ${check.error}`);
		fs.writeFileSync(pointerPath, JSON.stringify({ customRoot: resolved }, null, 2), "utf-8");
	}
	return resolveStorageRoot(true);
}
async function atomicWriteText(targetPath, content) {
	await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
	const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
	await fs.promises.writeFile(tmpPath, content, "utf-8");
	await fs.promises.rename(tmpPath, targetPath);
}
async function atomicWriteBuffer(targetPath, buf) {
	await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
	const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
	await fs.promises.writeFile(tmpPath, buf);
	await fs.promises.rename(tmpPath, targetPath);
}
async function readStoreJson(storeName) {
	const { rootPath } = resolveStorageRoot();
	const filePath = path.join(rootPath, "database", `${sanitizeKey(storeName)}.json`);
	try {
		if (!fs.existsSync(filePath)) return null;
		return await fs.promises.readFile(filePath, "utf-8");
	} catch {
		return null;
	}
}
async function writeStoreJson(storeName, value) {
	const { rootPath } = resolveStorageRoot();
	await atomicWriteText(path.join(rootPath, "database", `${sanitizeKey(storeName)}.json`), value);
}
async function removeStoreJson(storeName) {
	const { rootPath } = resolveStorageRoot();
	const filePath = path.join(rootPath, "database", `${sanitizeKey(storeName)}.json`);
	try {
		if (fs.existsSync(filePath)) await fs.promises.unlink(filePath);
	} catch {}
}
function storeBinaryPath(storeName) {
	const { rootPath } = resolveStorageRoot();
	return path.join(rootPath, "database", `${sanitizeKey(storeName)}.bin`);
}
async function readStoreBinary(storeName) {
	const filePath = storeBinaryPath(storeName);
	try {
		if (!fs.existsSync(filePath)) return null;
		return await fs.promises.readFile(filePath);
	} catch {
		return null;
	}
}
async function writeStoreBinary(storeName, value) {
	await atomicWriteBuffer(storeBinaryPath(storeName), value);
}
async function removeStoreBinary(storeName) {
	const filePath = storeBinaryPath(storeName);
	try {
		if (fs.existsSync(filePath)) await fs.promises.unlink(filePath);
	} catch {}
}
/**
* The license blob is sealed to this machine and must never travel inside a
* user backup — a restored backup would otherwise carry the key and lease to
* another PC (or leak them in a shared archive).
*/
function isLicenseStorePath(relPath) {
	const normalized = relPath.replace(/\\/g, "/").toLowerCase();
	return /^database\/license\.(json|bin)$/.test(normalized);
}
function parseDataUrl(dataUrl) {
	const m = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
	if (!m) return null;
	const mime = m[1].toLowerCase();
	return {
		mime,
		ext: mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : mime.includes("svg") ? "svg" : mime.includes("gif") ? "gif" : "jpg",
		buffer: Buffer.from(m[2], "base64")
	};
}
function mimeFromExt(ext) {
	switch (ext.toLowerCase()) {
		case ".png": return "image/png";
		case ".webp": return "image/webp";
		case ".svg": return "image/svg+xml";
		case ".gif": return "image/gif";
		default: return "image/jpeg";
	}
}
async function savePhotoFile(key, dataUrl) {
	const { rootPath } = resolveStorageRoot();
	const photosDir = path.join(rootPath, "photos");
	const safe = sanitizeKey(key);
	const parsed = parseDataUrl(dataUrl);
	if (parsed) {
		for (const oldExt of [
			"png",
			"jpg",
			"jpeg",
			"webp",
			"txt"
		]) if (oldExt !== parsed.ext) {
			const oldPath = path.join(photosDir, `${safe}.${oldExt}`);
			if (fs.existsSync(oldPath)) await fs.promises.unlink(oldPath).catch(() => {});
		}
		await atomicWriteBuffer(path.join(photosDir, `${safe}.${parsed.ext}`), parsed.buffer);
	} else await atomicWriteText(path.join(photosDir, `${safe}.txt`), dataUrl);
}
async function loadPhotoFiles(keys) {
	const result = {};
	if (!keys.length) return result;
	const { rootPath } = resolveStorageRoot();
	const photosDir = path.join(rootPath, "photos");
	await Promise.all(keys.map(async (key) => {
		const safe = sanitizeKey(key);
		for (const ext of [
			"jpg",
			"png",
			"webp",
			"jpeg"
		]) {
			const p = path.join(photosDir, `${safe}.${ext}`);
			if (fs.existsSync(p)) try {
				const buf = await fs.promises.readFile(p);
				result[key] = `data:${mimeFromExt(`.${ext}`)};base64,${buf.toString("base64")}`;
				return;
			} catch {}
		}
		const txtPath = path.join(photosDir, `${safe}.txt`);
		if (fs.existsSync(txtPath)) try {
			result[key] = await fs.promises.readFile(txtPath, "utf-8");
		} catch {}
	}));
	return result;
}
async function deletePhotoFile(key) {
	const { rootPath } = resolveStorageRoot();
	const photosDir = path.join(rootPath, "photos");
	const safe = sanitizeKey(key);
	for (const ext of [
		"png",
		"jpg",
		"jpeg",
		"webp",
		"txt"
	]) {
		const p = path.join(photosDir, `${safe}.${ext}`);
		if (fs.existsSync(p)) await fs.promises.unlink(p).catch(() => {});
	}
}
async function readBrandingConfig() {
	const { rootPath } = resolveStorageRoot();
	const brandingFile = path.join(rootPath, "branding", "branding.json");
	try {
		if (!fs.existsSync(brandingFile)) return { ...DEFAULT_BRANDING };
		const raw = JSON.parse(await fs.promises.readFile(brandingFile, "utf-8"));
		let logoDataUrl = raw.logoDataUrl || null;
		if (!logoDataUrl) for (const ext of [
			"png",
			"jpg",
			"webp",
			"svg"
		]) {
			const logoPath = path.join(rootPath, "branding", `logo.${ext}`);
			if (fs.existsSync(logoPath)) {
				const buf = await fs.promises.readFile(logoPath);
				logoDataUrl = `data:${mimeFromExt(`.${ext}`)};base64,${buf.toString("base64")}`;
				break;
			}
		}
		return {
			...DEFAULT_BRANDING,
			...raw,
			logoDataUrl
		};
	} catch {
		return { ...DEFAULT_BRANDING };
	}
}
async function saveBrandingConfig(updates) {
	const { rootPath } = resolveStorageRoot();
	const brandingDir = path.join(rootPath, "branding");
	await fs.promises.mkdir(brandingDir, { recursive: true });
	const merged = {
		...await readBrandingConfig(),
		...updates,
		updatedAt: (/* @__PURE__ */ new Date()).toISOString()
	};
	if (updates.logoDataUrl !== void 0) {
		for (const ext of [
			"png",
			"jpg",
			"jpeg",
			"webp",
			"svg"
		]) {
			const oldLogo = path.join(brandingDir, `logo.${ext}`);
			if (fs.existsSync(oldLogo)) await fs.promises.unlink(oldLogo).catch(() => {});
		}
		if (updates.logoDataUrl) {
			const parsed = parseDataUrl(updates.logoDataUrl);
			if (parsed) await atomicWriteBuffer(path.join(brandingDir, `logo.${parsed.ext}`), parsed.buffer);
		}
	}
	await atomicWriteText(path.join(brandingDir, "branding.json"), JSON.stringify(merged, null, 2));
	return merged;
}
async function readSetupState() {
	const { rootPath } = resolveStorageRoot();
	const setupPath = path.join(rootPath, "config", "setup-state.json");
	try {
		if (!fs.existsSync(setupPath)) return {
			completed: false,
			completedAt: null,
			version: app.getVersion(),
			storageRoot: rootPath
		};
		const parsed = JSON.parse(await fs.promises.readFile(setupPath, "utf-8"));
		return {
			completed: Boolean(parsed.completed),
			completedAt: parsed.completedAt || null,
			version: parsed.version || app.getVersion(),
			storageRoot: parsed.storageRoot || rootPath
		};
	} catch {
		return {
			completed: false,
			completedAt: null,
			version: app.getVersion(),
			storageRoot: rootPath
		};
	}
}
async function writeSetupState(completed) {
	const { rootPath } = resolveStorageRoot();
	const setupPath = path.join(rootPath, "config", "setup-state.json");
	const next = {
		completed,
		completedAt: completed ? (/* @__PURE__ */ new Date()).toISOString() : null,
		version: app.getVersion(),
		storageRoot: rootPath
	};
	await atomicWriteText(setupPath, JSON.stringify(next, null, 2));
	return next;
}
async function readRecentFiles() {
	const { rootPath } = resolveStorageRoot();
	const recentPath = path.join(rootPath, "config", "recent-files.json");
	try {
		if (!fs.existsSync(recentPath)) return [];
		const list = JSON.parse(await fs.promises.readFile(recentPath, "utf-8"));
		if (!Array.isArray(list)) return [];
		return list.map((item) => {
			const exists = Boolean(item.filePath && fs.existsSync(item.filePath));
			let sizeBytes;
			if (exists) try {
				sizeBytes = fs.statSync(item.filePath).size;
			} catch {}
			return {
				...item,
				exists,
				sizeBytes
			};
		});
	} catch {
		return [];
	}
}
async function addRecentFile(entry) {
	const { rootPath } = resolveStorageRoot();
	const recentPath = path.join(rootPath, "config", "recent-files.json");
	const existing = await readRecentFiles();
	const normTarget = path.resolve(entry.filePath).toLowerCase();
	const filtered = existing.filter((item) => path.resolve(item.filePath).toLowerCase() !== normTarget);
	const nextList = [{
		filePath: path.resolve(entry.filePath),
		fileName: entry.fileName || path.basename(entry.filePath),
		templateName: entry.templateName || path.basename(entry.filePath),
		kind: entry.kind,
		lastOpenedAt: entry.lastOpenedAt || (/* @__PURE__ */ new Date()).toISOString(),
		cardSize: entry.cardSize
	}, ...filtered].slice(0, 20);
	await atomicWriteText(recentPath, JSON.stringify(nextList, null, 2));
	try {
		app.addRecentDocument(path.resolve(entry.filePath));
	} catch {}
	return readRecentFiles();
}
async function removeRecentFile(filePath) {
	const { rootPath } = resolveStorageRoot();
	const recentPath = path.join(rootPath, "config", "recent-files.json");
	const existing = await readRecentFiles();
	const normTarget = path.resolve(filePath).toLowerCase();
	const nextList = existing.filter((item) => path.resolve(item.filePath).toLowerCase() !== normTarget).map(({ exists: _e, sizeBytes: _s, ...rest }) => rest);
	await atomicWriteText(recentPath, JSON.stringify(nextList, null, 2));
	return readRecentFiles();
}
async function clearRecentFiles() {
	const { rootPath } = resolveStorageRoot();
	await atomicWriteText(path.join(rootPath, "config", "recent-files.json"), "[]");
	return [];
}
async function saveRecoverySnapshot(widJson) {
	const { rootPath } = resolveStorageRoot();
	await atomicWriteText(path.join(rootPath, "recovery", "autosave-template.wid"), widJson);
}
async function loadRecoverySnapshot() {
	const { rootPath } = resolveStorageRoot();
	const recPath = path.join(rootPath, "recovery", "autosave-template.wid");
	try {
		if (!fs.existsSync(recPath)) return null;
		return await fs.promises.readFile(recPath, "utf-8");
	} catch {
		return null;
	}
}
async function clearRecoverySnapshot() {
	const { rootPath } = resolveStorageRoot();
	const recPath = path.join(rootPath, "recovery", "autosave-template.wid");
	try {
		if (fs.existsSync(recPath)) await fs.promises.unlink(recPath);
	} catch {}
}
async function appendPrintAuditLog(entry) {
	const { rootPath } = resolveStorageRoot();
	const logPath = path.join(rootPath, "logs", "print-history.jsonl");
	await fs.promises.mkdir(path.dirname(logPath), { recursive: true });
	await fs.promises.appendFile(logPath, JSON.stringify(entry) + "\n", "utf-8");
}
async function readPrintAuditLogs(limit = 50) {
	const { rootPath } = resolveStorageRoot();
	const logPath = path.join(rootPath, "logs", "print-history.jsonl");
	try {
		if (!fs.existsSync(logPath)) return [];
		return (await fs.promises.readFile(logPath, "utf-8")).trim().split("\n").filter(Boolean).slice(-limit).reverse().map((line) => JSON.parse(line));
	} catch {
		return [];
	}
}
async function getPersistentStorageInfo() {
	const { rootPath, defaultPath, isFallback, fallbackReason } = resolveStorageRoot();
	const databaseFiles = [];
	const dbDir = path.join(rootPath, "database");
	if (fs.existsSync(dbDir)) for (const file of fs.readdirSync(dbDir)) {
		const full = path.join(dbDir, file);
		const st = fs.statSync(full);
		if (st.isFile()) databaseFiles.push({
			key: file.replace(/\.json$/i, ""),
			bytes: st.size
		});
	}
	let photosCount = 0;
	let photosBytes = 0;
	const photosDir = path.join(rootPath, "photos");
	if (fs.existsSync(photosDir)) for (const file of fs.readdirSync(photosDir)) {
		const full = path.join(photosDir, file);
		const st = fs.statSync(full);
		if (st.isFile()) {
			photosCount += 1;
			photosBytes += st.size;
		}
	}
	let brandingBytes = 0;
	const brandingDir = path.join(rootPath, "branding");
	if (fs.existsSync(brandingDir)) for (const file of fs.readdirSync(brandingDir)) {
		const full = path.join(brandingDir, file);
		const st = fs.statSync(full);
		if (st.isFile()) brandingBytes += st.size;
	}
	const recentFiles = await readRecentFiles();
	const dbBytes = databaseFiles.reduce((acc, item) => acc + item.bytes, 0);
	return {
		rootPath,
		defaultPath,
		isFallback,
		fallbackReason,
		writable: ensureWritableDir(rootPath).ok,
		databaseFiles,
		photosCount,
		photosBytes,
		brandingBytes,
		recentFilesCount: recentFiles.length,
		totalBytes: dbBytes + photosBytes + brandingBytes
	};
}
async function clearPersistentStorage() {
	const { rootPath } = resolveStorageRoot();
	for (const sub of [
		"database",
		"photos",
		"recovery"
	]) {
		const dir = path.join(rootPath, sub);
		if (fs.existsSync(dir)) for (const file of fs.readdirSync(dir)) await fs.promises.unlink(path.join(dir, file)).catch(() => {});
	}
}
async function exportFullBackupZip(destPath) {
	const { rootPath } = resolveStorageRoot();
	const entries = {};
	const walk = (dir, relBase) => {
		if (!fs.existsSync(dir)) return;
		for (const item of fs.readdirSync(dir)) {
			const full = path.join(dir, item);
			const rel = relBase ? `${relBase}/${item}` : item;
			const st = fs.statSync(full);
			if (st.isDirectory()) walk(full, rel);
			else if (st.isFile() && !item.endsWith(".tmp") && !isLicenseStorePath(rel)) entries[rel] = new Uint8Array(fs.readFileSync(full));
		}
	};
	for (const sub of [
		"config",
		"branding",
		"database",
		"photos",
		"logs"
	]) walk(path.join(rootPath, sub), sub);
	const zipped = zipSync(entries, { level: 6 });
	await atomicWriteBuffer(destPath, Buffer.from(zipped));
	return {
		filesCount: Object.keys(entries).length,
		bytes: zipped.length
	};
}
async function importFullBackupZip(srcPath) {
	const { rootPath } = resolveStorageRoot();
	const entries = unzipSync(new Uint8Array(await fs.promises.readFile(srcPath)));
	let count = 0;
	for (const [relPath, bytes] of Object.entries(entries)) {
		const cleanRel = relPath.replace(/\\/g, "/").replace(/^\/+/, "");
		if (!cleanRel || cleanRel.includes("..")) continue;
		if (isLicenseStorePath(cleanRel)) continue;
		const target = path.resolve(rootPath, cleanRel);
		if (!target.toLowerCase().startsWith(path.resolve(rootPath).toLowerCase() + path.sep)) continue;
		await atomicWriteBuffer(target, Buffer.from(bytes));
		count += 1;
	}
	return { filesRestored: count };
}
//#endregion
//#region dist-electron/licensePublicKey.js
const LICENSE_PUBLIC_KEY_PEM = "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAV1f6OStGJh/LXCsOOyTlrNYouJaWkQ/4u7TlSEhlpOg=\n-----END PUBLIC KEY-----\n";
//#endregion
//#region dist-electron/licenseManager.js
const STORE_NAME = "license";
const STATE_VERSION = 1;
const STATE_MAGIC = Buffer.from("WPL2", "ascii");
const LEGACY_STATE_MAGIC = Buffer.from("WPL1", "ascii");
const STATE_FORMAT_VERSION = 1;
const METHOD_MACHINE = 0;
const METHOD_SAFE_STORAGE = 1;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const SEALED_HEADER_BYTES = STATE_MAGIC.length + 2;
const MACHINE_BODY_HEADER = 44;
const CLOCK_TOLERANCE_MS = 216e5;
const LAST_SEEN_WRITE_MS = 6e4;
const REQUEST_TIMEOUT_MS = 15e3;
/**
* A packaged installer always talks to the production licensing host. The
* environment override exists for local development only, so a distributed
* build cannot be redirected to a different server or a dev bypass.
*/
const LICENSE_API_BASE = (!app.isPackaged && process.env.WHIZPOINT_LICENSE_API ? process.env.WHIZPOINT_LICENSE_API : "https://api.whizpoint.app").replace(/\/+$/, "");
const LICENSE_DEV_BYPASS = !app.isPackaged && process.env.WHIZPOINT_LICENSE_DEV_BYPASS === "1";
let cachedMachineId = null;
function readWindowsMachineGuid() {
	if (process.platform !== "win32") return null;
	try {
		const output = execFileSync("reg", [
			"query",
			"HKLM\\SOFTWARE\\Microsoft\\Cryptography",
			"/v",
			"MachineGuid"
		], {
			encoding: "utf8",
			windowsHide: true,
			timeout: 5e3
		});
		const match = /MachineGuid\s+REG_SZ\s+([0-9a-fA-F-]+)/.exec(output);
		return match ? match[1] : null;
	} catch {
		return null;
	}
}
function readUnixMachineId() {
	for (const candidate of ["/etc/machine-id", "/var/lib/dbus/machine-id"]) try {
		const value = fs.readFileSync(candidate, "utf8").trim();
		if (value) return value;
	} catch {}
	return null;
}
function getMachineId() {
	if (cachedMachineId) return cachedMachineId;
	const hardware = readWindowsMachineGuid() || readUnixMachineId() || `${os.hostname()}|${os.platform()}|${os.arch()}|${os.cpus()[0]?.model || ""}`;
	cachedMachineId = `mid_${crypto.createHash("sha256").update(`whizpoint-id:${hardware}`).digest("hex").slice(0, 32)}`;
	return cachedMachineId;
}
function getMachineName() {
	return os.hostname() || "Windows PC";
}
function stateKey(salt) {
	return crypto.scryptSync(`whizpoint-id|${getMachineId()}|${os.platform()}|${os.arch()}|license-v1`, salt, 32);
}
function isValidStoredState(value) {
	const candidate = value;
	return Boolean(candidate && candidate.version === STATE_VERSION && typeof candidate.key === "string" && typeof candidate.machineId === "string" && typeof candidate.lease === "string");
}
function safeStorageReady() {
	try {
		return safeStorage.isEncryptionAvailable();
	} catch {
		return false;
	}
}
function sealForMachine(plaintext) {
	const salt = crypto.randomBytes(SALT_BYTES);
	const iv = crypto.randomBytes(IV_BYTES);
	const cipher = crypto.createCipheriv("aes-256-gcm", stateKey(salt), iv);
	const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
	return Buffer.concat([
		salt,
		iv,
		cipher.getAuthTag(),
		ciphertext
	]);
}
function openForMachine(body) {
	if (body.length <= MACHINE_BODY_HEADER) throw new Error("License body is truncated.");
	const saltStart = 0;
	const ivStart = 16;
	const tagStart = 28;
	const cipherStart = 44;
	const decipher = crypto.createDecipheriv("aes-256-gcm", stateKey(body.subarray(saltStart, ivStart)), body.subarray(ivStart, tagStart));
	decipher.setAuthTag(body.subarray(tagStart, cipherStart));
	return Buffer.concat([decipher.update(body.subarray(cipherStart)), decipher.final()]);
}
/** Older WPL1 blobs used a header with a single format byte. */
function openLegacyV1(blob) {
	const saltStart = LEGACY_STATE_MAGIC.length + 1;
	const ivStart = saltStart + SALT_BYTES;
	const tagStart = ivStart + IV_BYTES;
	const cipherStart = tagStart + TAG_BYTES;
	if (blob.length <= cipherStart) throw new Error("Legacy body is truncated.");
	const decipher = crypto.createDecipheriv("aes-256-gcm", stateKey(blob.subarray(saltStart, ivStart)), blob.subarray(ivStart, tagStart));
	decipher.setAuthTag(blob.subarray(tagStart, cipherStart));
	return Buffer.concat([decipher.update(blob.subarray(cipherStart)), decipher.final()]);
}
function parseState(plaintext) {
	try {
		const parsed = JSON.parse(plaintext.toString("utf8"));
		return isValidStoredState(parsed) ? parsed : null;
	} catch {
		return null;
	}
}
/**
* The state is sealed in a binary container, never JSON on disk.
*
*  - Preferred: the OS keystore (DPAPI / Keychain / libsecret) binds the blob
*    to this user and machine, so copying it elsewhere cannot be decrypted.
*  - Fallback: AES-256-GCM with a key derived from this PC's machine ID. The
*    container is authenticated, so editing the machine ID, lease, clock
*    marker or revocation flag invalidates it and the app fails closed.
*/
async function writeState(state) {
	const plaintext = Buffer.from(JSON.stringify(state), "utf8");
	let method = METHOD_MACHINE;
	let body;
	if (safeStorageReady()) try {
		body = safeStorage.encryptString(plaintext.toString("utf8"));
		method = METHOD_SAFE_STORAGE;
	} catch {
		body = sealForMachine(plaintext);
	}
	else body = sealForMachine(plaintext);
	const blob = Buffer.concat([
		STATE_MAGIC,
		Buffer.from([STATE_FORMAT_VERSION, method]),
		body
	]);
	await writeStoreBinary(STORE_NAME, blob);
}
async function loadState() {
	let blob = null;
	try {
		blob = await readStoreBinary(STORE_NAME);
	} catch {
		blob = null;
	}
	if (!blob) {
		let legacy = null;
		try {
			legacy = await readStoreJson(STORE_NAME);
		} catch {
			legacy = null;
		}
		if (!legacy) return {
			state: null,
			tampered: false
		};
		try {
			const parsed = JSON.parse(legacy);
			if (isValidStoredState(parsed)) {
				await writeState(parsed);
				await removeStoreJson(STORE_NAME).catch(() => {});
				return {
					state: parsed,
					tampered: false
				};
			}
		} catch {}
		await removeStoreJson(STORE_NAME).catch(() => {});
		return {
			state: null,
			tampered: true
		};
	}
	if (blob.subarray(0, LEGACY_STATE_MAGIC.length).equals(LEGACY_STATE_MAGIC)) try {
		const state = parseState(openLegacyV1(blob));
		if (!state) return {
			state: null,
			tampered: true
		};
		await writeState(state).catch(() => {});
		return {
			state,
			tampered: false
		};
	} catch {
		return {
			state: null,
			tampered: true
		};
	}
	if (blob.length <= SEALED_HEADER_BYTES || !blob.subarray(0, STATE_MAGIC.length).equals(STATE_MAGIC) || blob[STATE_MAGIC.length] !== STATE_FORMAT_VERSION) return {
		state: null,
		tampered: true
	};
	const method = blob[STATE_MAGIC.length + 1];
	const body = blob.subarray(SEALED_HEADER_BYTES);
	try {
		let plaintext;
		if (method === METHOD_SAFE_STORAGE) {
			if (!safeStorageReady()) return {
				state: null,
				tampered: true
			};
			plaintext = Buffer.from(safeStorage.decryptString(body), "utf8");
		} else if (method === METHOD_MACHINE) plaintext = openForMachine(body);
		else return {
			state: null,
			tampered: true
		};
		const state = parseState(plaintext);
		if (!state) return {
			state: null,
			tampered: true
		};
		return {
			state,
			tampered: false
		};
	} catch {
		return {
			state: null,
			tampered: true
		};
	}
}
async function readState() {
	return (await loadState()).state;
}
async function clearState() {
	await removeStoreBinary(STORE_NAME).catch(() => {});
	await removeStoreJson(STORE_NAME).catch(() => {});
}
/** Display helper: the full key stays inside the main process. */
function maskLicenseKey(key) {
	const match = /^WID-([A-F0-9]{4})-([A-F0-9]{4})-([A-F0-9]{4})-([A-F0-9]{4})$/.exec(String(key || "").trim().toUpperCase());
	return match ? `WID-••••-••••-••••-${match[4]}` : "WID-••••-••••-••••-••••";
}
function decodeLease(lease) {
	const parts = String(lease || "").split(".");
	if (parts.length !== 2) return null;
	try {
		const body = Buffer.from(parts[0], "base64url");
		const signature = Buffer.from(parts[1], "base64url");
		const publicKey = crypto.createPublicKey(LICENSE_PUBLIC_KEY_PEM);
		if (!crypto.verify(null, body, publicKey, signature)) return null;
		const payload = JSON.parse(body.toString("utf8"));
		if (!payload || payload.v !== 1 || payload.status !== "ACTIVE") return null;
		if (!payload.key || !payload.mid || !Number.isFinite(payload.exp)) return null;
		return payload;
	} catch {
		return null;
	}
}
function baseStatus(overrides = {}) {
	return {
		status: "unactivated",
		machineId: getMachineId(),
		machineName: getMachineName(),
		online: false,
		canRetry: true,
		...overrides
	};
}
function stateToActiveStatus(state, payload, online) {
	const remainingMs = payload.exp * 1e3 - Date.now();
	return baseStatus({
		status: "active",
		licenseKeyMasked: maskLicenseKey(state.key),
		plan: state.plan || payload.plan,
		planName: state.planName,
		seats: state.seats || payload.seats,
		seatsUsed: state.seatsUsed,
		accountEmailMasked: state.accountEmailMasked,
		activatedAt: state.activatedAt,
		expiresAt: (/* @__PURE__ */ new Date(payload.exp * 1e3)).toISOString(),
		offlineDaysRemaining: Math.max(0, Math.ceil(remainingMs / 864e5)),
		online
	});
}
async function evaluateLocalState() {
	if (LICENSE_DEV_BYPASS) return baseStatus({
		status: "active",
		message: "Development bypass is enabled.",
		online: false,
		canRetry: false,
		plan: "dev",
		planName: "Development build",
		seats: 999,
		seatsUsed: 1,
		offlineDaysRemaining: 999
	});
	const { state, tampered } = await loadState();
	if (tampered) return baseStatus({
		status: "blocked",
		reason: "STORAGE_TAMPERED",
		message: "The local license store could not be verified. Connect to the internet and re-enter your license key to restore this PC.",
		canRetry: true
	});
	if (!state) return baseStatus();
	if (state.machineId !== getMachineId()) return baseStatus({
		status: "blocked",
		reason: "MACHINE_MISMATCH",
		message: "This license file belongs to a different PC. Activate the key on this machine.",
		canRetry: false
	});
	const now = Date.now();
	const lastSeen = Date.parse(state.lastSeenAt || "");
	if (Number.isFinite(lastSeen) && now + CLOCK_TOLERANCE_MS < lastSeen) return baseStatus({
		status: "blocked",
		reason: "CLOCK_ROLLBACK",
		message: "The system clock has moved backwards. Connect to the internet and restart the app to revalidate the license.",
		licenseKeyMasked: maskLicenseKey(state.key),
		accountEmailMasked: state.accountEmailMasked,
		canRetry: true
	});
	const payload = decodeLease(state.lease);
	if (!payload || payload.mid !== state.machineId || payload.key !== state.key) return baseStatus({
		status: "blocked",
		reason: "INVALID_LEASE",
		message: "The local license file is damaged. Connect to the internet and revalidate, or re-enter your key.",
		licenseKeyMasked: maskLicenseKey(state.key),
		accountEmailMasked: state.accountEmailMasked,
		canRetry: true
	});
	if (state.blockedReason) return baseStatus({
		status: "blocked",
		reason: state.blockedReason,
		message: state.blockedReason === "LICENSE_REVOKED" ? "This license has been revoked. Contact id@whizpoint.app if you believe this is a mistake." : state.blockedReason === "ACCOUNT_SUSPENDED" ? "The account that owns this license is suspended." : state.blockedReason === "NOT_ACTIVATED" ? "This PC is no longer activated for the license. Re-enter your key to activate it again." : "This license is no longer valid for this PC. Connect to the internet to revalidate.",
		licenseKeyMasked: maskLicenseKey(state.key),
		accountEmailMasked: state.accountEmailMasked,
		plan: state.plan,
		planName: state.planName,
		seats: state.seats,
		canRetry: true
	});
	if (payload.exp * 1e3 <= now) return baseStatus({
		status: "expired",
		reason: "LEASE_EXPIRED",
		message: "The offline license window has expired. Connect to the internet and reopen the app to renew it.",
		licenseKeyMasked: maskLicenseKey(state.key),
		accountEmailMasked: state.accountEmailMasked,
		plan: state.plan,
		planName: state.planName,
		seats: state.seats,
		expiresAt: (/* @__PURE__ */ new Date(payload.exp * 1e3)).toISOString(),
		canRetry: true
	});
	if (now > lastSeen + LAST_SEEN_WRITE_MS) {
		state.lastSeenAt = new Date(now).toISOString();
		await writeState(state).catch(() => {});
	}
	return stateToActiveStatus(state, payload, false);
}
async function postJson(pathName, body) {
	const response = await fetch(`${LICENSE_API_BASE}${pathName}`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-cache"
		},
		body: JSON.stringify(body),
		signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
	});
	const data = await response.json().catch(() => ({}));
	return {
		ok: response.ok,
		status: response.status,
		data
	};
}
function isHardRejection(status, code) {
	if (status === 401 || status === 403 || status === 404 || status === 409) return true;
	if (!code) return status >= 400 && status < 500;
	return [
		"LICENSE_REVOKED",
		"ACCOUNT_SUSPENDED",
		"ORDER_NOT_PAID",
		"LICENSE_NOT_FOUND",
		"NOT_ACTIVATED",
		"SEAT_LIMIT",
		"INVALID_LICENSE_KEY"
	].includes(code);
}
async function applyGrant(grant) {
	const payload = decodeLease(grant.lease);
	if (!payload) throw new Error("The licensing server returned a lease this build cannot verify. Update the app and try again.");
	const machineId = getMachineId();
	if (payload.mid !== machineId) throw new Error("The licensing server returned a lease for a different PC.");
	const now = (/* @__PURE__ */ new Date()).toISOString();
	const previous = await readState();
	const state = {
		version: STATE_VERSION,
		key: grant.license.key,
		machineId,
		lease: grant.lease,
		leaseExpiresAt: grant.expiresAt,
		plan: grant.license.plan,
		planName: grant.license.planName,
		seats: grant.license.seats,
		seatsUsed: grant.activation.seatsUsed,
		accountEmailMasked: grant.account?.emailMasked || previous?.accountEmailMasked,
		activatedAt: previous && previous.key === grant.license.key ? previous.activatedAt : now,
		lastSeenAt: now,
		blockedReason: null,
		blockedAt: null
	};
	await writeState(state);
	return stateToActiveStatus(state, payload, true);
}
function rejectionStatus(data, fallback) {
	const code = typeof data?.code === "string" ? data.code : void 0;
	return baseStatus({
		status: code === "LICENSE_REVOKED" || code === "ACCOUNT_SUSPENDED" ? "blocked" : "unactivated",
		reason: code,
		message: typeof data?.error === "string" && data.error || fallback,
		canRetry: true
	});
}
async function markBlocked(reason) {
	const state = await readState();
	if (!state) return;
	state.blockedReason = reason;
	state.blockedAt = (/* @__PURE__ */ new Date()).toISOString();
	await writeState(state).catch(() => {});
}
async function activateWithKey(rawKey) {
	const key = String(rawKey || "").trim().toUpperCase();
	if (!/^WID-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/.test(key)) return baseStatus({
		status: "unactivated",
		reason: "INVALID_LICENSE_KEY",
		message: "Enter a valid key in the form WID-XXXX-XXXX-XXXX-XXXX."
	});
	let result;
	try {
		result = await postJson("/api/license/activate", {
			license_key: key,
			machine_id: getMachineId(),
			machine_name: getMachineName(),
			app_version: app.getVersion()
		});
	} catch {
		return baseStatus({
			status: "unactivated",
			reason: "NETWORK",
			message: "Could not reach the licensing server. Check your internet connection and try again."
		});
	}
	if (!result.ok) return rejectionStatus(result.data, "Could not activate this license.");
	try {
		return await applyGrant(result.data);
	} catch (error) {
		return baseStatus({
			status: "unactivated",
			reason: "BAD_LEASE",
			message: error instanceof Error ? error.message : "Could not verify the license lease."
		});
	}
}
/**
* Revalidate against the server. Hard rejections (revoked, suspended, seat
* limit) lock the app immediately; network or server errors fall back to the
* signed offline lease.
*/
async function refreshLicense() {
	if (LICENSE_DEV_BYPASS) return evaluateLocalState();
	const { state, tampered } = await loadState();
	if (tampered) return baseStatus({
		status: "blocked",
		reason: "STORAGE_TAMPERED",
		message: "The local license store could not be verified. Connect to the internet and re-enter your license key to restore this PC.",
		canRetry: true
	});
	if (!state) return baseStatus();
	let result;
	try {
		result = await postJson("/api/license/validate", {
			license_key: state.key,
			machine_id: getMachineId(),
			machine_name: getMachineName(),
			app_version: app.getVersion()
		});
	} catch {
		return evaluateLocalState();
	}
	if (!result.ok) {
		const code = typeof result.data?.code === "string" ? result.data.code : void 0;
		if (isHardRejection(result.status, code)) {
			if (code === "LICENSE_REVOKED" || code === "ACCOUNT_SUSPENDED" || code === "ORDER_NOT_PAID" || code === "NOT_ACTIVATED") await markBlocked(code);
			return rejectionStatus(result.data, "The license is no longer valid.");
		}
		return evaluateLocalState();
	}
	try {
		return await applyGrant(result.data);
	} catch {
		return evaluateLocalState();
	}
}
async function getLicenseStatus() {
	return evaluateLocalState();
}
async function deactivateCurrentPc() {
	const { state, tampered } = await loadState();
	if (tampered) {
		await clearState();
		return baseStatus();
	}
	if (!state) return baseStatus();
	let result;
	try {
		result = await postJson("/api/license/deactivate", {
			license_key: state.key,
			machine_id: getMachineId()
		});
	} catch {
		return baseStatus({
			status: "active",
			reason: "NETWORK",
			message: "Could not reach the licensing server. Connect to the internet to release this seat.",
			licenseKeyMasked: maskLicenseKey(state.key),
			accountEmailMasked: state.accountEmailMasked,
			plan: state.plan,
			planName: state.planName,
			seats: state.seats,
			canRetry: true
		});
	}
	if (!result.ok && result.data?.code !== "NOT_ACTIVATED") return baseStatus({
		status: "active",
		reason: typeof result.data?.code === "string" ? result.data.code : "DEACTIVATE_FAILED",
		message: typeof result.data?.error === "string" && result.data.error || "Could not release this seat. Try again shortly.",
		licenseKeyMasked: maskLicenseKey(state.key),
		accountEmailMasked: state.accountEmailMasked,
		plan: state.plan,
		planName: state.planName,
		seats: state.seats,
		canRetry: true
	});
	await clearState();
	return baseStatus();
}
async function getLicenseMachineInfo() {
	return {
		machineId: getMachineId(),
		machineName: getMachineName(),
		apiBase: LICENSE_API_BASE,
		appVersion: app.getVersion()
	};
}
//#endregion
//#region dist-electron/main.js
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isDev = process.env.NODE_ENV === "development";
const hasSetupArg = process.argv.some((a) => a === "--setup" || a === "--first-install");
let isDocumentDirty = false;
let forceCloseApproved = false;
const initialStorage = resolveStorageRoot();
const authorizedRoots = /* @__PURE__ */ new Set([
	path.resolve(app.getPath("temp")),
	path.resolve(app.getPath("downloads")),
	path.resolve(app.getPath("documents")),
	path.resolve(app.getPath("desktop")),
	path.resolve(initialStorage.rootPath)
]);
const authorizePath = (p) => {
	const resolved = path.resolve(p);
	authorizedRoots.add(resolved);
	authorizedRoots.add(path.dirname(resolved));
};
const isPathAuthorized = (resolved) => {
	const norm = resolved.toLowerCase();
	for (const root of authorizedRoots) {
		const rootNorm = root.toLowerCase();
		if (norm === rootNorm || norm.startsWith(rootNorm + path.sep)) return true;
	}
	return false;
};
const pendingExternalOpens = [];
function enqueueOrDispatchOpen(item) {
	if (item.kind === "file") {
		if (!fs.existsSync(item.target)) return;
		authorizePath(item.target);
	}
	const win = BrowserWindow.getAllWindows()[0];
	if (win && !win.isDestroyed()) win.webContents.send("app:external-open", item);
	else pendingExternalOpens.push(item);
}
function scanArgvForExternalOpens(argv) {
	for (const arg of argv) {
		if (!arg || arg.startsWith("-")) continue;
		const lower = arg.toLowerCase();
		if (lower.startsWith("whizid://")) enqueueOrDispatchOpen({
			kind: "url",
			target: arg
		});
		else if (lower.endsWith(".wid") || lower.endsWith(".whizbatch") || lower.endsWith(".whizcal")) enqueueOrDispatchOpen({
			kind: "file",
			target: path.resolve(arg)
		});
	}
}
if (!(isDev ? true : app.requestSingleInstanceLock())) app.quit();
else if (!isDev) app.on("second-instance", (_event, commandLine) => {
	const win = BrowserWindow.getAllWindows()[0];
	if (win) {
		if (win.isMinimized()) win.restore();
		win.focus();
	}
	scanArgvForExternalOpens(commandLine);
});
scanArgvForExternalOpens(process.argv);
app.on("open-file", (event, filePath) => {
	event.preventDefault();
	enqueueOrDispatchOpen({
		kind: "file",
		target: path.resolve(filePath)
	});
});
app.on("open-url", (event, url) => {
	event.preventDefault();
	enqueueOrDispatchOpen({
		kind: "url",
		target: url
	});
});
app.setName("WhizPoint ID");
if (process.platform === "win32") app.setAppUserModelId("com.whizpoint.idmaker");
try {
	app.setAsDefaultProtocolClient("whizid");
} catch {}
app.commandLine.appendSwitch("enable-blink-features", "ShapeDetection");
function getAppIcon() {
	const possiblePaths = [
		path.join(__dirname, "../public/logo.png"),
		path.join(app.getAppPath(), "public/logo.png"),
		path.join(process.cwd(), "public/logo.png"),
		path.join(__dirname, "../public/favicon.ico"),
		path.join(app.getAppPath(), "public/favicon.ico"),
		path.join(process.cwd(), "public/favicon.ico")
	];
	for (const p of possiblePaths) if (fs.existsSync(p)) try {
		const img = nativeImage.createFromPath(p);
		if (!img.isEmpty()) return img;
	} catch (err) {
		console.warn("Failed to load icon from", p, err);
	}
}
let activeDirWatcher = null;
let watchDebounceTimer = null;
let lanShareServer = null;
function getLocalLanIp() {
	const ifaces = os.networkInterfaces();
	for (const entries of Object.values(ifaces)) {
		if (!entries) continue;
		for (const info of entries) if (info.family === "IPv4" && !info.internal && !info.address.startsWith("169.254.")) return info.address;
	}
	return "127.0.0.1";
}
function registerIpcHandlers() {
	ipcMain.on("window-minimize", (event) => {
		(BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0])?.minimize();
	});
	ipcMain.on("window-maximize", (event) => {
		const win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
		if (win) {
			if (win.isMaximized()) win.unmaximize();
			else win.maximize();
		}
	});
	ipcMain.on("window-close", (event) => {
		(BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0])?.close();
	});
	ipcMain.on("app:setDirty", (_event, dirty) => {
		isDocumentDirty = Boolean(dirty);
	});
	ipcMain.on("window-force-close", (event) => {
		const win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
		forceCloseApproved = true;
		isDocumentDirty = false;
		win?.close();
	});
	ipcMain.handle("dialog:openDirectory", async (event, options) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		const opts = {
			title: "Select Folder",
			properties: ["openDirectory"],
			...options
		};
		const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
		if (!res.canceled && res.filePaths) res.filePaths.forEach(authorizePath);
		return res;
	});
	ipcMain.handle("dialog:openFile", async (event, options) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		const opts = {
			title: "Open File",
			properties: ["openFile"],
			filters: [
				{
					name: "WhizPoint ID Files (*.wid, *.whizbatch)",
					extensions: ["wid", "whizbatch"]
				},
				{
					name: "Template Layout (*.wid)",
					extensions: ["wid"]
				},
				{
					name: "Batch Package (*.whizbatch)",
					extensions: ["whizbatch"]
				},
				{
					name: "All Files (*.*)",
					extensions: ["*"]
				}
			],
			...options
		};
		const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
		if (!res.canceled && res.filePaths) res.filePaths.forEach(authorizePath);
		return res;
	});
	ipcMain.handle("dialog:saveFile", async (event, options) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		const opts = {
			title: "Save Document",
			filters: [{
				name: "PDF Document (*.pdf)",
				extensions: ["pdf"]
			}],
			...options
		};
		const res = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts);
		if (!res.canceled && res.filePath) authorizePath(res.filePath);
		return res;
	});
	ipcMain.handle("shell:openPath", async (_event, filePath) => {
		if (typeof filePath !== "string" || !filePath.trim()) return "Invalid file path";
		const resolved = path.resolve(filePath);
		if (!isPathAuthorized(resolved)) return "Access denied: path not authorized";
		return shell.openPath(resolved);
	});
	ipcMain.handle("shell:showItemInFolder", async (_event, filePath) => {
		if (typeof filePath !== "string" || !filePath.trim()) return false;
		const resolved = path.resolve(filePath);
		if (fs.existsSync(resolved)) {
			shell.showItemInFolder(resolved);
			return true;
		}
		const dir = path.dirname(resolved);
		if (fs.existsSync(dir)) {
			await shell.openPath(dir);
			return true;
		}
		return false;
	});
	const assertValidPath = (p) => {
		if (typeof p !== "string" || !p.trim()) throw new Error("Invalid file system path");
		const resolved = path.resolve(p);
		if (!isPathAuthorized(resolved)) throw new Error("Access denied: path outside authorized directories");
		return resolved;
	};
	ipcMain.handle("fs:readFile", async (_event, filePath) => {
		const resolved = assertValidPath(filePath);
		return fs.promises.readFile(resolved, "utf-8");
	});
	ipcMain.handle("fs:readFileBase64", async (_event, filePath) => {
		const resolved = assertValidPath(filePath);
		return fs.promises.readFile(resolved, "base64");
	});
	ipcMain.handle("fs:writeFile", async (_event, filePath, data) => {
		const resolved = assertValidPath(filePath);
		return fs.promises.writeFile(resolved, data);
	});
	ipcMain.handle("fs:writeFileBase64", async (_event, filePath, base64Data) => {
		const resolved = assertValidPath(filePath);
		const buffer = Buffer.from(base64Data, "base64");
		return fs.promises.writeFile(resolved, buffer);
	});
	ipcMain.handle("fs:readDir", async (_event, dirPath) => {
		const resolved = assertValidPath(dirPath);
		if (!(await fs.promises.stat(resolved)).isDirectory()) throw new Error("Selected path is not a directory");
		return fs.promises.readdir(resolved);
	});
	ipcMain.handle("pdf:saveTemp", async (_event, filename, base64Data) => {
		const tempDir = app.getPath("temp");
		const safeFilename = filename.replace(/[^a-zA-Z0-9_.-]/g, "_");
		const filePath = path.join(tempDir, safeFilename);
		const buffer = Buffer.from(base64Data, "base64");
		await fs.promises.writeFile(filePath, buffer);
		return filePath;
	});
	ipcMain.handle("pdf:printDirect", async (_event, inputData, printOptions) => {
		let filePath = inputData;
		let createdTempFile = false;
		const isHtml = inputData.trimStart().startsWith("<") || inputData.endsWith(".html");
		if (isHtml) {
			if (!fs.existsSync(inputData)) {
				const tempDir = app.getPath("temp");
				filePath = path.join(tempDir, `WhizPoint_Print_${Date.now()}.html`);
				await fs.promises.writeFile(filePath, inputData, "utf-8");
				createdTempFile = true;
			}
		} else if (!fs.existsSync(inputData)) {
			const tempDir = app.getPath("temp");
			filePath = path.join(tempDir, `WhizPoint_Print_${Date.now()}.pdf`);
			const buffer = Buffer.from(inputData, "base64");
			await fs.promises.writeFile(filePath, buffer);
			createdTempFile = true;
		}
		const cleanupTempFile = () => {
			if (createdTempFile) fs.promises.unlink(filePath).catch(() => {});
		};
		const brandIcon = getAppIcon();
		const printWin = new BrowserWindow({
			show: false,
			width: 1200,
			height: 1600,
			title: "WhizPoint ID Production Print",
			icon: brandIcon,
			webPreferences: {
				nodeIntegration: false,
				plugins: true,
				backgroundThrottling: false
			}
		});
		const isSilent = printOptions?.silent ?? false;
		const deviceName = printOptions?.printerName || "";
		const copies = printOptions?.copies || 1;
		try {
			if (isHtml) {
				await printWin.loadFile(filePath);
				await printWin.webContents.executeJavaScript(`
            Promise.all([
              ...Array.from(document.querySelectorAll('img')).map(img =>
                img.complete
                  ? (img.decode ? img.decode().catch(() => {}) : Promise.resolve())
                  : new Promise(res => { img.onload = img.onerror = res; })
              ),
              ...Array.from(document.querySelectorAll('image')).map(svgImg =>
                new Promise(res => {
                  const src = svgImg.getAttribute('href') || svgImg.getAttribute('xlink:href');
                  if (!src) return res();
                  const testImg = new Image();
                  testImg.onload = testImg.onerror = res;
                  testImg.src = src;
                })
              ),
              new Promise(res => setTimeout(res, 250))
            ])
          `).catch(() => {});
			} else {
				const fileUrl = pathToFileURL(filePath).toString();
				await printWin.loadURL(fileUrl);
			}
			return await new Promise((resolve) => {
				printWin.webContents.print({
					silent: isSilent,
					printBackground: true,
					color: true,
					deviceName,
					copies,
					margins: { marginType: "none" }
				}, (success, failureReason) => {
					if (!printWin.isDestroyed()) printWin.close();
					cleanupTempFile();
					resolve({
						success,
						failureReason
					});
				});
			});
		} catch (err) {
			if (!printWin.isDestroyed()) printWin.close();
			cleanupTempFile();
			return {
				success: false,
				failureReason: String(err)
			};
		}
	});
	ipcMain.handle("printers:list", async (event) => {
		try {
			const win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow();
			if (win) return await win.webContents.getPrintersAsync();
			return [];
		} catch (e) {
			console.warn("Failed to get printers:", e);
			return [];
		}
	});
	ipcMain.handle("app:getPaths", async () => {
		return {
			temp: app.getPath("temp"),
			downloads: app.getPath("downloads"),
			documents: app.getPath("documents")
		};
	});
	ipcMain.handle("app:consumePendingOpens", async () => {
		return pendingExternalOpens.splice(0, pendingExternalOpens.length);
	});
	ipcMain.handle("fs:watchDir", async (event, dirPath) => {
		const resolved = assertValidPath(dirPath);
		if (activeDirWatcher) {
			activeDirWatcher.close();
			activeDirWatcher = null;
		}
		if (watchDebounceTimer) {
			clearTimeout(watchDebounceTimer);
			watchDebounceTimer = null;
		}
		const sender = event.sender;
		activeDirWatcher = fs.watch(resolved, { persistent: false }, (_evType, filename) => {
			if (filename && !/\.(jpe?g|png|webp|bmp)$/i.test(filename)) return;
			if (watchDebounceTimer) clearTimeout(watchDebounceTimer);
			watchDebounceTimer = setTimeout(() => {
				if (!sender.isDestroyed()) sender.send("fs:dir-changed", resolved);
			}, 450);
		});
		return true;
	});
	ipcMain.handle("fs:unwatchDir", async () => {
		if (activeDirWatcher) {
			activeDirWatcher.close();
			activeDirWatcher = null;
		}
		if (watchDebounceTimer) {
			clearTimeout(watchDebounceTimer);
			watchDebounceTimer = null;
		}
		return true;
	});
	ipcMain.handle("share:startLanShare", async (_event, payloadBase64, filename) => {
		if (lanShareServer) {
			try {
				lanShareServer.close();
			} catch {}
			lanShareServer = null;
		}
		const safeName = filename.replace(/[^a-zA-Z0-9_.-]/g, "_") || "batch.whizbatch";
		const payloadBuf = Buffer.from(payloadBase64, "base64");
		const token = crypto.randomBytes(6).toString("hex");
		return await new Promise((resolve, reject) => {
			const srv = http.createServer((req, res) => {
				const reqUrl = (req.url || "").split("?")[0];
				if (reqUrl === `/download/${token}`) {
					res.writeHead(200, {
						"Content-Type": "application/octet-stream",
						"Content-Length": payloadBuf.length,
						"Content-Disposition": `attachment; filename="${safeName}"`,
						"Access-Control-Allow-Origin": "*"
					});
					res.end(payloadBuf);
					return;
				}
				if (reqUrl === `/${token}` || reqUrl === "/") {
					const dl = `/download/${token}`;
					const escaped = safeName.replace(/</g, "&lt;").replace(/>/g, "&gt;");
					res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
					res.end(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WhizPoint ID Share</title><style>body{font-family:system-ui,sans-serif;background:#0f172a;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px}.box{background:#1e293b;border:1px solid #334155;border-radius:16px;padding:28px;max-width:420px;width:100%;text-align:center}a.btn{display:block;margin-top:16px;padding:12px 18px;border-radius:10px;background:#2563eb;color:#fff;text-decoration:none;font-weight:700;font-size:14px}a.alt{background:#059669}</style></head><body><div class="box"><h2>WhizPoint ID Package</h2><p>${escaped} (${(payloadBuf.length / 1024).toFixed(1)} KB)</p><a class="btn" href="${dl}">Download File</a><a class="btn alt" href="whizid://import?url=${encodeURIComponent(`http://${getLocalLanIp()}:${srv.address().port}${dl}`)}">Open in WhizPoint ID</a></div></body></html>`);
					return;
				}
				res.writeHead(404);
				res.end("Not found");
			});
			srv.on("error", (err) => reject(err));
			srv.listen(0, "0.0.0.0", () => {
				lanShareServer = srv;
				const addr = srv.address();
				const port = typeof addr === "object" && addr ? addr.port : 0;
				const ip = getLocalLanIp();
				const url = `http://${ip}:${port}/download/${token}`;
				const landingUrl = `http://${ip}:${port}/${token}`;
				resolve({
					url,
					deepLink: `whizid://import?url=${encodeURIComponent(url)}`,
					landingUrl,
					ip,
					port
				});
			});
		});
	});
	ipcMain.handle("share:stopLanShare", async () => {
		if (lanShareServer) {
			try {
				lanShareServer.close();
			} catch {}
			lanShareServer = null;
		}
		return true;
	});
	ipcMain.handle("share:fetchRemotePackage", async (_event, targetUrl) => {
		if (typeof targetUrl !== "string" || !/^https?:\/\//i.test(targetUrl)) throw new Error("Only HTTP/HTTPS share links are supported");
		const resp = await fetch(targetUrl);
		if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
		const arr = new Uint8Array(await resp.arrayBuffer());
		const disp = resp.headers.get("content-disposition") || "";
		const filename = /filename="?([^";]+)"?/i.exec(disp)?.[1] || targetUrl.split("/").pop()?.split("?")[0] || "shared.whizbatch";
		return {
			base64: Buffer.from(arr).toString("base64"),
			filename
		};
	});
	const RESERVED_STORES = /* @__PURE__ */ new Set(["license"]);
	const assertStoreAllowed = (storeName) => {
		if (RESERVED_STORES.has(String(storeName || "").trim().toLowerCase())) throw new Error("This store is managed by the license service.");
	};
	ipcMain.handle("storage:readJson", async (_event, storeName) => {
		assertStoreAllowed(storeName);
		return readStoreJson(storeName);
	});
	ipcMain.handle("storage:writeJson", async (_event, storeName, value) => {
		assertStoreAllowed(storeName);
		await writeStoreJson(storeName, value);
		return true;
	});
	ipcMain.handle("storage:removeJson", async (_event, storeName) => {
		assertStoreAllowed(storeName);
		await removeStoreJson(storeName);
		return true;
	});
	ipcMain.handle("storage:savePhoto", async (_event, key, dataUrl) => {
		await savePhotoFile(key, dataUrl);
		return true;
	});
	ipcMain.handle("storage:loadPhotos", async (_event, keys) => {
		return loadPhotoFiles(keys);
	});
	ipcMain.handle("storage:deletePhoto", async (_event, key) => {
		await deletePhotoFile(key);
		return true;
	});
	ipcMain.handle("storage:getInfo", async () => {
		return getPersistentStorageInfo();
	});
	ipcMain.handle("storage:openFolder", async () => {
		const { rootPath } = resolveStorageRoot();
		authorizePath(rootPath);
		return shell.openPath(rootPath);
	});
	ipcMain.handle("storage:setCustomRoot", async (_event, newPath) => {
		const res = setCustomStorageRoot(newPath);
		authorizePath(res.rootPath);
		return res;
	});
	ipcMain.handle("storage:clearAll", async () => {
		await clearPersistentStorage();
		return true;
	});
	ipcMain.handle("branding:get", async () => {
		return readBrandingConfig();
	});
	ipcMain.handle("license:getStatus", async () => {
		return getLicenseStatus();
	});
	ipcMain.handle("license:refresh", async () => {
		return refreshLicense();
	});
	ipcMain.handle("license:activate", async (_event, key) => {
		return activateWithKey(String(key || ""));
	});
	ipcMain.handle("license:deactivate", async () => {
		return deactivateCurrentPc();
	});
	ipcMain.handle("license:getInfo", async () => {
		return getLicenseMachineInfo();
	});
	ipcMain.handle("branding:save", async (_event, updates) => {
		return saveBrandingConfig(updates);
	});
	ipcMain.handle("setup:getState", async () => {
		return {
			...await readSetupState(),
			forceSetup: hasSetupArg
		};
	});
	ipcMain.handle("setup:complete", async (_event, brandingUpdates) => {
		if (brandingUpdates) await saveBrandingConfig({
			...brandingUpdates,
			setupCompleted: true,
			installedAt: brandingUpdates.installedAt || (/* @__PURE__ */ new Date()).toISOString()
		});
		return writeSetupState(true);
	});
	ipcMain.handle("setup:probeEnvironment", async () => {
		const info = await getPersistentStorageInfo();
		return {
			rootPath: info.rootPath,
			writable: info.writable,
			isFallback: info.isFallback,
			fallbackReason: info.fallbackReason,
			osPlatform: os.platform(),
			osRelease: os.release(),
			totalMemoryMb: Math.round(os.totalmem() / 1048576),
			cpuCores: os.cpus().length
		};
	});
	ipcMain.handle("recentFiles:get", async () => {
		const items = await readRecentFiles();
		items.forEach((item) => {
			if (item.filePath) authorizePath(item.filePath);
		});
		return items;
	});
	ipcMain.handle("recentFiles:add", async (_event, entry) => {
		if (entry.filePath) authorizePath(entry.filePath);
		return addRecentFile(entry);
	});
	ipcMain.handle("recentFiles:remove", async (_event, filePath) => {
		return removeRecentFile(filePath);
	});
	ipcMain.handle("recentFiles:clear", async () => {
		return clearRecentFiles();
	});
	ipcMain.handle("recovery:save", async (_event, widJson) => {
		await saveRecoverySnapshot(widJson);
		return true;
	});
	ipcMain.handle("recovery:load", async () => {
		return loadRecoverySnapshot();
	});
	ipcMain.handle("recovery:clear", async () => {
		await clearRecoverySnapshot();
		return true;
	});
	ipcMain.handle("audit:append", async (_event, entry) => {
		await appendPrintAuditLog(entry);
		return true;
	});
	ipcMain.handle("audit:read", async (_event, limit) => {
		return readPrintAuditLogs(limit);
	});
	ipcMain.handle("backup:export", async (event) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		const opts = {
			title: "Export Full WhizPoint ID Backup (.whizbackup)",
			defaultPath: `WhizPointID_Backup_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.whizbackup`,
			filters: [{
				name: "WhizPoint ID Backup (*.whizbackup)",
				extensions: ["whizbackup"]
			}]
		};
		const res = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts);
		if (res.canceled || !res.filePath) return { canceled: true };
		authorizePath(res.filePath);
		const out = await exportFullBackupZip(res.filePath);
		return {
			canceled: false,
			filePath: res.filePath,
			...out
		};
	});
	ipcMain.handle("backup:import", async (event) => {
		const win = BrowserWindow.fromWebContents(event.sender);
		const opts = {
			title: "Restore WhizPoint ID Backup (.whizbackup)",
			properties: ["openFile"],
			filters: [{
				name: "WhizPoint ID Backup (*.whizbackup)",
				extensions: ["whizbackup"]
			}]
		};
		const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
		if (res.canceled || !res.filePaths?.[0]) return { canceled: true };
		authorizePath(res.filePaths[0]);
		const out = await importFullBackupZip(res.filePaths[0]);
		return {
			canceled: false,
			filePath: res.filePaths[0],
			...out
		};
	});
}
registerIpcHandlers();
function createWindow() {
	const brandIcon = getAppIcon();
	const win = new BrowserWindow({
		width: 1200,
		height: 800,
		frame: false,
		title: "WhizPoint ID",
		icon: brandIcon,
		webPreferences: {
			nodeIntegration: false,
			contextIsolation: true,
			sandbox: true,
			plugins: true,
			preload: fs.existsSync(path.join(__dirname, "preload.cjs")) ? path.join(__dirname, "preload.cjs") : path.join(__dirname, "preload.js")
		}
	});
	if (brandIcon && !brandIcon.isEmpty()) win.setIcon(brandIcon);
	win.setTitle("WhizPoint ID");
	win.on("page-title-updated", (event) => {
		event.preventDefault();
		win.setTitle("WhizPoint ID");
	});
	win.on("close", (event) => {
		if (isDocumentDirty && !forceCloseApproved && !win.isDestroyed()) {
			event.preventDefault();
			win.webContents.send("app:confirm-close");
		}
	});
	win.webContents.setWindowOpenHandler(({ url }) => {
		shell.openExternal(url);
		return { action: "deny" };
	});
	if (isDev) win.loadURL("http://localhost:5173");
	else win.loadFile(path.join(__dirname, "../dist/index.html"));
}
app.whenReady().then(() => {
	createWindow();
	app.on("activate", () => {
		if (BrowserWindow.getAllWindows().length === 0) createWindow();
	});
});
app.on("will-quit", () => {
	if (activeDirWatcher) {
		activeDirWatcher.close();
		activeDirWatcher = null;
	}
	if (lanShareServer) {
		try {
			lanShareServer.close();
		} catch {}
		lanShareServer = null;
	}
});
app.on("window-all-closed", () => {
	if (process.platform !== "darwin") app.quit();
});
//#endregion
export {};
