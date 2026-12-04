import { describe, expect, it } from "vitest";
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

describe("slashes", () => {
  it("hasTrailingSlash", () => {
    expect(hasTrailingSlash()).toBe(false);
    expect(hasTrailingSlash("/a/")).toBe(true);
    expect(hasTrailingSlash("/a/?x", false)).toBe(false);
    expect(hasTrailingSlash("/a/?x", true)).toBe(true);
    expect(hasTrailingSlash("/a/#x", true)).toBe(true);
    expect(hasTrailingSlash("/a/", true)).toBe(true);
  });

  it("withoutTrailingSlash", () => {
    expect(withoutTrailingSlash()).toBe("/");
    expect(withoutTrailingSlash("/")).toBe("/");
    expect(withoutTrailingSlash("/a/")).toBe("/a");
    expect(withoutTrailingSlash("/a")).toBe("/a");
    expect(withoutTrailingSlash("", true)).toBe("/");
    expect(withoutTrailingSlash("/a", true)).toBe("/a");
    expect(withoutTrailingSlash("/a/?x=1", true)).toBe("/a?x=1");
    expect(withoutTrailingSlash("/a/#h", true)).toBe("/a#h");
    expect(withoutTrailingSlash("/a/?x=1#h", true)).toBe("/a?x=1#h");
    expect(withoutTrailingSlash("/?x=1", true)).toBe("/?x=1");
    expect(withoutTrailingSlash("/#h", true)).toBe("/#h");
    expect(withoutTrailingSlash("/a/?x=a?b", true)).toBe("/a?x=a?b");
  });

  it("withTrailingSlash", () => {
    expect(withTrailingSlash()).toBe("/");
    expect(withTrailingSlash("/a")).toBe("/a/");
    expect(withTrailingSlash("/a/")).toBe("/a/");
    expect(withTrailingSlash("", true)).toBe("/");
    expect(withTrailingSlash("/a/", true)).toBe("/a/");
    expect(withTrailingSlash("/a", true)).toBe("/a/");
    expect(withTrailingSlash("/a?x=1", true)).toBe("/a/?x=1");
    expect(withTrailingSlash("/a#h", true)).toBe("/a/#h");
    expect(withTrailingSlash("/a?x=1#h", true)).toBe("/a/?x=1#h");
    expect(withTrailingSlash("#h", true)).toBe("#h");
    expect(withTrailingSlash("/a?x=a?b", true)).toBe("/a/?x=a?b");
  });

  it("leading slash", () => {
    expect(hasLeadingSlash()).toBe(false);
    expect(hasLeadingSlash("/a")).toBe(true);
    expect(hasLeadingSlash("a")).toBe(false);
    expect(withLeadingSlash()).toBe("/");
    expect(withLeadingSlash("a")).toBe("/a");
    expect(withLeadingSlash("/a")).toBe("/a");
    expect(withoutLeadingSlash()).toBe("/");
    expect(withoutLeadingSlash("/")).toBe("/");
    expect(withoutLeadingSlash("/a")).toBe("a");
    expect(withoutLeadingSlash("a")).toBe("a");
    expect(withoutLeadingSlash("//a")).toBe("/a");
  });

  it("cleanDoubleSlashes", () => {
    expect(cleanDoubleSlashes()).toBe("");
    expect(cleanDoubleSlashes("//foo//bar//")).toBe("/foo/bar/");
    expect(cleanDoubleSlashes("http://a.com//b///c")).toBe("http://a.com/b/c");
    expect(
      cleanDoubleSlashes("http://example.com/analyze//http://localhost:3000//"),
    ).toBe("http://example.com/analyze/http://localhost:3000/");
    expect(cleanDoubleSlashes("a/b")).toBe("a/b");
  });
});

