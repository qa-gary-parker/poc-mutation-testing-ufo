import { describe, expect, it } from "vitest";
import {
  cleanDoubleSlashes,
  createURL,
  decode,
  decodePath,
  decodeQueryKey,
  decodeQueryValue,
  encode,
  encodeHash,
  encodeHost,
  encodeParam,
  encodePath,
  encodeQueryItem,
  encodeQueryKey,
  encodeQueryValue,
  filterQuery,
  getQuery,
  hasLeadingSlash,
  hasProtocol,
  hasTrailingSlash,
  isEmptyURL,
  isEqual,
  isNonEmptyURL,
  isRelative,
  isSamePath,
  isScriptProtocol,
  joinRelativeURL,
  joinURL,
  normalizeURL,
  parseAuth,
  parseFilename,
  parseHost,
  parsePath,
  parseQuery,
  parseURL,
  resolveURL,
  stringifyParsedURL,
  stringifyQuery,
  withBase,
  withFragment,
  withHttp,
  withHttps,
  withLeadingSlash,
  withProtocol,
  withQuery,
  withTrailingSlash,
  withoutBase,
  withoutFragment,
  withoutHost,
  withoutLeadingSlash,
  withoutProtocol,
  withoutTrailingSlash,
} from "../src";

describe("predicates", () => {
  it("isRelative", () => {
    expect(isRelative("./a")).toBe(true);
    expect(isRelative("../a")).toBe(true);
    expect(isRelative("/a")).toBe(false);
    expect(isRelative(".a")).toBe(false);
    expect(isRelative("")).toBe(false);
  });

  it("hasProtocol modes", () => {
    expect(hasProtocol("https://a.com")).toBe(true);
    expect(hasProtocol("//a.com")).toBe(false);
    expect(hasProtocol("//a.com", true)).toBe(true);
    expect(hasProtocol("//a.com", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("\\\\a.com", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("/ /a.com", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("///", { acceptRelative: true })).toBe(false);
    expect(hasProtocol("data:text/plain")).toBe(true);
    expect(hasProtocol("data:text/plain", { strict: true })).toBe(false);
    expect(hasProtocol("http:/a", { strict: true })).toBe(true);
    expect(hasProtocol("http:\\a", { strict: true })).toBe(true);
    expect(hasProtocol("a://b")).toBe(false);
    expect(hasProtocol("ab://b")).toBe(true);
    expect(hasProtocol("/foo")).toBe(false);
    expect(hasProtocol("")).toBe(false);
    expect(hasProtocol("c:/x")).toBe(false);
  });

  it("isScriptProtocol", () => {
    for (const p of ["javascript:", "JavaScript:", "data:", "blob:", "vbscript:", " \0javascript:"]) {
      expect(isScriptProtocol(p)).toBe(true);
    }
    for (const p of ["http:", "javascript", "javascript:x", "", undefined]) {
      expect(isScriptProtocol(p)).toBe(false);
    }
  });

  it("isEmptyURL / isNonEmptyURL", () => {
    expect(isEmptyURL("")).toBe(true);
    expect(isEmptyURL("/")).toBe(true);
    expect(isEmptyURL("/a")).toBe(false);
    expect(isNonEmptyURL("")).toBeFalsy();
    expect(isNonEmptyURL("/")).toBeFalsy();
    expect(isNonEmptyURL("a")).toBeTruthy();
  });

  it("slash predicates", () => {
    expect(hasLeadingSlash("/a")).toBe(true);
    expect(hasLeadingSlash("a/")).toBe(false);
    expect(hasLeadingSlash()).toBe(false);
    expect(hasTrailingSlash("a/")).toBe(true);
    expect(hasTrailingSlash()).toBe(false);
    expect(hasTrailingSlash("/a/?q", false)).toBe(false);
    expect(hasTrailingSlash("/a/?q", true)).toBe(true);
    expect(hasTrailingSlash("/a/#h", true)).toBe(true);
    expect(hasTrailingSlash("/a?q=/x", true)).toBe(false);
    expect(hasTrailingSlash("/a?q=/", true)).toBe(true);
    expect(hasTrailingSlash("/a/", true)).toBe(true);
  });
});

describe("slash manipulation", () => {
  it("withoutTrailingSlash", () => {
    expect(withoutTrailingSlash()).toBe("/");
    expect(withoutTrailingSlash("/")).toBe("/");
    expect(withoutTrailingSlash("/a/")).toBe("/a");
    expect(withoutTrailingSlash("/a//")).toBe("/a/");
    expect(withoutTrailingSlash("/a/?x=1", true)).toBe("/a?x=1");
    expect(withoutTrailingSlash("/a/#h", true)).toBe("/a#h");
    expect(withoutTrailingSlash("/a/?x=1#h", true)).toBe("/a?x=1#h");
    expect(withoutTrailingSlash("/?x=1", true)).toBe("/?x=1");
    expect(withoutTrailingSlash("", true)).toBe("/");
    expect(withoutTrailingSlash("/a?x=/", true)).toBe("/a?x=/");
    expect(withoutTrailingSlash("/a/?x=/y?z", true)).toBe("/a?x=/y?z");
  });

  it("withTrailingSlash", () => {
    expect(withTrailingSlash()).toBe("/");
    expect(withTrailingSlash("a")).toBe("a/");
    expect(withTrailingSlash("a/")).toBe("a/");
    expect(withTrailingSlash("a?x=1", true)).toBe("a/?x=1");
    expect(withTrailingSlash("a#h", true)).toBe("a/#h");
    expect(withTrailingSlash("a?x=1#h", true)).toBe("a/?x=1#h");
    expect(withTrailingSlash("#h", true)).toBe("#h");
    expect(withTrailingSlash("a/?x", true)).toBe("a/?x");
    expect(withTrailingSlash("", true)).toBe("/");
    expect(withTrailingSlash("a?x=1?y=2", true)).toBe("a/?x=1?y=2");
  });

  it("leading slash", () => {
    expect(withLeadingSlash()).toBe("/");
    expect(withLeadingSlash("a")).toBe("/a");
    expect(withLeadingSlash("/a")).toBe("/a");
    expect(withoutLeadingSlash("/a")).toBe("a");
    expect(withoutLeadingSlash("/")).toBe("/");
    expect(withoutLeadingSlash("")).toBe("/");
    expect(withoutLeadingSlash("a")).toBe("a");
    expect(withoutLeadingSlash("//a")).toBe("/a");
  });

  it("cleanDoubleSlashes", () => {
    expect(cleanDoubleSlashes()).toBe("");
    expect(cleanDoubleSlashes("//foo//bar//")).toBe("/foo/bar/");
    expect(cleanDoubleSlashes("http://a.com//b///c")).toBe("http://a.com/b/c");
    expect(cleanDoubleSlashes("http://a.com/x//http://b//")).toBe("http://a.com/x/http://b/");
    expect(cleanDoubleSlashes("a/b")).toBe("a/b");
  });
});

describe("base", () => {
  it("withBase", () => {
    expect(withBase("/a", "")).toBe("/a");
    expect(withBase("/a", "/")).toBe("/a");
    expect(withBase("/foo/bar", "/foo")).toBe("/foo/bar");
    expect(withBase("/foo", "/foo")).toBe("/foo");
    expect(withBase("/foo/bar", "/baz")).toBe("/baz/foo/bar");
    expect(withBase("/foo?x=1", "/foo")).toBe("/foo?x=1");
    expect(withBase("/foobar", "/foo")).toBe("/foo/foobar");
    expect(withBase("/admin-dashboard", "/admin/")).toBe("/admin/admin-dashboard");
    expect(withBase("http://x.com/a", "/base")).toBe("http://x.com/a");
    expect(withBase("a", "/base/")).toBe("/base/a");
    expect(withBase("", "/base")).toBe("/base");
  });

  it("withoutBase", () => {
    expect(withoutBase("/a", "")).toBe("/a");
    expect(withoutBase("/a", "/")).toBe("/a");
    expect(withoutBase("/foo/bar", "/foo")).toBe("/bar");
    expect(withoutBase("/foo/bar", "/foo/")).toBe("/bar");
    expect(withoutBase("/foo", "/foo")).toBe("/");
    expect(withoutBase("/foo?x=1", "/foo")).toBe("/?x=1");
    expect(withoutBase("/foobar", "/foo")).toBe("/foobar");
    expect(withoutBase("/baz/a", "/foo")).toBe("/baz/a");
    expect(withoutBase("/legacy//evil.com", "/legacy")).toBe("/evil.com");
    expect(withoutBase("/legacy///evil.com", "/legacy")).toBe("/evil.com");
  });
});

describe("query helpers", () => {
  it("parseQuery", () => {
    expect(parseQuery()).toEqual({});
    expect(parseQuery("")).toEqual({});
    expect(parseQuery("?")).toEqual({});
    expect(parseQuery("?a=1&b=2")).toEqual({ a: "1", b: "2" });
    expect(parseQuery("a")).toEqual({ a: "" });
    expect(parseQuery("a=")).toEqual({ a: "" });
    expect(parseQuery("a=1=2")).toEqual({ a: "1=2" });
    expect(parseQuery("a=1&a=2&a=3")).toEqual({ a: ["1", "2", "3"] });
    expect(parseQuery("a=x+y")).toEqual({ a: "x y" });
    expect(parseQuery("a+b=1")).toEqual({ "a b": "1" });
    expect(parseQuery("a=%E5%A5%BD")).toEqual({ a: "好" });
    expect(parseQuery("a=%zz")).toEqual({ a: "%zz" });
    expect(parseQuery("&&a=1&&")).toEqual({ a: "1" });
  });

  it("parseQuery ignores prototype-polluting keys", () => {
    const q = parseQuery("__proto__=1&constructor=2&ok=3");
    expect(Object.keys(q)).toEqual(["ok"]);
    expect(Object.getPrototypeOf(q)).toBe(null);
    expect(({} as any).polluted).toBeUndefined();
    expect(Object.keys(parseQuery("%5F%5Fproto%5F%5F=1"))).toEqual([]);
  });

  it("stringifyQuery / encodeQueryItem", () => {
    expect(stringifyQuery({})).toBe("");
    expect(stringifyQuery({ a: 1, b: true, c: false, d: 0 })).toBe("a=1&b=true&c=false&d=0");
    expect(stringifyQuery({ a: undefined, b: "x" })).toBe("b=x");
    expect(stringifyQuery({ a: null, b: "x" })).toBe("a&b=x");
    expect(stringifyQuery({ a: "" })).toBe("a");
    expect(stringifyQuery({ a: ["1", "2"] })).toBe("a=1&a=2");
    expect(stringifyQuery({ a: [] })).toBe("");
    expect(stringifyQuery({ a: { b: 1 } })).toBe("a=" + encodeURI('{"b":1}'));
    expect(stringifyQuery({ a: [1, true, null] })).toBe("a=1&a=true&a=null");
    expect(stringifyQuery({ "a b": "c d" })).toBe("a+b=c+d");
    expect(stringifyQuery({ "a=b": "c=d" })).toBe("a%3Db=c=d");
    expect(stringifyQuery({ a: "x&y#z/w+v" })).toBe("a=x%26y%23z%2Fw%2Bv");
    expect(encodeQueryItem("k", "v")).toBe("k=v");
    expect(encodeQueryItem("k", 0)).toBe("k=0");
    expect(encodeQueryItem("k", "")).toBe("k");
  });

  it("query roundtrip", () => {
    const q = { a: "x y", b: ["1", "2"], c: "a&b=c+d#e/f", d: "好" };
    expect(parseQuery(stringifyQuery(q))).toEqual(q);
  });

  it("withQuery", () => {
    expect(withQuery("/a", { x: 1 })).toBe("/a?x=1");
    expect(withQuery("/a?x=1", { y: 2 })).toBe("/a?x=1&y=2");
    expect(withQuery("/a?x=1", { x: 2 })).toBe("/a?x=2");
    expect(withQuery("/a?x=1", { x: undefined })).toBe("/a");
    expect(withQuery("/a?x=1", { x: null })).toBe("/a?x");
    expect(withQuery("/a?x=1#h", { y: 2 })).toBe("/a?x=1&y=2#h");
    expect(withQuery("http://h.com/a", { y: [1, 2] })).toBe("http://h.com/a?y=1&y=2");
    expect(withQuery("/a?x=1", {})).toBe("/a?x=1");
    expect(withQuery("/a?x=1&x=2", { y: 3 })).toBe("/a?x=1&x=2&y=3");
  });

  it("filterQuery", () => {
    expect(filterQuery("/a", () => false)).toBe("/a");
    expect(filterQuery("/a?x=1&y=2", (k) => k !== "x")).toBe("/a?y=2");
    expect(filterQuery("/a?x=1&y=2", () => false)).toBe("/a");
    expect(filterQuery("/a?x=1&y=2#h", () => true)).toBe("/a?x=1&y=2#h");
    expect(filterQuery("/a?x=1&x=2&y=3", (_k, v) => Array.isArray(v))).toBe("/a?x=1&x=2");
    expect(filterQuery("/a?x=1&y=2", (_k, v) => v === "2")).toBe("/a?y=2");
  });

  it("getQuery", () => {
    expect(getQuery("http://foo.com/foo?test=123&unicode=%E5%A5%BD")).toEqual({ test: "123", unicode: "好" });
    expect(getQuery("/foo")).toEqual({});
    expect(getQuery("/foo?a=1&a=2#h?b=2")).toEqual({ a: ["1", "2"] });
  });
});

describe("join / resolve", () => {
  it("joinURL", () => {
    expect(joinURL("")).toBe("");
    expect(joinURL("a", "/b", "/c")).toBe("a/b/c");
    expect(joinURL("a/", "b/")).toBe("a/b/");
    expect(joinURL("/", "a")).toBe("/a");
    expect(joinURL("", "a", "b")).toBe("a/b");
    expect(joinURL("a", "", "/", "b")).toBe("a/b");
    expect(joinURL("a", "./b")).toBe("a/b");
    expect(joinURL("a", "../b")).toBe("a/../b");
    expect(joinURL("http://x.com", "/a", "b")).toBe("http://x.com/a/b");
    expect(joinURL("a", "//b")).toBe("a//b");
  });

  it("joinRelativeURL", () => {
    expect(joinRelativeURL()).toBe("");
    expect(joinRelativeURL("/a", "../b", "./c")).toBe("/b/c");
    expect(joinRelativeURL("/a/b", "../../c")).toBe("/c");
    expect(joinRelativeURL("./a", "b")).toBe("./a/b");
    expect(joinRelativeURL("a/", "b/")).toBe("a/b/");
    expect(joinRelativeURL("/a", "", "/", "b")).toBe("/a/b");
    expect(joinRelativeURL("http://x.com", "a")).toBe("http://x.com/a");
    expect(joinRelativeURL("http://x.com/a", "../../b")).toBe("http://x.com/b");
    expect(joinRelativeURL("/a/b/", "../")).toBe("/a/");
  });

  it("resolveURL", () => {
    expect(resolveURL()).toBe("");
    expect(resolveURL("http://a.com/x")).toBe("http://a.com/x");
    expect(resolveURL("http://a.com/x", "", "/")).toBe("http://a.com/x");
    expect(resolveURL("http://foo.com/foo?test=123#token", "bar", "baz")).toBe(
      "http://foo.com/foo/bar/baz?test=123#token",
    );
    expect(resolveURL("/a", "b?x=1")).toBe("/a/b?x=1");
    expect(resolveURL("/a?x=1", "b?y=2")).toBe("/a/b?x=1&y=2");
    expect(resolveURL("/a?x=1", "b?x=2")).toBe("/a/b?x=2");
    expect(resolveURL("/a#one", "b#two")).toBe("/a/b#two");
    expect(resolveURL("/a#one", "b")).toBe("/a/b#one");
    expect(resolveURL("/a", "b#")).toBe("/a/b");
    expect(resolveURL("/a", "?x=1")).toBe("/a?x=1");
    expect(() => resolveURL(123 as any)).toThrow(TypeError);
    expect(() => resolveURL(null as any)).toThrow(/URL input should be string/);
  });
});

describe("protocol", () => {
  it("withProtocol & friends", () => {
    expect(withHttp("https://a.com")).toBe("http://a.com");
    expect(withHttp("a.com")).toBe("http://a.com");
    expect(withHttps("http://a.com/x")).toBe("https://a.com/x");
    expect(withHttps("//a.com")).toBe("https://a.com");
    expect(withHttps("///a.com")).toBe("https://a.com");
    expect(withoutProtocol("http://a.com")).toBe("a.com");
    expect(withoutProtocol("a.com")).toBe("a.com");
    expect(withoutProtocol("//a.com")).toBe("a.com");
    expect(withProtocol("http://a.com", "ftp://")).toBe("ftp://a.com");
    expect(withProtocol("mailto:a@b.c", "x:")).toBe("x:a@b.c");
    expect(withProtocol("", "http://")).toBe("http://");
  });
});

describe("fragment / host", () => {
  it("withFragment", () => {
    expect(withFragment("/a", "b")).toBe("/a#b");
    expect(withFragment("/a#b", "c")).toBe("/a#c");
    expect(withFragment("/a#b", "")).toBe("/a#b");
    expect(withFragment("/a#b", "#")).toBe("/a#b");
    expect(withFragment("/a?x=1", "b c")).toBe("/a?x=1#b%20c");
    expect(withFragment("http://h.com/a", "z")).toBe("http://h.com/a#z");
  });

  it("withoutFragment", () => {
    expect(withoutFragment("/a#b")).toBe("/a");
    expect(withoutFragment("/a?x=1#b")).toBe("/a?x=1");
    expect(withoutFragment("http://h.com/a#b")).toBe("http://h.com/a");
    expect(withoutFragment("/a")).toBe("/a");
  });

  it("withoutHost", () => {
    expect(withoutHost("http://example.com/foo?q=123#bar")).toBe("/foo?q=123#bar");
    expect(withoutHost("http://example.com")).toBe("/");
    expect(withoutHost("/foo")).toBe("/foo");
    expect(withoutHost("//h.com/x")).toBe("/x");
    expect(withoutHost("http://u:p@h.com:80/x")).toBe("/x");
  });
});

describe("normalizeURL / comparison", () => {
  it("normalizeURL", () => {
    expect(normalizeURL("test?query=123 123#hash, test")).toBe("test?query=123+123#hash,%20test");
    expect(normalizeURL("http://localhost:3000")).toBe("http://localhost:3000");
    expect(normalizeURL("http://exämple.com/")).toBe("http://xn--exmple-cua.com/");
    expect(normalizeURL("/a%2Fb")).toBe("/a%2Fb");
    expect(normalizeURL("/a?x=1&x=2")).toBe("/a?x=1&x=2");
    expect(normalizeURL("/a?b#c")).toBe("/a?b#c");
    expect(normalizeURL("/ü")).toBe("/%C3%BC");
  });

  it("isSamePath", () => {
    expect(isSamePath("/foo", "/foo/")).toBe(true);
    expect(isSamePath("/foo bar", "/foo%20bar")).toBe(true);
    expect(isSamePath("/foo", "/bar")).toBe(false);
    expect(isSamePath("", "/")).toBe(true);
    expect(isSamePath("/a", "a")).toBe(false);
  });

  it("isEqual", () => {
    expect(isEqual("/foo", "foo")).toBe(true);
    expect(isEqual("foo/", "foo")).toBe(true);
    expect(isEqual("/foo bar", "/foo%20bar")).toBe(true);
    expect(isEqual("/foo", "foo", { leadingSlash: true })).toBe(false);
    expect(isEqual("foo/", "foo", { trailingSlash: true })).toBe(false);
    expect(isEqual("/foo bar", "/foo%20bar", { encoding: true })).toBe(false);
    expect(isEqual("/foo", "/foo", { leadingSlash: true, trailingSlash: true, encoding: true })).toBe(true);
    expect(isEqual("/a", "/b")).toBe(false);
  });
});

describe("parsing", () => {
  it("parseURL full", () => {
    expect(parseURL("http://foo.com/foo?test=123#token")).toMatchObject({
      protocol: "http:",
      auth: "",
      host: "foo.com",
      pathname: "/foo",
      search: "?test=123",
      hash: "#token",
    });
    expect(parseURL("HTTP://User:Pw@Foo.com:8080/p")).toMatchObject({
      protocol: "http:",
      auth: "User:Pw",
      host: "Foo.com:8080",
      pathname: "/p",
    });
    expect(parseURL("http://h.com?x=1")).toMatchObject({ host: "h.com", pathname: "", search: "?x=1" });
    expect(parseURL("http://h.com#x")).toMatchObject({ host: "h.com", pathname: "", hash: "#x" });
    expect(parseURL("http:\\\\h.com\\a\\b")).toMatchObject({ host: "h.com", pathname: "/a/b" });
  });

  it("parseURL relative / defaults", () => {
    expect(parseURL("foo.com/foo?a#b")).toEqual({ pathname: "foo.com/foo", search: "?a", hash: "#b" });
    expect(parseURL("foo.com/foo", "https://")).toMatchObject({ protocol: "https:", host: "foo.com", pathname: "/foo" });
    expect(parseURL()).toEqual({ pathname: "", search: "", hash: "" });
    expect(parseURL("//h.com/a")).toMatchObject({ protocol: "", host: "h.com", pathname: "/a" });
    expect(parseURL("/a?b#c?d")).toEqual({ pathname: "/a", search: "?b", hash: "#c?d" });
  });

  it("parseURL special protocols", () => {
    expect(parseURL("javascript:alert(1)")).toEqual({
      protocol: "javascript:",
      pathname: "alert(1)",
      href: "javascript:alert(1)",
      auth: "",
      host: "",
      search: "",
      hash: "",
    });
    expect(parseURL("  JAVASCRIPT:x").protocol).toBe("javascript:");
    expect(parseURL("data:text/html,<a>#x")).toMatchObject({ protocol: "data:", pathname: "text/html,<a>#x", hash: "" });
    expect(parseURL("\0vbscript:x").protocol).toBe("vbscript:");
    expect(parseURL("blob:abc").protocol).toBe("blob:");
  });

  it("parseURL file protocol", () => {
    expect(parseURL("file:///C:/a/b")).toMatchObject({ protocol: "file:", host: "", pathname: "C:/a/b" });
    expect(parseURL("file:///a/b")).toMatchObject({ pathname: "/a/b" });
  });

  it("parsePath", () => {
    expect(parsePath()).toEqual({ pathname: "", search: "", hash: "" });
    expect(parsePath("/a?b=1#c")).toEqual({ pathname: "/a", search: "?b=1", hash: "#c" });
    expect(parsePath("/a#c?b=1")).toEqual({ pathname: "/a", search: "", hash: "#c?b=1" });
    expect(parsePath("?b")).toEqual({ pathname: "", search: "?b", hash: "" });
    expect(parsePath("#c")).toEqual({ pathname: "", search: "", hash: "#c" });
    expect(parsePath("http://foo.com/foo?t=1#x")).toEqual({
      pathname: "http://foo.com/foo",
      search: "?t=1",
      hash: "#x",
    });
  });

  it("parseAuth", () => {
    expect(parseAuth("u:p")).toEqual({ username: "u", password: "p" });
    expect(parseAuth("u%40x:p%3Aq")).toEqual({ username: "u@x", password: "p:q" });
    expect(parseAuth("u")).toEqual({ username: "u", password: "" });
    expect(parseAuth()).toEqual({ username: "", password: "" });
  });

  it("parseHost", () => {
    expect(parseHost("foo.com:8080")).toEqual({ hostname: "foo.com", port: "8080" });
    expect(parseHost("foo.com")).toEqual({ hostname: "foo.com", port: undefined });
    expect(parseHost("foo.com:")).toEqual({ hostname: "foo.com", port: undefined });
    expect(parseHost("fo%6F.com")).toEqual({ hostname: "foo.com", port: undefined });
    expect(parseHost()).toEqual({ hostname: "", port: undefined });
  });

  it("stringifyParsedURL", () => {
    expect(stringifyParsedURL({})).toBe("");
    expect(stringifyParsedURL({ pathname: "/a", search: "x=1", hash: "#h" })).toBe("/a?x=1#h");
    expect(stringifyParsedURL({ pathname: "/a", search: "?x=1" })).toBe("/a?x=1");
    expect(stringifyParsedURL({ protocol: "http:", host: "h.com", pathname: "/a" })).toBe("http://h.com/a");
    expect(stringifyParsedURL({ protocol: "http:", auth: "u:p", host: "h.com" })).toBe("http://u:p@h.com");
    expect(stringifyParsedURL({ host: "h.com", pathname: "/a" })).toBe("h.com/a");
    expect(stringifyParsedURL(parseURL("//h.com/a"))).toBe("//h.com/a");
  });

  it("parse/stringify roundtrip", () => {
    for (const u of [
      "http://u:p@h.com:81/a/b?x=1&y=2#frag",
      "//h.com/a",
      "/a/b?c",
      "a/b#c",
      "https://h.com",
      "ftp://h.com?q",
    ]) {
      expect(stringifyParsedURL(parseURL(u))).toBe(u);
    }
  });

  it("parseFilename", () => {
    expect(parseFilename("http://example.com/path/to/filename.ext")).toBe("filename.ext");
    expect(parseFilename("/path/to/.hidden-file", { strict: true })).toBeUndefined();
    expect(parseFilename("/path/to/.hidden-file")).toBe(".hidden-file");
    expect(parseFilename("/path/to/noext", { strict: true })).toBeUndefined();
    expect(parseFilename("/path/to/noext")).toBe("noext");
    expect(parseFilename("/path/to/")).toBeUndefined();
    expect(parseFilename("/a.b/c?x=y.z")).toBe("c");
    expect(parseFilename("")).toBeUndefined();
    expect(parseFilename("file.txt")).toBeUndefined();
    expect(parseFilename("/file.txt#h")).toBe("file.txt");
  });
});

describe("encoding", () => {
  it("encode", () => {
    expect(encode("a b")).toBe("a%20b");
    expect(encode(12)).toBe("12");
    expect(encode("a|b")).toBe("a|b");
    expect(encode("/a?b=c&d#e")).toBe("/a?b=c&d#e");
  });

  it("encodeHash", () => {
    expect(encodeHash("a{b}^c d")).toBe("a{b}^c%20d");
  });

  it("encodePath", () => {
    expect(encodePath("/a b")).toBe("/a%20b");
    expect(encodePath("/a#b?c&d+e")).toBe("/a%23b%3Fc%26d%2Be");
    expect(encodePath("/a%2Fb")).toBe("/a%2Fb");
    expect(encodePath(5)).toBe("5");
  });

  it("encodeParam", () => {
    expect(encodeParam("a/b")).toBe("a%2Fb");
    expect(encodeParam("a b")).toBe("a%20b");
    expect(encodeParam(1)).toBe("1");
  });

  it("encodeQueryValue / Key", () => {
    expect(encodeQueryValue("a b")).toBe("a+b");
    expect(encodeQueryValue("a+b")).toBe("a%2Bb");
    expect(encodeQueryValue("a=b")).toBe("a=b");
    expect(encodeQueryValue("a&b#c/d")).toBe("a%26b%23c%2Fd");
    expect(encodeQueryValue("`^")).toBe("`^");
    expect(encodeQueryValue(5)).toBe("5");
    expect(encodeQueryValue(true)).toBe("true");
    expect(encodeQueryValue(null)).toBe("null");
    expect(encodeQueryValue({ a: 1 })).toBe(encodeURI('{"a":1}'));
    expect(encodeQueryKey("a=b")).toBe("a%3Db");
    expect(encodeQueryKey("a b")).toBe("a+b");
    expect(encodeQueryKey(3)).toBe("3");
  });

  it("decode", () => {
    expect(decode()).toBe("");
    expect(decode("a%20b")).toBe("a b");
    expect(decode("%zz")).toBe("%zz");
    expect(decode("%E0%A4%A")).toBe("%E0%A4%A");
    expect(decode(12)).toBe("12");
    expect(decode("a+b")).toBe("a+b");
  });

  it("decodePath", () => {
    expect(decodePath("/a%20b")).toBe("/a b");
    expect(decodePath("/a%2Fb")).toBe("/a%2Fb");
    expect(decodePath("/a%2fb")).toBe("/a%2Fb");
  });

  it("decodeQuery*", () => {
    expect(decodeQueryKey("a+b%20c")).toBe("a b c");
    expect(decodeQueryValue("a+b%2Bc")).toBe("a b+c");
    expect(decodeQueryValue("%zz+")).toBe("%zz ");
  });

  it("encodeHost", () => {
    expect(encodeHost()).toBe("");
    expect(encodeHost("example.com")).toBe("example.com");
    expect(encodeHost("exämple.com")).toBe("xn--exmple-cua.com");
    expect(encodeHost("münchen.de:80")).toMatch(/^xn--/);
  });
});

describe("$URL / createURL", () => {
  it("parses components", () => {
    const u = createURL("https://us%40r:p%3Aw@Example.com:8080/a%20b/c?x=1&x=2&y=z+w#frag ment");
    expect(u.protocol).toBe("https:");
    expect(u.host).toBe("Example.com:8080");
    expect(u.hostname).toBe("Example.com");
    expect(u.port).toBe("8080");
    expect(u.auth).toBe("us@r:p:w");
    expect(u.pathname).toBe("/a b/c");
    expect(u.query).toEqual({ x: ["1", "2"], y: "z w" });
    expect(u.hash).toBe("#frag ment");
    expect(u.hasProtocol).toBeTruthy();
    expect(u.isAbsolute).toBeTruthy();
    expect(u.search).toBe("?x=1&x=2&y=z+w");
  });

  it("href / toString / toJSON", () => {
    const u = createURL("http://a.com/x y?q=1#h h");
    expect(u.href).toBe("http://a.com/x%20y?q=1#h%20h");
    expect(String(u)).toBe(u.href);
    expect(JSON.stringify({ u })).toBe(JSON.stringify({ u: u.href }));
    expect(u.origin).toBe("http://a.com");
  });

  it("relative URLs", () => {
    const u = createURL("a/b?x=1");
    expect(u.hasProtocol).toBeFalsy();
    expect(u.isAbsolute).toBeFalsy();
    expect(u.href).toBe("a/b?x=1");
    expect(u.origin).toBe("");
    expect(u.port).toBe("");
    expect(u.username).toBe("");
    expect(u.password).toBe("");
    expect(createURL("/a").isAbsolute).toBeTruthy();
    expect(createURL().href).toBe("");
    expect(createURL("").search).toBe("");
  });

  it("auth", () => {
    const u = createURL("http://user:p%40ss@h.com/");
    expect(u.username).toBe("user");
    expect(u.password).toBe("p@ss");
    expect(u.encodedAuth).toBe("user:p%40ss");
    expect(u.href).toBe("http://user:p%40ss@h.com/");
    expect(createURL("http://onlyuser@h.com").encodedAuth).toBe("onlyuser");
    expect(createURL("http://h.com").encodedAuth).toBe("");
  });

  it("searchParams", () => {
    const u = createURL("/a?x=1&x=2&y=3");
    expect(u.searchParams.getAll("x")).toEqual(["1", "2"]);
    expect(u.searchParams.get("y")).toBe("3");
    u.query.z = { a: 1 } as any;
    expect(u.searchParams.get("z")).toBe('{"a":1}');
  });

  it("append", () => {
    const u = createURL("http://a.com/base?x=1#old");
    u.append(createURL("child?y=2#new"));
    expect(u.pathname).toBe("/base/child");
    expect(u.query).toEqual({ x: "1", y: "2" });
    expect(u.hash).toBe("#new");

    const v = createURL("/base#keep");
    v.append(createURL(""));
    expect(v.pathname).toBe("/base");
    expect(v.hash).toBe("#keep");

    expect(() => v.append(createURL("http://x.com"))).toThrow("Cannot append a URL with protocol");
  });

  it("host punycode in href", () => {
    expect(createURL("http://exämple.com/").href).toBe("http://xn--exmple-cua.com/");
  });

  it("rejects non-string", () => {
    expect(() => createURL(1 as any)).toThrow(TypeError);
    expect(() => createURL(null as any)).toThrow(/received object/);
    expect(() => createURL(undefined as any)).not.toThrow();
  });
});
