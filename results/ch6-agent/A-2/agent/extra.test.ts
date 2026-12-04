import { describe, it, expect } from "vitest";
import {
  $URL,
  createURL,
  cleanDoubleSlashes,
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

describe("encoding", () => {
  it("encode keeps | and encodes spaces", () => {
    expect(encode("a b|c")).toBe("a%20b|c");
    expect(encode(12)).toBe("12");
  });
  it("encodeHash unescapes curly braces and caret", () => {
    expect(encodeHash("{a}^b c")).toBe("{a}^b%20c");
  });
  it("encodeQueryValue", () => {
    expect(encodeQueryValue("a b+c#d&e/f`g^h")).toBe("a+b%2Bc%23d%26e%2Ff`g^h");
    expect(encodeQueryValue({ a: 1 })).toBe(encodeQueryValue('{"a":1}'));
    expect(encodeQueryValue(5)).toBe("5");
  });
  it("encodeQueryKey also encodes =", () => {
    expect(encodeQueryKey("a=b")).toBe("a%3Db");
    expect(encodeQueryKey(1)).toBe("1");
  });
  it("encodePath", () => {
    expect(encodePath("/a b?c#d&e+f")).toBe("/a%20b%3Fc%23d%26e%2Bf");
    expect(encodePath("a%2Fb")).toBe("a%2Fb");
    expect(encodePath("a%2fb")).toBe("a%2Fb");
  });
  it("encodeParam encodes slash", () => {
    expect(encodeParam("a/b c")).toBe("a%2Fb%20c");
  });
  it("decode handles invalid sequences and defaults", () => {
    expect(decode("%E5%A5%BD")).toBe("好");
    expect(decode("%E0%A4%A")).toBe("%E0%A4%A");
    expect(decode()).toBe("");
    expect(decode(5)).toBe("5");
  });
  it("decodePath keeps encoded slashes encoded", () => {
    expect(decodePath("/a%2Fb%20c")).toBe("/a%2Fb c");
    expect(decodePath("/a%2fb")).toBe("/a%2Fb");
  });
  it("decodeQuery key/value turn + into space", () => {
    expect(decodeQueryKey("a+b%2Bc")).toBe("a b+c");
    expect(decodeQueryValue("a+b%2Bc")).toBe("a b+c");
  });
  it("encodeHost uses punycode", () => {
    expect(encodeHost("bücher.de")).toBe("xn--bcher-kva.de");
    expect(encodeHost("example.com")).toBe("example.com");
    expect(encodeHost()).toBe("");
  });
});

describe("query", () => {
  it("parseQuery basics", () => {
    expect(parseQuery("?a=1&b=2")).toEqual({ a: "1", b: "2" });
    expect(parseQuery("a=1")).toEqual({ a: "1" });
    expect(parseQuery("")).toEqual({});
    expect(parseQuery()).toEqual({});
  });
  it("parseQuery flags and empty values", () => {
    expect(parseQuery("a&b=&c=1")).toEqual({ a: "", b: "", c: "1" });
    expect(parseQuery("&&a=1&")).toEqual({ a: "1" });
  });
  it("parseQuery repeated keys become arrays", () => {
    expect(parseQuery("a=1&a=2&a=3")).toEqual({ a: ["1", "2", "3"] });
  });
  it("parseQuery value containing =", () => {
    expect(parseQuery("a=b=c")).toEqual({ a: "b=c" });
  });
  it("parseQuery ignores prototype keys", () => {
    const q = parseQuery("__proto__=x&constructor=y&ok=1");
    expect(Object.keys(q)).toEqual(["ok"]);
    expect(({} as any).x).toBeUndefined();
  });
  it("parseQuery returns prototype-less object", () => {
    expect(Object.getPrototypeOf(parseQuery("a=1"))).toBeNull();
  });
  it("parseQuery decodes", () => {
    expect(parseQuery("a+b=c+d%26")).toEqual({ "a b": "c d&" });
  });
  it("encodeQueryItem", () => {
    expect(encodeQueryItem("k", "v w")).toBe("k=v+w");
    expect(encodeQueryItem("k", ["a", "b"])).toBe("k=a&k=b");
    expect(encodeQueryItem("k", "")).toBe("k");
    expect(encodeQueryItem("k", null)).toBe("k");
    expect(encodeQueryItem("k", 0)).toBe("k=0");
    expect(encodeQueryItem("k", false)).toBe("k=false");
    expect(encodeQueryItem("k", true)).toBe("k=true");
  });
  it("stringifyQuery", () => {
    expect(stringifyQuery({ a: 1, b: undefined, c: "x y" })).toBe("a=1&c=x+y");
    expect(stringifyQuery({})).toBe("");
    expect(stringifyQuery({ a: [] })).toBe("");
    expect(stringifyQuery({ a: null })).toBe("a");
  });
  it("roundtrips", () => {
    const q = { a: "1 2", b: ["x&y", "z=w"], c: "+#/" };
    expect(parseQuery(stringifyQuery(q))).toEqual(q);
  });
});

describe("parse", () => {
  it("parseURL full", () => {
    expect(parseURL("HTTP://user:pw@Foo.com:81/a/b?x=1#h")).toMatchObject({
      protocol: "http:",
      auth: "user:pw",
      host: "Foo.com:81",
      pathname: "/a/b",
      search: "?x=1",
      hash: "#h",
    });
  });
  it("parseURL without protocol is a path", () => {
    expect(parseURL("foo.com/x?y#z")).toEqual({
      pathname: "foo.com/x",
      search: "?y",
      hash: "#z",
    });
    expect(parseURL()).toEqual({ pathname: "", search: "", hash: "" });
  });
  it("parseURL default protocol", () => {
    expect(parseURL("foo.com/x", "https://")).toMatchObject({
      protocol: "https:",
      host: "foo.com",
      pathname: "/x",
    });
  });
  it("parseURL special protocols", () => {
    expect(parseURL("JavaScript:alert(1)")).toMatchObject({
      protocol: "javascript:",
      pathname: "alert(1)",
      host: "",
    });
    expect(parseURL("  data:text/plain,hi").protocol).toBe("data:");
    expect(parseURL("blob:abc").pathname).toBe("abc");
  });
  it("parseURL protocol-relative", () => {
    const p = parseURL("//example.com/a");
    expect(p.protocol).toBe("");
    expect(p.host).toBe("example.com");
    expect(stringifyParsedURL(p)).toBe("//example.com/a");
  });
  it("parseURL backslashes treated as slashes", () => {
    expect(parseURL("http:\\\\example.com\\a")).toMatchObject({
      host: "example.com",
      pathname: "/a",
    });
  });
  it("parseURL file protocol drive letter", () => {
    expect(parseURL("file:///C:/foo").pathname).toBe("C:/foo");
    expect(parseURL("file:///foo").pathname).toBe("/foo");
  });
  it("parseURL host stops at ? and #", () => {
    expect(parseURL("http://a.com?x=1")).toMatchObject({
      host: "a.com",
      pathname: "",
      search: "?x=1",
    });
    expect(parseURL("http://a.com#h")).toMatchObject({ host: "a.com", hash: "#h" });
  });
  it("parsePath", () => {
    expect(parsePath("/a?b=1#c")).toEqual({ pathname: "/a", search: "?b=1", hash: "#c" });
    expect(parsePath("/a#c?d")).toEqual({ pathname: "/a", search: "", hash: "#c?d" });
    expect(parsePath()).toEqual({ pathname: "", search: "", hash: "" });
  });
  it("parseAuth", () => {
    expect(parseAuth("u%20x:p%40w")).toEqual({ username: "u x", password: "p@w" });
    expect(parseAuth("user")).toEqual({ username: "user", password: "" });
    expect(parseAuth()).toEqual({ username: "", password: "" });
  });
  it("parseHost", () => {
    expect(parseHost("foo.com:8080")).toEqual({ hostname: "foo.com", port: "8080" });
    expect(parseHost("foo.com")).toEqual({ hostname: "foo.com", port: undefined });
    expect(parseHost("f%6Fo.com").hostname).toBe("foo.com");
  });
  it("stringifyParsedURL", () => {
    expect(stringifyParsedURL({})).toBe("");
    expect(
      stringifyParsedURL({
        protocol: "https:",
        auth: "a:b",
        host: "h.com",
        pathname: "/p",
        search: "q=1",
        hash: "#x",
      }),
    ).toBe("https://a:b@h.com/p?q=1#x");
    expect(stringifyParsedURL({ pathname: "/p", search: "?q" })).toBe("/p?q");
  });
  it("parseFilename", () => {
    expect(parseFilename("http://e.com/a/b.txt?x#y")).toBe("b.txt");
    expect(parseFilename("/a/b")).toBe("b");
    expect(parseFilename("/a/b", { strict: true })).toBeUndefined();
    expect(parseFilename("/a/.hidden", { strict: true })).toBeUndefined();
    expect(parseFilename("")).toBeUndefined();
    expect(parseFilename("/a/b/")).toBeUndefined();
  });
});

describe("protocol utils", () => {
  it("isRelative", () => {
    expect(isRelative("./a")).toBe(true);
    expect(isRelative("../a")).toBe(true);
    expect(isRelative("/a")).toBe(false);
    expect(isRelative("a")).toBe(false);
    expect(isRelative(".a")).toBe(false);
  });
  it("hasProtocol", () => {
    expect(hasProtocol("http://a.com")).toBe(true);
    expect(hasProtocol("//a.com")).toBe(false);
    expect(hasProtocol("//a.com", true)).toBe(true);
    expect(hasProtocol("//a.com", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("\\\\a.com", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("data:text/plain")).toBe(true);
    expect(hasProtocol("data:text/plain", { strict: true })).toBe(false);
    expect(hasProtocol("http://a", { strict: true })).toBe(true);
    expect(hasProtocol("a:/b", { strict: true })).toBe(false);
    expect(hasProtocol("ab:/b", { strict: true })).toBe(true);
    expect(hasProtocol("/a/b")).toBe(false);
    expect(hasProtocol("a.com")).toBe(false);
    expect(hasProtocol("C:/x")).toBe(false);
    expect(hasProtocol("")).toBe(false);
  });
  it("isScriptProtocol", () => {
    for (const p of ["javascript:", "data:", "blob:", "vbscript:", "JavaScript:", " \0data:"]) {
      expect(isScriptProtocol(p)).toBe(true);
    }
    for (const p of ["http:", "https:", "javascript", "xdata:", "", undefined]) {
      expect(isScriptProtocol(p)).toBe(false);
    }
  });
  it("withProtocol and friends", () => {
    expect(withHttp("https://a.com/x")).toBe("http://a.com/x");
    expect(withHttps("http://a.com")).toBe("https://a.com");
    expect(withHttps("a.com")).toBe("https://a.com");
    expect(withHttps("//a.com")).toBe("https://a.com");
    expect(withHttps("///a.com")).toBe("https://a.com");
    expect(withoutProtocol("http://a.com/x")).toBe("a.com/x");
    expect(withoutProtocol("a.com")).toBe("a.com");
    expect(withProtocol("http://a.com", "ftp://")).toBe("ftp://a.com");
  });
});

describe("slash utils", () => {
  it("hasTrailingSlash", () => {
    expect(hasTrailingSlash("/a/")).toBe(true);
    expect(hasTrailingSlash("/a")).toBe(false);
    expect(hasTrailingSlash()).toBe(false);
    expect(hasTrailingSlash("/a?x=/")).toBe(true);
    expect(hasTrailingSlash("/a/?x", true)).toBe(true);
    expect(hasTrailingSlash("/a/#x", true)).toBe(true);
    expect(hasTrailingSlash("/a/", true)).toBe(true);
    expect(hasTrailingSlash("/a#x", true)).toBe(false);
  });
  it("withoutTrailingSlash", () => {
    expect(withoutTrailingSlash("/a/")).toBe("/a");
    expect(withoutTrailingSlash("/")).toBe("/");
    expect(withoutTrailingSlash("")).toBe("/");
    expect(withoutTrailingSlash()).toBe("/");
    expect(withoutTrailingSlash("/a//")).toBe("/a/");
    expect(withoutTrailingSlash("/a/?x=1", true)).toBe("/a?x=1");
    expect(withoutTrailingSlash("/a/#h", true)).toBe("/a#h");
    expect(withoutTrailingSlash("/a/?x=1#h", true)).toBe("/a?x=1#h");
    expect(withoutTrailingSlash("/a?x=/", true)).toBe("/a?x=/");
    expect(withoutTrailingSlash("/?x", true)).toBe("/?x");
    expect(withoutTrailingSlash("", true)).toBe("/");
  });
  it("withTrailingSlash", () => {
    expect(withTrailingSlash("/a")).toBe("/a/");
    expect(withTrailingSlash("/a/")).toBe("/a/");
    expect(withTrailingSlash("")).toBe("/");
    expect(withTrailingSlash("/a?x=1", true)).toBe("/a/?x=1");
    expect(withTrailingSlash("/a#h", true)).toBe("/a/#h");
    expect(withTrailingSlash("/a?x=1#h", true)).toBe("/a/?x=1#h");
    expect(withTrailingSlash("/a/?x=1", true)).toBe("/a/?x=1");
    expect(withTrailingSlash("#h", true)).toBe("#h");
    expect(withTrailingSlash("", true)).toBe("/");
    expect(withTrailingSlash("/a?x=1?y", true)).toBe("/a/?x=1?y");
  });
  it("leading slash", () => {
    expect(hasLeadingSlash("/a")).toBe(true);
    expect(hasLeadingSlash("a")).toBe(false);
    expect(hasLeadingSlash()).toBe(false);
    expect(withLeadingSlash("a")).toBe("/a");
    expect(withLeadingSlash("/a")).toBe("/a");
    expect(withLeadingSlash()).toBe("/");
    expect(withoutLeadingSlash("/a")).toBe("a");
    expect(withoutLeadingSlash("a")).toBe("a");
    expect(withoutLeadingSlash("/")).toBe("/");
    expect(withoutLeadingSlash()).toBe("/");
    expect(withoutLeadingSlash("//a")).toBe("/a");
  });
  it("cleanDoubleSlashes", () => {
    expect(cleanDoubleSlashes("//foo//bar//")).toBe("/foo/bar/");
    expect(cleanDoubleSlashes("http://a.com//x///y")).toBe("http://a.com/x/y");
    expect(cleanDoubleSlashes("http://a.com/b//http://c.com//")).toBe(
      "http://a.com/b/http://c.com/",
    );
    expect(cleanDoubleSlashes()).toBe("");
  });
});

describe("base utils", () => {
  it("withBase", () => {
    expect(withBase("/foo/bar", "/foo")).toBe("/foo/bar");
    expect(withBase("/foo", "/foo")).toBe("/foo");
    expect(withBase("/foo?x=1", "/foo")).toBe("/foo?x=1");
    expect(withBase("/bar", "/foo")).toBe("/foo/bar");
    expect(withBase("/bar", "/foo/")).toBe("/foo/bar");
    expect(withBase("bar", "foo")).toBe("foo/bar");
    expect(withBase("/admin-dashboard", "/admin")).toBe("/admin/admin-dashboard");
    expect(withBase("/a", "")).toBe("/a");
    expect(withBase("/a", "/")).toBe("/a");
    expect(withBase("http://x.com/a", "/base")).toBe("http://x.com/a");
  });
  it("withoutBase", () => {
    expect(withoutBase("/foo/bar", "/foo")).toBe("/bar");
    expect(withoutBase("/foo/bar", "/foo/")).toBe("/bar");
    expect(withoutBase("/foo", "/foo")).toBe("/");
    expect(withoutBase("/foo?x=1", "/foo")).toBe("/?x=1");
    expect(withoutBase("/bar", "/foo")).toBe("/bar");
    expect(withoutBase("/foobar", "/foo")).toBe("/foobar");
    expect(withoutBase("/a", "")).toBe("/a");
    expect(withoutBase("/a", "/")).toBe("/a");
  });
  it("withoutBase never yields protocol-relative URL", () => {
    expect(withoutBase("/legacy//evil.com", "/legacy")).toBe("/evil.com");
    expect(withoutBase("/legacy///evil.com/x", "/legacy")).toBe("/evil.com/x");
  });
});

describe("query/fragment utils", () => {
  it("withQuery", () => {
    expect(withQuery("/a", { x: 1 })).toBe("/a?x=1");
    expect(withQuery("/a?x=1", { y: 2 })).toBe("/a?x=1&y=2");
    expect(withQuery("/a?x=1", { x: 2 })).toBe("/a?x=2");
    expect(withQuery("/a?x=1#h", { y: [1, 2] })).toBe("/a?x=1&y=1&y=2#h");
    expect(withQuery("/a?x=1", { x: undefined })).toBe("/a");
    expect(withQuery("http://a.com/p", { q: "a b" })).toBe("http://a.com/p?q=a+b");
    expect(withQuery("/a", {})).toBe("/a");
  });
  it("filterQuery", () => {
    expect(filterQuery("/a?x=1&y=2", (k) => k !== "x")).toBe("/a?y=2");
    expect(filterQuery("/a?x=1", () => false)).toBe("/a");
    expect(filterQuery("/a", () => false)).toBe("/a");
    expect(filterQuery("/a?x=1&x=2&y=3", (_k, v) => Array.isArray(v))).toBe("/a?x=1&x=2");
    expect(filterQuery("/a?x=1#h", () => true)).toBe("/a?x=1#h");
  });
  it("getQuery", () => {
    expect(getQuery("http://f.com/p?t=123&u=%E5%A5%BD#h")).toEqual({ t: "123", u: "好" });
    expect(getQuery("/p")).toEqual({});
    expect(getQuery("/p?a=1&a=2")).toEqual({ a: ["1", "2"] });
  });
  it("withFragment / withoutFragment", () => {
    expect(withFragment("/a", "b")).toBe("/a#b");
    expect(withFragment("/a#b", "c")).toBe("/a#c");
    expect(withFragment("/a#b", "")).toBe("/a#b");
    expect(withFragment("/a#b", "#")).toBe("/a#b");
    expect(withFragment("/a?q=1", "x y")).toBe("/a?q=1#x%20y");
    expect(withoutFragment("http://e.com/f?q=1#bar")).toBe("http://e.com/f?q=1");
    expect(withoutFragment("/a")).toBe("/a");
  });
  it("withoutHost", () => {
    expect(withoutHost("http://e.com/foo?q=1#b")).toBe("/foo?q=1#b");
    expect(withoutHost("http://e.com")).toBe("/");
    expect(withoutHost("/x")).toBe("/x");
  });
});

describe("join / resolve", () => {
  it("isEmptyURL / isNonEmptyURL", () => {
    expect(isEmptyURL("")).toBe(true);
    expect(isEmptyURL("/")).toBe(true);
    expect(isEmptyURL("/a")).toBe(false);
    expect(isNonEmptyURL("/a")).toBeTruthy();
    expect(isNonEmptyURL("/")).toBeFalsy();
    expect(isNonEmptyURL("")).toBeFalsy();
  });
  it("joinURL", () => {
    expect(joinURL("a", "/b", "/c")).toBe("a/b/c");
    expect(joinURL("a/", "b")).toBe("a/b");
    expect(joinURL("", "b")).toBe("b");
    expect(joinURL("", "/b")).toBe("/b");
    expect(joinURL("/a", "", "/", "b")).toBe("/a/b");
    expect(joinURL("/a")).toBe("/a");
    expect(joinURL("")).toBe("");
    expect(joinURL("a", "./b")).toBe("a/b");
    expect(joinURL("http://x.com", "a", "b/")).toBe("http://x.com/a/b/");
  });
  it("joinRelativeURL", () => {
    expect(joinRelativeURL("/a", "../b", "./c")).toBe("/b/c");
    expect(joinRelativeURL("a", "b")).toBe("a/b");
    expect(joinRelativeURL("./a", "b")).toBe("./a/b");
    expect(joinRelativeURL("a", "../b")).toBe("b");
    expect(joinRelativeURL("/a/b", "../../c")).toBe("/c");
    expect(joinRelativeURL("/a/", "b/")).toBe("/a/b/");
    expect(joinRelativeURL("", "/", "x")).toBe("/x");
    expect(joinRelativeURL()).toBe("");
    expect(joinRelativeURL("http://x.com", "../a")).toBe("http://x.com/a");
    expect(joinRelativeURL("http://x.com/", "a", "b")).toBe("http://x.com/a/b");
  });
  it("resolveURL", () => {
    expect(resolveURL("http://foo.com/foo?test=123#token", "bar", "baz")).toBe(
      "http://foo.com/foo/bar/baz?test=123#token",
    );
    expect(resolveURL("/a")).toBe("/a");
    expect(resolveURL("/a", "", "/")).toBe("/a");
    expect(resolveURL("/a", "b?x=1")).toBe("/a/b?x=1");
    expect(resolveURL("/a?x=1", "b?y=2")).toBe("/a/b?x=1&y=2");
    expect(resolveURL("/a?x=1", "b?x=2")).toBe("/a/b?x=2");
    expect(resolveURL("/a#one", "b#two")).toBe("/a/b#two");
    expect(resolveURL("/a#one", "b")).toBe("/a/b#one");
    expect(resolveURL("/a", "b#")).toBe("/a/b");
  });
  it("resolveURL rejects non-string base", () => {
    expect(() => resolveURL(5 as any, "a")).toThrow(TypeError);
    expect(() => resolveURL(null as any, "a")).toThrow(/received object/);
  });
});

describe("comparison", () => {
  it("isSamePath", () => {
    expect(isSamePath("/foo", "/foo/")).toBe(true);
    expect(isSamePath("/foo bar", "/foo%20bar")).toBe(true);
    expect(isSamePath("/foo", "/bar")).toBe(false);
    expect(isSamePath("", "/")).toBe(true);
  });
  it("isEqual", () => {
    expect(isEqual("/foo", "foo")).toBe(true);
    expect(isEqual("foo/", "foo")).toBe(true);
    expect(isEqual("/foo bar", "/foo%20bar")).toBe(true);
    expect(isEqual("/foo", "foo", { leadingSlash: true })).toBe(false);
    expect(isEqual("foo/", "foo", { trailingSlash: true })).toBe(false);
    expect(isEqual("/foo bar", "/foo%20bar", { encoding: true })).toBe(false);
    expect(
      isEqual("/a", "/a", { leadingSlash: true, trailingSlash: true, encoding: true }),
    ).toBe(true);
    expect(isEqual("/a", "/b")).toBe(false);
  });
});

describe("normalizeURL", () => {
  it("encodes path, hash and query", () => {
    expect(normalizeURL("test?query=123 123#hash, test")).toBe(
      "test?query=123+123#hash,%20test",
    );
    expect(normalizeURL("http://localhost:3000")).toBe("http://localhost:3000");
    expect(normalizeURL("/a b")).toBe("/a%20b");
  });
  it("is idempotent", () => {
    for (const u of ["/a b?x=1 2#h h", "http://bücher.de/ä?q=ö", "/a%2Fb/c"]) {
      const once = normalizeURL(u);
      expect(normalizeURL(once)).toBe(once);
    }
  });
  it("punycodes host", () => {
    expect(normalizeURL("http://bücher.de/x")).toBe("http://xn--bcher-kva.de/x");
  });
});

describe("$URL", () => {
  it("exposes parts", () => {
    const u = createURL("https://us%20er:p%40ss@bücher.de:8080/a%20b/c?x=1&x=2&y=z#h h");
    expect(u).toBeInstanceOf($URL);
    expect(u.protocol).toBe("https:");
    expect(u.username).toBe("us er");
    expect(u.password).toBe("p@ss");
    expect(u.hostname).toBe("bücher.de");
    expect(u.port).toBe("8080");
    expect(u.pathname).toBe("/a b/c");
    expect(u.query).toEqual({ x: ["1", "2"], y: "z" });
    expect(u.hash).toBe("#h h");
    expect(u.search).toBe("?x=1&x=2&y=z");
    expect(u.origin).toBe("https://xn--bcher-kva.de:8080");
    expect(u.hasProtocol).toBe(6);
    expect(u.isAbsolute).toBeTruthy();
    expect(u.encodedAuth).toBe("us%20er:p%40ss");
    expect(u.href).toBe(
      "https://us%20er:p%40ss@xn--bcher-kva.de:8080/a%20b/c?x=1&x=2&y=z#h%20h",
    );
    expect(String(u)).toBe(u.href);
    expect(JSON.stringify({ u })).toBe(JSON.stringify({ u: u.href }));
  });
  it("defaults for relative input", () => {
    const u = new $URL("a/b");
    expect(u.port).toBe("");
    expect(u.password).toBe("");
    expect(u.username).toBe("");
    expect(u.encodedAuth).toBe("");
    expect(u.search).toBe("");
    expect(u.hasProtocol).toBe(0);
    expect(u.isAbsolute).toBe(false);
    expect(u.href).toBe("a/b");
    expect(new $URL().href).toBe("");
    expect(new $URL("/a").isAbsolute).toBe(true);
  });
  it("encodedAuth without password", () => {
    expect(new $URL("http://us er@a.com").encodedAuth).toBe("us%20er");
  });
  it("searchParams", () => {
    const u = new $URL("/a?x=1&x=2&y=z");
    expect(u.searchParams.getAll("x")).toEqual(["1", "2"]);
    expect(u.searchParams.get("y")).toBe("z");
    u.query.n = 5 as any;
    expect(u.searchParams.get("n")).toBe("5");
  });
  it("rejects non-string input", () => {
    expect(() => new $URL(5 as any)).toThrow(TypeError);
    expect(() => new $URL(5 as any)).toThrow(/received number/);
  });
  it("append", () => {
    const u = new $URL("http://a.com/base?x=1#old");
    u.append(new $URL("sub/page?y=2#new"));
    expect(u.pathname).toBe("/base/sub/page");
    expect(u.query).toEqual({ x: "1", y: "2" });
    expect(u.hash).toBe("#new");
    const v = new $URL("/p#keep");
    v.append(new $URL("q"));
    expect(v.hash).toBe("#keep");
    expect(() => v.append(new $URL("http://b.com"))).toThrow(
      "Cannot append a URL with protocol",
    );
  });
});