describe("protocol helpers", () => {
  it("isRelative", () => {
    expect(isRelative("./a")).toBe(true);
    expect(isRelative("../a")).toBe(true);
    expect(isRelative("/a")).toBe(false);
    expect(isRelative("a")).toBe(false);
    expect(isRelative(".a")).toBe(false);
    expect(isRelative("")).toBe(false);
  });

  it("hasProtocol", () => {
    expect(hasProtocol("http://a.com")).toBe(true);
    expect(hasProtocol("ftp://a")).toBe(true);
    expect(hasProtocol("data:text/plain")).toBe(true);
    expect(hasProtocol("data:text/plain", { strict: true })).toBe(false);
    expect(hasProtocol("http://a", { strict: true })).toBe(true);
    expect(hasProtocol("http:\\\\a", { strict: true })).toBe(true);
    expect(hasProtocol("//a.com")).toBe(false);
    expect(hasProtocol("//a.com", true)).toBe(true);
    expect(hasProtocol("//a.com", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("\\\\a.com", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("//", { acceptRelative: true })).toBe(false);
    expect(hasProtocol("/a")).toBe(false);
    expect(hasProtocol("a:/b")).toBe(false);
    expect(hasProtocol("a")).toBe(false);
    expect(hasProtocol("")).toBe(false);
  });

  it("isScriptProtocol", () => {
    expect(isScriptProtocol()).toBe(false);
    expect(isScriptProtocol("")).toBe(false);
    for (const p of [
      "javascript:",
      "data:",
      "blob:",
      "vbscript:",
      "JavaScript:",
      " \0data:",
    ]) {
      expect(isScriptProtocol(p)).toBe(true);
    }
    expect(isScriptProtocol("https:")).toBe(false);
    expect(isScriptProtocol("javascript")).toBe(false);
    expect(isScriptProtocol("xjavascript:")).toBe(false);
    expect(isScriptProtocol("javascript:x")).toBe(false);
  });

  it("withProtocol & friends", () => {
    expect(withHttp("https://a.com/x")).toBe("http://a.com/x");
    expect(withHttps("http://a.com/x")).toBe("https://a.com/x");
    expect(withHttps("a.com")).toBe("https://a.com");
    expect(withHttps("//a.com")).toBe("https://a.com");
    expect(withHttps("///a.com")).toBe("https://a.com");
    expect(withoutProtocol("http://a.com")).toBe("a.com");
    expect(withoutProtocol("a.com")).toBe("a.com");
    expect(withProtocol("http://a.com", "ftp://")).toBe("ftp://a.com");
    expect(withProtocol("mailto:x@y.z", "")).toBe("x@y.z");
  });
});

describe("isEmptyURL / isNonEmptyURL", () => {
  it("works", () => {
    expect(isEmptyURL("")).toBe(true);
    expect(isEmptyURL("/")).toBe(true);
    expect(isEmptyURL("/a")).toBe(false);
    expect(isEmptyURL(undefined as any)).toBe(true);
    expect(isNonEmptyURL("")).toBeFalsy();
    expect(isNonEmptyURL("/")).toBeFalsy();
    expect(isNonEmptyURL("a")).toBeTruthy();
  });
});

describe("base", () => {
  it("withBase", () => {
    expect(withBase("/a", "")).toBe("/a");
    expect(withBase("/a", "/")).toBe("/a");
    expect(withBase("http://x.com/a", "/b")).toBe("http://x.com/a");
    expect(withBase("/foo/bar", "/foo")).toBe("/foo/bar");
    expect(withBase("/foo", "/foo")).toBe("/foo");
    expect(withBase("/foo?x=1", "/foo")).toBe("/foo?x=1");
    expect(withBase("/foo/bar", "/baz")).toBe("/baz/foo/bar");
    expect(withBase("/foo/bar", "/foo/")).toBe("/foo/bar");
    expect(withBase("/admin-dashboard", "/admin")).toBe(
      "/admin/admin-dashboard",
    );
    expect(withBase("bar", "/foo")).toBe("/foo/bar");
  });

  it("withoutBase", () => {
    expect(withoutBase("/a", "")).toBe("/a");
    expect(withoutBase("/a", "/")).toBe("/a");
    expect(withoutBase("/foo/bar", "/foo")).toBe("/bar");
    expect(withoutBase("/foo/bar", "/foo/")).toBe("/bar");
    expect(withoutBase("/foo", "/foo")).toBe("/");
    expect(withoutBase("/foo?x=1", "/foo")).toBe("/?x=1");
    expect(withoutBase("/baz/bar", "/foo")).toBe("/baz/bar");
    expect(withoutBase("/admin-dashboard", "/admin")).toBe("/admin-dashboard");
    expect(withoutBase("/legacy//evil.com", "/legacy")).toBe("/evil.com");
    expect(withoutBase("/legacy///evil.com/x", "/legacy")).toBe("/evil.com/x");
  });
});

describe("query utils", () => {
  it("withQuery", () => {
    expect(withQuery("/foo", { a: 1 })).toBe("/foo?a=1");
    expect(withQuery("/foo?page=a", { token: "s" })).toBe(
      "/foo?page=a&token=s",
    );
    expect(withQuery("/foo?a=1", { a: 2 })).toBe("/foo?a=2");
    expect(withQuery("/foo?a=1", { a: undefined })).toBe("/foo");
    expect(withQuery("/foo?a=1#h", { b: [1, 2] })).toBe("/foo?a=1&b=1&b=2#h");
    expect(withQuery("http://x.com/p", { q: "a b" })).toBe(
      "http://x.com/p?q=a+b",
    );
    expect(withQuery("/foo", {})).toBe("/foo");
  });

  it("filterQuery", () => {
    expect(filterQuery("/foo", () => false)).toBe("/foo");
    expect(filterQuery("/foo?a=1&b=2", (k) => k !== "a")).toBe("/foo?b=2");
    expect(filterQuery("/foo?a=1&b=2", () => false)).toBe("/foo");
    expect(filterQuery("/foo?a=1&b=2#h", (_k, v) => v === "2")).toBe(
      "/foo?b=2#h",
    );
    expect(filterQuery("/foo?a=1&a=2", (_k, v) => Array.isArray(v))).toBe(
      "/foo?a=1&a=2",
    );
  });

  it("getQuery", () => {
    expect(getQuery("http://foo.com/foo?test=123&unicode=%E5%A5%BD")).toEqual({
      test: "123",
      unicode: "好",
    });
    expect(getQuery("/foo")).toEqual({});
    expect(getQuery("/foo?a=1&a=2#h")).toEqual({ a: ["1", "2"] });
  });

  it("parseQuery", () => {
    expect(parseQuery()).toEqual({});
    expect(parseQuery("")).toEqual({});
    expect(parseQuery("?")).toEqual({});
    expect(parseQuery("a=1")).toEqual({ a: "1" });
    expect(parseQuery("?a=1&b=2")).toEqual({ a: "1", b: "2" });
    expect(parseQuery("a")).toEqual({ a: "" });
    expect(parseQuery("a=")).toEqual({ a: "" });
    expect(parseQuery("a=1&a=2&a=3")).toEqual({ a: ["1", "2", "3"] });
    expect(parseQuery("a=b=c")).toEqual({ a: "b=c" });
    expect(parseQuery("a+b=c+d")).toEqual({ "a b": "c d" });
    expect(parseQuery("a=%2B")).toEqual({ a: "+" });
    expect(parseQuery("&&a=1&&")).toEqual({ a: "1" });
    expect(parseQuery("a=%E0%A4%A")).toEqual({ a: "%E0%A4%A" });
  });

  it("parseQuery ignores prototype pollution keys", () => {
    expect(Object.keys(parseQuery("__proto__=x&constructor=y&ok=1"))).toEqual([
      "ok",
    ]);
    expect(Object.keys(parseQuery("%5F%5Fproto%5F%5F=x"))).toEqual([]);
    expect(({} as any).x).toBeUndefined();
  });

  it("parseQuery returns null-prototype object", () => {
    expect(Object.getPrototypeOf(parseQuery("a=1"))).toBe(null);
  });

  it("encodeQueryItem", () => {
    expect(encodeQueryItem("a", "b")).toBe("a=b");
    expect(encodeQueryItem("a", 1)).toBe("a=1");
    expect(encodeQueryItem("a", true)).toBe("a=true");
    expect(encodeQueryItem("a", false)).toBe("a=false");
    expect(encodeQueryItem("a", 0)).toBe("a=0");
    expect(encodeQueryItem("a", "")).toBe("a");
    expect(encodeQueryItem("a", null)).toBe("a");
    expect(encodeQueryItem("a", undefined)).toBe("a");
    expect(encodeQueryItem("a b", "c d")).toBe("a+b=c+d");
    expect(encodeQueryItem("a=b", "c")).toBe("a%3Db=c");
    expect(encodeQueryItem("a", ["x", "y z"])).toBe("a=x&a=y+z");
    expect(encodeQueryItem("a", [])).toBe("");
    expect(encodeQueryItem("a", { x: 1 })).toBe("a=%7B%22x%22:1%7D");
    expect(encodeQueryItem("a", [1, { b: 2 }])).toBe("a=1&a=%7B%22b%22:2%7D");
  });

  it("stringifyQuery", () => {
    expect(stringifyQuery({})).toBe("");
    expect(stringifyQuery({ a: "1", b: "2" })).toBe("a=1&b=2");
    expect(stringifyQuery({ a: "1", b: undefined })).toBe("a=1");
    expect(stringifyQuery({ a: undefined })).toBe("");
    expect(stringifyQuery({ a: null })).toBe("a");
    expect(stringifyQuery({ a: [] })).toBe("");
    expect(stringifyQuery({ a: ["1", "2"], b: 3 })).toBe("a=1&a=2&b=3");
    expect(stringifyQuery({ "a&b": "c&d#e+f/g" })).toBe(
      "a%26b=c%26d%23e%2Bf%2Fg",
    );
  });

  it("roundtrips", () => {
    const q = { a: "x y", b: ["1", "2"], "c=d": "e&f", g: "+/#?" };
    expect(parseQuery(stringifyQuery(q))).toEqual(q);
  });
});

describe("join / resolve", () => {
  it("joinURL", () => {
    expect(joinURL("")).toBe("");
    expect(joinURL("a")).toBe("a");
    expect(joinURL("", "a")).toBe("a");
    expect(joinURL("", "/a")).toBe("/a");
    expect(joinURL("a", "/b", "/c")).toBe("a/b/c");
    expect(joinURL("a/", "b")).toBe("a/b");
    expect(joinURL("a", "./b")).toBe("a/b");
    expect(joinURL("a", "", "/", "b")).toBe("a/b");
    expect(joinURL("/", "a")).toBe("/a");
    expect(joinURL("a", "b/")).toBe("a/b/");
    expect(joinURL("http://x.com", "a")).toBe("http://x.com/a");
    expect(joinURL(undefined as any, "a")).toBe("a");
  });

  it("joinRelativeURL", () => {
    expect(joinRelativeURL()).toBe("");
    expect(joinRelativeURL("/a", "../b", "./c")).toBe("/b/c");
    expect(joinRelativeURL("a", "b")).toBe("a/b");
    expect(joinRelativeURL("/a", "b")).toBe("/a/b");
    expect(joinRelativeURL("./a", "b")).toBe("./a/b");
    expect(joinRelativeURL("a", "b/")).toBe("a/b/");
    expect(joinRelativeURL("", "a", "", "/", "b")).toBe("a/b");
    expect(joinRelativeURL("http://x.com", "a")).toBe("http://x.com/a");
    expect(joinRelativeURL("http://x.com", "../a")).toBe("http://x.com/a");
    expect(joinRelativeURL("/a/b/c", "../..")).toBe("/a");
  });

  it("resolveURL", () => {
    expect(resolveURL()).toBe("");
    expect(resolveURL("http://a.com/x")).toBe("http://a.com/x");
    expect(resolveURL("http://a.com/x", "", "/")).toBe("http://a.com/x");
    expect(resolveURL("http://foo.com/foo?test=123#token", "bar", "baz")).toBe(
      "http://foo.com/foo/bar/baz?test=123#token",
    );
    expect(resolveURL("/a", "?x=1")).toBe("/a?x=1");
    expect(resolveURL("/a?x=1", "?y=2")).toBe("/a?x=1&y=2");
    expect(resolveURL("/a?x=1", "?x=2")).toBe("/a?x=2");
    expect(resolveURL("/a#one", "b#two")).toBe("/a/b#two");
    expect(resolveURL("/a#one", "b#")).toBe("/a/b#one");
    expect(resolveURL("/a?x=1", "b?")).toBe("/a/b?x=1");
  });

  it("resolveURL rejects non-string base", () => {
    expect(() => resolveURL(123 as any, "a")).toThrow(TypeError);
    expect(() => resolveURL(123 as any, "a")).toThrow(
      "URL input should be string received number (123)",
    );
  });
});

describe("equality", () => {
  it("isSamePath", () => {
    expect(isSamePath("/a", "/a/")).toBe(true);
    expect(isSamePath("/a b", "/a%20b")).toBe(true);
    expect(isSamePath("/a", "/b")).toBe(false);
    expect(isSamePath("", "/")).toBe(true);
  });

  it("isEqual", () => {
    expect(isEqual("/foo", "foo")).toBe(true);
    expect(isEqual("foo/", "foo")).toBe(true);
    expect(isEqual("/foo bar", "/foo%20bar")).toBe(true);
    expect(isEqual("/foo", "foo", { leadingSlash: true })).toBe(false);
    expect(isEqual("foo/", "foo", { trailingSlash: true })).toBe(false);
    expect(isEqual("/foo bar", "/foo%20bar", { encoding: true })).toBe(false);
    expect(isEqual("/a", "/b")).toBe(false);
    expect(isEqual("/a/", "/a/", { trailingSlash: true })).toBe(true);
    expect(
      isEqual("/a", "/a", {
        leadingSlash: true,
        trailingSlash: true,
        encoding: true,
      }),
    ).toBe(true);
  });
});

describe("fragment / host", () => {
  it("withFragment", () => {
    expect(withFragment("/foo", "bar")).toBe("/foo#bar");
    expect(withFragment("/foo#bar", "baz")).toBe("/foo#baz");
    expect(withFragment("/foo#bar", "")).toBe("/foo#bar");
    expect(withFragment("/foo#bar", "#")).toBe("/foo#bar");
    expect(withFragment("/foo?a=1", "x y")).toBe("/foo?a=1#x%20y");
  });

  it("withoutFragment", () => {
    expect(withoutFragment("http://e.com/foo?q=1#bar")).toBe(
      "http://e.com/foo?q=1",
    );
    expect(withoutFragment("/foo")).toBe("/foo");
    expect(withoutFragment("/foo#")).toBe("/foo");
  });

  it("withoutHost", () => {
    expect(withoutHost("http://e.com/foo?q=1#bar")).toBe("/foo?q=1#bar");
    expect(withoutHost("http://e.com")).toBe("/");
    expect(withoutHost("/foo")).toBe("/foo");
    expect(withoutHost("//e.com/x")).toBe("/x");
    expect(withoutHost("")).toBe("/");
  });
});

describe("normalizeURL", () => {
  it("normalizes", () => {
    expect(normalizeURL("test?query=123 123#hash, test")).toBe(
      "test?query=123+123#hash,%20test",
    );
    expect(normalizeURL("http://localhost:3000")).toBe("http://localhost:3000");
    expect(normalizeURL("http://EXAMPLE.com/a b")).toBe(
      "http://EXAMPLE.com/a%20b",
    );
    expect(normalizeURL("http://münchen.de/")).toBe(
      "http://xn--mnchen-3ya.de/",
    );
    expect(normalizeURL("/a%2Fb")).toBe("/a%2Fb");
    expect(normalizeURL("/a?b#c")).toBe("/a?b#c");
    expect(normalizeURL("/a%20b")).toBe("/a%20b");
  });
});

describe("parseURL & co", () => {
  it("full URL", () => {
    expect(parseURL("HTTP://user:pw@foo.com:81/a/b?x=1#h")).toMatchObject({
      protocol: "http:",
      auth: "user:pw",
      host: "foo.com:81",
      pathname: "/a/b",
      search: "?x=1",
      hash: "#h",
    });
  });

  it("no host path", () => {
    expect(parseURL("http://foo.com")).toMatchObject({
      host: "foo.com",
      pathname: "",
    });
    expect(parseURL("http://foo.com?x=1")).toMatchObject({
      host: "foo.com",
      pathname: "",
      search: "?x=1",
    });
    expect(parseURL("http://foo.com#h")).toMatchObject({
      host: "foo.com",
      hash: "#h",
    });
  });

  it("without protocol", () => {
    expect(parseURL("")).toEqual({ pathname: "", search: "", hash: "" });
    expect(parseURL()).toEqual({ pathname: "", search: "", hash: "" });
    expect(parseURL("foo.com/x?a#b")).toEqual({
      pathname: "foo.com/x",
      search: "?a",
      hash: "#b",
    });
    expect(parseURL("foo.com/x", "https://")).toMatchObject({
      protocol: "https:",
      host: "foo.com",
      pathname: "/x",
    });
  });

  it("protocol-relative & backslashes", () => {
    const p = parseURL("//foo.com/x");
    expect(p).toMatchObject({ protocol: "", host: "foo.com", pathname: "/x" });
    expect(stringifyParsedURL(p)).toBe("//foo.com/x");
    expect(parseURL("http:\\\\foo.com\\x")).toMatchObject({
      host: "foo.com",
      pathname: "/x",
    });
  });

  it("file protocol drive letters", () => {
    expect(parseURL("file:///C:/a/b")).toMatchObject({
      protocol: "file:",
      host: "",
      pathname: "C:/a/b",
    });
    expect(parseURL("file:///home/a")).toMatchObject({ pathname: "/home/a" });
  });

  it("script protocols", () => {
    expect(parseURL("javascript:alert(1)")).toEqual({
      protocol: "javascript:",
      pathname: "alert(1)",
      href: "javascript:alert(1)",
      auth: "",
      host: "",
      search: "",
      hash: "",
    });
    expect(parseURL(" \0DATA:text/html,x#y")).toMatchObject({
      protocol: "data:",
      pathname: "text/html,x#y",
      search: "",
      hash: "",
    });
    expect(parseURL("blob:abc").protocol).toBe("blob:");
    expect(parseURL("vbscript:x").protocol).toBe("vbscript:");
    expect(parseURL("javascript:").pathname).toBe("");
  });

  it("parsePath", () => {
    expect(parsePath()).toEqual({ pathname: "", search: "", hash: "" });
    expect(parsePath("/a?b=1#c")).toEqual({
      pathname: "/a",
      search: "?b=1",
      hash: "#c",
    });
    expect(parsePath("/a#c?d")).toEqual({
      pathname: "/a",
      search: "",
      hash: "#c?d",
    });
    expect(parsePath("?x")).toEqual({ pathname: "", search: "?x", hash: "" });
    expect(parsePath("#x")).toEqual({ pathname: "", search: "", hash: "#x" });
  });

  it("parseAuth", () => {
    expect(parseAuth()).toEqual({ username: "", password: "" });
    expect(parseAuth("u:p")).toEqual({ username: "u", password: "p" });
    expect(parseAuth("u%20x:p%40")).toEqual({
      username: "u x",
      password: "p@",
    });
    expect(parseAuth("u")).toEqual({ username: "u", password: "" });
  });

  it("parseHost", () => {
    expect(parseHost()).toEqual({ hostname: "", port: undefined });
    expect(parseHost("foo.com")).toEqual({
      hostname: "foo.com",
      port: undefined,
    });
    expect(parseHost("foo.com:8080")).toEqual({
      hostname: "foo.com",
      port: "8080",
    });
    expect(parseHost("f%6Fo.com:1")).toEqual({
      hostname: "foo.com",
      port: "1",
    });
  });

  it("stringifyParsedURL", () => {
    expect(stringifyParsedURL({})).toBe("");
    expect(
      stringifyParsedURL({ pathname: "/a", search: "x=1", hash: "#h" }),
    ).toBe("/a?x=1#h");
    expect(stringifyParsedURL({ pathname: "/a", search: "?x=1" })).toBe(
      "/a?x=1",
    );
    expect(
      stringifyParsedURL({ protocol: "http:", host: "h", pathname: "/" }),
    ).toBe("http://h/");
    expect(
      stringifyParsedURL({ protocol: "http:", auth: "u:p", host: "h" }),
    ).toBe("http://u:p@h");
    expect(stringifyParsedURL({ host: "h", pathname: "/x" })).toBe("h/x");
  });

  it("parse/stringify roundtrip", () => {
    for (const u of [
      "http://u:p@a.com:80/x/y?z=1&w=2#frag",
      "//a.com/x",
      "/x?y#z",
      "https://a.com",
    ]) {
      expect(stringifyParsedURL(parseURL(u))).toBe(u);
    }
  });

  it("parseFilename", () => {
    expect(parseFilename()).toBeUndefined();
    expect(parseFilename("http://e.com/p/file.ext")).toBe("file.ext");
    expect(parseFilename("http://e.com/p/file.ext?x=1#h")).toBe("file.ext");
    expect(parseFilename("/p/file")).toBe("file");
    expect(parseFilename("/p/file", { strict: true })).toBeUndefined();
    expect(parseFilename("/p/a.b", { strict: true })).toBe("a.b");
    expect(parseFilename("/p/", { strict: false })).toBeUndefined();
    expect(parseFilename("file.txt")).toBeUndefined();
  });
});

describe("encoding", () => {
  it("encode", () => {
    expect(encode("a b")).toBe("a%20b");
    expect(encode(1)).toBe("1");
    expect(encode("a|b")).toBe("a|b");
    expect(encode("a#b?c")).toBe("a#b?c");
    expect(encode("好")).toBe("%E5%A5%BD");
  });

  it("encodeHash", () => {
    expect(encodeHash("a{b}^c|d e")).toBe("a{b}^c|d%20e");
  });

  it("encodePath", () => {
    expect(encodePath("/a b#c?d&e+f")).toBe("/a%20b%23c%3Fd%26e%2Bf");
    expect(encodePath("a%2Fb")).toBe("a%2Fb");
    expect(encodePath(5)).toBe("5");
  });

  it("encodeParam", () => {
    expect(encodeParam("a/b c")).toBe("a%2Fb%20c");
    expect(encodeParam(7)).toBe("7");
  });

  it("encodeQueryValue/Key", () => {
    expect(encodeQueryValue("a b+c")).toBe("a+b%2Bc");
    expect(encodeQueryValue("a&b#c/d")).toBe("a%26b%23c%2Fd");
    expect(encodeQueryValue("a`b^c")).toBe("a`b^c");
    expect(encodeQueryValue(5)).toBe("5");
    expect(encodeQueryValue(null)).toBe("null");
    expect(encodeQueryValue({ a: 1 })).toBe("%7B%22a%22:1%7D");
    expect(encodeQueryKey("a=b")).toBe("a%3Db");
    expect(encodeQueryKey(1)).toBe("1");
  });

  it("decode", () => {
    expect(decode()).toBe("");
    expect(decode("a%20b")).toBe("a b");
    expect(decode("%E5%A5%BD")).toBe("好");
    expect(decode("%E0%A4%A")).toBe("%E0%A4%A");
    expect(decode(5)).toBe("5");
    expect(decode("a+b")).toBe("a+b");
  });

  it("decodePath", () => {
    expect(decodePath("/a%2Fb")).toBe("/a%2Fb");
    expect(decodePath("/a%2fb")).toBe("/a%2Fb");
    expect(decodePath("/a%20b")).toBe("/a b");
  });

  it("decodeQuery*", () => {
    expect(decodeQueryKey("a+b%2B")).toBe("a b+");
    expect(decodeQueryValue("a+b%2B")).toBe("a b+");
  });

  it("encodeHost", () => {
    expect(encodeHost()).toBe("");
    expect(encodeHost("example.com")).toBe("example.com");
    expect(encodeHost("münchen.de")).toBe("xn--mnchen-3ya.de");
  });
});

describe("$URL", () => {
  it("parses components", () => {
    const u = new $URL(
      "https://u%20x:p%40ss@Foo.com:8080/a%20b/c?x=1&x=2&y=%20#h%20i",
    );
    expect(u.protocol).toBe("https:");
    expect(u.host).toBe("Foo.com:8080");
    expect(u.hostname).toBe("Foo.com");
    expect(u.port).toBe("8080");
    expect(u.username).toBe("u x");
    expect(u.password).toBe("p@ss");
    expect(u.pathname).toBe("/a b/c");
    expect(u.query).toEqual({ x: ["1", "2"], y: " " });
    expect(u.hash).toBe("#h i");
    expect(u.hasProtocol).toBe(6);
    expect(u.isAbsolute).toBeTruthy();
    expect(u.search).toBe("?x=1&x=2&y=+");
    expect(u.origin).toBe("https://Foo.com:8080");
    expect(u.fullpath).toBe("/a%20b/c?x=1&x=2&y=+#h%20i");
    expect(u.encodedAuth).toBe("u%20x:p%40ss");
    expect(u.href).toBe(
      "https://u%20x:p%40ss@Foo.com:8080/a%20b/c?x=1&x=2&y=+#h%20i",
    );
    expect(String(u)).toBe(u.href);
    expect(u.toJSON()).toBe(u.href);
  });

  it("defaults", () => {
    const u = createURL("");
    expect(u).toBeInstanceOf($URL);
    expect(u.href).toBe("");
    expect(u.port).toBe("");
    expect(u.password).toBe("");
    expect(u.encodedAuth).toBe("");
    expect(u.search).toBe("");
    expect(u.hasProtocol).toBe(0);
    expect(new $URL().href).toBe("");
  });

  it("relative url", () => {
    const u = new $URL("/a/b?x=1");
    expect(u.isAbsolute).toBe(true);
    expect(u.href).toBe("/a/b?x=1");
    const r = new $URL("a/b");
    expect(r.isAbsolute).toBe(false);
    expect(r.href).toBe("a/b");
  });

  it("auth without password", () => {
    const u = new $URL("http://bob@a.com/");
    expect(u.username).toBe("bob");
    expect(u.password).toBe("");
    expect(u.encodedAuth).toBe("bob");
    expect(u.href).toBe("http://bob@a.com/");
  });

  it("origin encodes host with punycode", () => {
    expect(new $URL("http://münchen.de/").origin).toBe(
      "http://xn--mnchen-3ya.de",
    );
  });

  it("searchParams", () => {
    const u = new $URL("/a?x=1&x=2&y=3");
    const sp = u.searchParams;
    expect(sp.getAll("x")).toEqual(["1", "2"]);
    expect(sp.get("y")).toBe("3");
    u.query.z = { a: 1 } as any;
    expect(u.searchParams.get("z")).toBe('{"a":1}');
  });

  it("append", () => {
    const u = new $URL("http://a.com/base?x=1#old");
    u.append(new $URL("sub/page?y=2#new"));
    expect(u.pathname).toBe("/base/sub/page");
    expect(u.query).toEqual({ x: "1", y: "2" });
    expect(u.hash).toBe("#new");
    const v = new $URL("http://a.com/base#keep");
    v.append(new $URL("x"));
    expect(v.hash).toBe("#keep");
    expect(() => v.append(new $URL("http://b.com"))).toThrow(
      "Cannot append a URL with protocol",
    );
  });

  it("rejects non-string input", () => {
    expect(() => new $URL(1 as any)).toThrow(TypeError);
    expect(() => new $URL(1 as any)).toThrow(
      "URL input should be string received number (1)",
    );
  });
});
