import { describe, expect, it } from "vitest";
import {
  $URL,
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

describe("encoding", () => {
  it("encode keeps | and encodes spaces/unicode", () => {
    expect(encode("a b|c")).toBe("a%20b|c");
    expect(encode(12)).toBe("12");
    expect(encode("好")).toBe("%E5%A5%BD");
  });
  it("encodeHash keeps braces and caret", () => {
    expect(encodeHash("{a}^b c")).toBe("{a}^b%20c");
  });
  it("encodeQueryValue", () => {
    expect(encodeQueryValue("a b+c&d#e/f=g")).toBe("a+b%2Bc%26d%23e%2Ff=g");
    expect(encodeQueryValue("`^")).toBe("`^");
    expect(encodeQueryValue({ a: 1 })).toBe(encodeQueryValue('{"a":1}'));
    expect(encodeQueryValue(5)).toBe("5");
    expect(encodeQueryValue(null)).toBe("null");
  });
  it("encodeQueryKey also encodes =", () => {
    expect(encodeQueryKey("a=b c")).toBe("a%3Db+c");
    expect(encodeQueryKey(3)).toBe("3");
  });
  it("encodePath", () => {
    expect(encodePath("/a b#c?d&e+f")).toBe("/a%20b%23c%3Fd%26e%2Bf");
    expect(encodePath("/a%2Fb")).toBe("/a%2Fb");
    expect(encodePath(5)).toBe("5");
  });
  it("encodeParam encodes slashes", () => {
    expect(encodeParam("a/b c")).toBe("a%2Fb%20c");
  });
  it("decode", () => {
    expect(decode("%20a")).toBe(" a");
    expect(decode("%E0%A4%A")).toBe("%E0%A4%A");
    expect(decode()).toBe("");
    expect(decode(5)).toBe("5");
  });
  it("decodePath keeps encoded slash encoded", () => {
    expect(decodePath("/a%2Fb%20c")).toBe("/a%2Fb c");
    expect(decodePath("/a%2fb")).toBe("/a%2Fb");
  });
  it("decodeQueryKey/Value turn + into space", () => {
    expect(decodeQueryKey("a+b%2Bc")).toBe("a b+c");
    expect(decodeQueryValue("a+b%2Bc")).toBe("a b+c");
  });
  it("encodeHost", () => {
    expect(encodeHost()).toBe("");
    expect(encodeHost("münchen.de")).toBe("xn--mnchen-3ya.de");
    expect(encodeHost("example.com:8080")).toBe("example.com:8080");
  });
});

describe("query", () => {
  it("parseQuery basics", () => {
    expect(parseQuery("")).toEqual({});
    expect(parseQuery("?a=1&b=2")).toEqual({ a: "1", b: "2" });
    expect(parseQuery("a")).toEqual({ a: "" });
    expect(parseQuery("a=")).toEqual({ a: "" });
    expect(parseQuery("a=b=c")).toEqual({ a: "b=c" });
    expect(parseQuery("a=1&&b=2")).toEqual({ a: "1", b: "2" });
  });
  it("parseQuery repeated keys become arrays", () => {
    expect(parseQuery("a=1&a=2&a=3")).toEqual({ a: ["1", "2", "3"] });
  });
  it("parseQuery decodes", () => {
    expect(parseQuery("a+b=c+d%26")).toEqual({ "a b": "c d&" });
  });
  it("parseQuery ignores prototype keys", () => {
    const q = parseQuery("__proto__=x&constructor=y&ok=1");
    expect(Object.keys(q)).toEqual(["ok"]);
    expect(Object.getPrototypeOf(q)).toBe(null);
  });
  it("encodeQueryItem", () => {
    expect(encodeQueryItem("a", "b c")).toBe("a=b+c");
    expect(encodeQueryItem("a", 1)).toBe("a=1");
    expect(encodeQueryItem("a", true)).toBe("a=true");
    expect(encodeQueryItem("a", false)).toBe("a=false");
    expect(encodeQueryItem("a", "")).toBe("a");
    expect(encodeQueryItem("a", null)).toBe("a");
    expect(encodeQueryItem("a", ["x", "y z"])).toBe("a=x&a=y+z");
    expect(encodeQueryItem("a", [])).toBe("");
  });
  it("stringifyQuery", () => {
    expect(stringifyQuery({})).toBe("");
    expect(stringifyQuery({ a: 1, b: undefined, c: "x" })).toBe("a=1&c=x");
    expect(stringifyQuery({ a: [1, 2], b: "" })).toBe("a=1&a=2&b");
  });
});

describe("utils: protocol", () => {
  it("isRelative", () => {
    expect(isRelative("./a")).toBe(true);
    expect(isRelative("../a")).toBe(true);
    expect(isRelative("/a")).toBe(false);
    expect(isRelative("a")).toBe(false);
    expect(isRelative(".a")).toBe(false);
  });
  it("hasProtocol", () => {
    expect(hasProtocol("https://a.com")).toBe(true);
    expect(hasProtocol("//a.com")).toBe(false);
    expect(hasProtocol("//a.com", true)).toBe(true);
    expect(hasProtocol("//a.com", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("\\\\a.com", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("data:text/plain")).toBe(true);
    expect(hasProtocol("data:text/plain", { strict: true })).toBe(false);
    expect(hasProtocol("http:/a", { strict: true })).toBe(true);
    expect(hasProtocol("a:b")).toBe(false);
    expect(hasProtocol("/a/b")).toBe(false);
    expect(hasProtocol("")).toBe(false);
  });
  it("isScriptProtocol", () => {
    expect(isScriptProtocol("javascript:")).toBe(true);
    expect(isScriptProtocol(" JavaScript:")).toBe(true);
    expect(isScriptProtocol("data:")).toBe(true);
    expect(isScriptProtocol("blob:")).toBe(true);
    expect(isScriptProtocol("vbscript:")).toBe(true);
    expect(isScriptProtocol("https:")).toBe(false);
    expect(isScriptProtocol("")).toBe(false);
    expect(isScriptProtocol(undefined)).toBe(false);
    expect(isScriptProtocol("javascript:alert(1)")).toBe(false);
  });
  it("withProtocol & friends", () => {
    expect(withHttp("https://a.com/x")).toBe("http://a.com/x");
    expect(withHttps("http://a.com")).toBe("https://a.com");
    expect(withHttps("a.com")).toBe("https://a.com");
    expect(withHttps("//a.com")).toBe("https://a.com");
    expect(withHttps("///a.com")).toBe("https://a.com");
    expect(withoutProtocol("http://a.com")).toBe("a.com");
    expect(withProtocol("http://a.com", "ftp://")).toBe("ftp://a.com");
    expect(withProtocol("", "ftp://")).toBe("ftp://");
  });
});

describe("utils: slashes", () => {
  it("hasTrailingSlash", () => {
    expect(hasTrailingSlash()).toBe(false);
    expect(hasTrailingSlash("/a/")).toBe(true);
    expect(hasTrailingSlash("/a/?q", false)).toBe(false);
    expect(hasTrailingSlash("/a/?q", true)).toBe(true);
    expect(hasTrailingSlash("/a/#h", true)).toBe(true);
    expect(hasTrailingSlash("/a", true)).toBe(false);
  });
  it("withoutTrailingSlash", () => {
    expect(withoutTrailingSlash()).toBe("/");
    expect(withoutTrailingSlash("/")).toBe("/");
    expect(withoutTrailingSlash("/a/")).toBe("/a");
    expect(withoutTrailingSlash("/a")).toBe("/a");
    expect(withoutTrailingSlash("/a/?q=1")).toBe("/a/?q=1");
    expect(withoutTrailingSlash("/a/?q=1", true)).toBe("/a?q=1");
    expect(withoutTrailingSlash("/a/#h", true)).toBe("/a#h");
    expect(withoutTrailingSlash("/a/?q=1?x#h", true)).toBe("/a?q=1?x#h");
    expect(withoutTrailingSlash("/?q", true)).toBe("/?q");
    expect(withoutTrailingSlash("", true)).toBe("/");
    expect(withoutTrailingSlash("/a", true)).toBe("/a");
  });
  it("withTrailingSlash", () => {
    expect(withTrailingSlash()).toBe("/");
    expect(withTrailingSlash("/a")).toBe("/a/");
    expect(withTrailingSlash("/a/")).toBe("/a/");
    expect(withTrailingSlash("/a?q=1", true)).toBe("/a/?q=1");
    expect(withTrailingSlash("/a#h", true)).toBe("/a/#h");
    expect(withTrailingSlash("#h", true)).toBe("#h");
    expect(withTrailingSlash("", true)).toBe("/");
    expect(withTrailingSlash("/a/?q", true)).toBe("/a/?q");
    expect(withTrailingSlash("/a?q=1?x#h", true)).toBe("/a/?q=1?x#h");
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
    expect(withoutLeadingSlash("//a")).toBe("/a");
    expect(withoutLeadingSlash("a")).toBe("a");
  });
  it("cleanDoubleSlashes", () => {
    expect(cleanDoubleSlashes()).toBe("");
    expect(cleanDoubleSlashes("//foo//bar//")).toBe("/foo/bar/");
    expect(cleanDoubleSlashes("http://a.com//b///c")).toBe("http://a.com/b/c");
    expect(cleanDoubleSlashes("http://a.com/x//http://b//")).toBe(
      "http://a.com/x/http://b/",
    );
  });
});

describe("utils: base", () => {
  it("withBase", () => {
    expect(withBase("/foo/bar", "/foo")).toBe("/foo/bar");
    expect(withBase("/foo", "/foo")).toBe("/foo");
    expect(withBase("/foo?x", "/foo")).toBe("/foo?x");
    expect(withBase("/foo/bar", "/baz")).toBe("/baz/foo/bar");
    expect(withBase("/admin-dashboard", "/admin/")).toBe(
      "/admin/admin-dashboard",
    );
    expect(withBase("/a", "")).toBe("/a");
    expect(withBase("/a", "/")).toBe("/a");
    expect(withBase("http://x.com", "/base")).toBe("http://x.com");
    expect(withBase("a", "/base/")).toBe("/base/a");
  });
  it("withoutBase", () => {
    expect(withoutBase("/foo/bar", "/foo")).toBe("/bar");
    expect(withoutBase("/foo", "/foo")).toBe("/");
    expect(withoutBase("/foo?x=1", "/foo")).toBe("/?x=1");
    expect(withoutBase("/foo/bar", "/foo/")).toBe("/bar");
    expect(withoutBase("/foobar", "/foo")).toBe("/foobar");
    expect(withoutBase("/other", "/foo")).toBe("/other");
    expect(withoutBase("/a", "")).toBe("/a");
    expect(withoutBase("/a", "/")).toBe("/a");
    expect(withoutBase("/legacy//evil.com", "/legacy")).toBe("/evil.com");
    expect(withoutBase("/legacy///evil.com/x", "/legacy")).toBe("/evil.com/x");
  });
});

describe("utils: query", () => {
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
  });
  it("filterQuery", () => {
    expect(filterQuery("/foo", () => false)).toBe("/foo");
    expect(filterQuery("/foo?a=1&b=2", (k) => k !== "a")).toBe("/foo?b=2");
    expect(filterQuery("/foo?a=1&b=2#h", () => false)).toBe("/foo#h");
    expect(filterQuery("/foo?a=1&a=2&b=3", (_k, v) => Array.isArray(v))).toBe(
      "/foo?a=1&a=2",
    );
  });
  it("getQuery", () => {
    expect(getQuery("http://f.com/f?test=123&unicode=%E5%A5%BD")).toEqual({
      test: "123",
      unicode: "好",
    });
    expect(getQuery("/nothing")).toEqual({});
  });
});

describe("utils: join", () => {
  it("isEmptyURL / isNonEmptyURL", () => {
    expect(isEmptyURL("")).toBe(true);
    expect(isEmptyURL("/")).toBe(true);
    expect(isEmptyURL("/a")).toBe(false);
    expect(isNonEmptyURL("")).toBeFalsy();
    expect(isNonEmptyURL("/")).toBe(false);
    expect(isNonEmptyURL("a")).toBe(true);
  });
  it("joinURL", () => {
    expect(joinURL("a", "/b", "/c")).toBe("a/b/c");
    expect(joinURL("")).toBe("");
    expect(joinURL("/", "a")).toBe("/a");
    expect(joinURL("", "a")).toBe("a");
    expect(joinURL("a", "", "/", "b")).toBe("a/b");
    expect(joinURL("a/", "./b")).toBe("a/b");
    expect(joinURL("a", "b/")).toBe("a/b/");
    expect(joinURL("http://x.com", "/p", "q")).toBe("http://x.com/p/q");
  });
  it("joinRelativeURL", () => {
    expect(joinRelativeURL("/a", "../b", "./c")).toBe("/b/c");
    expect(joinRelativeURL()).toBe("");
    expect(joinRelativeURL("a", "b")).toBe("a/b");
    expect(joinRelativeURL("./a", "b")).toBe("./a/b");
    expect(joinRelativeURL("a/", "b/")).toBe("a/b/");
    expect(joinRelativeURL("/a/b", "..", "c")).toBe("/a/c");
    expect(joinRelativeURL("http://x.com", "a", "../../b")).toBe(
      "http://x.com/b",
    );
  });
  it("resolveURL", () => {
    expect(resolveURL("http://foo.com/foo?test=123#token", "bar", "baz")).toBe(
      "http://foo.com/foo/bar/baz?test=123#token",
    );
    expect(resolveURL("/a")).toBe("/a");
    expect(resolveURL("/a", "", "/")).toBe("/a");
    expect(resolveURL("/a?x=1", "b?y=2")).toBe("/a/b?x=1&y=2");
    expect(resolveURL("/a?x=1", "b?x=2")).toBe("/a/b?x=2");
    expect(resolveURL("/a", "b?y=2")).toBe("/a/b?y=2");
    expect(resolveURL("/a#one", "b#two")).toBe("/a/b#two");
    expect(resolveURL("/a#one", "b#")).toBe("/a/b#one");
    expect(() => resolveURL(5 as any, "a")).toThrow(TypeError);
  });
});

describe("utils: compare", () => {
  it("isSamePath", () => {
    expect(isSamePath("/foo", "/foo/")).toBe(true);
    expect(isSamePath("/foo bar", "/foo%20bar")).toBe(true);
    expect(isSamePath("/foo", "/bar")).toBe(false);
    expect(isSamePath("/", "")).toBe(true);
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
  });
});

describe("utils: fragment/host/normalize", () => {
  it("withFragment", () => {
    expect(withFragment("/foo", "bar")).toBe("/foo#bar");
    expect(withFragment("/foo#bar", "baz")).toBe("/foo#baz");
    expect(withFragment("/foo#bar", "")).toBe("/foo#bar");
    expect(withFragment("/foo#bar", "#")).toBe("/foo#bar");
    expect(withFragment("/foo?q=1", "a b")).toBe("/foo?q=1#a%20b");
  });
  it("withoutFragment", () => {
    expect(withoutFragment("http://e.com/foo?q=1#bar")).toBe(
      "http://e.com/foo?q=1",
    );
    expect(withoutFragment("/foo")).toBe("/foo");
  });
  it("withoutHost", () => {
    expect(withoutHost("http://e.com/foo?q=1#bar")).toBe("/foo?q=1#bar");
    expect(withoutHost("http://e.com")).toBe("/");
    expect(withoutHost("/a?b")).toBe("/a?b");
  });
  it("normalizeURL", () => {
    expect(normalizeURL("test?query=123 123#hash, test")).toBe(
      "test?query=123+123#hash,%20test",
    );
    expect(normalizeURL("http://localhost:3000")).toBe("http://localhost:3000");
    expect(normalizeURL("HTTP://münchen.de/a b")).toBe(
      "http://xn--mnchen-3ya.de/a%20b",
    );
    expect(normalizeURL("/a%2Fb")).toBe("/a%2Fb");
    expect(normalizeURL("/a?b=%20")).toBe("/a?b=+");
  });
});

describe("parse", () => {
  it("parseURL full", () => {
    expect(parseURL("http://foo.com/foo?test=123#token")).toMatchObject({
      protocol: "http:",
      auth: "",
      host: "foo.com",
      pathname: "/foo",
      search: "?test=123",
      hash: "#token",
    });
  });
  it("parseURL auth, port, case, backslashes", () => {
    expect(parseURL("HTTPS://user:pw@Host.com:81/p")).toMatchObject({
      protocol: "https:",
      auth: "user:pw",
      host: "Host.com:81",
      pathname: "/p",
    });
    expect(parseURL("http:\\\\a.com\\b")).toMatchObject({
      host: "a.com",
      pathname: "/b",
    });
  });
  it("parseURL without protocol", () => {
    expect(parseURL("foo.com/foo?a=1#h")).toEqual({
      pathname: "foo.com/foo",
      search: "?a=1",
      hash: "#h",
    });
    expect(parseURL("")).toEqual({ pathname: "", search: "", hash: "" });
    expect(parseURL("foo.com/x", "https://")).toMatchObject({
      protocol: "https:",
      host: "foo.com",
      pathname: "/x",
    });
  });
  it("parseURL protocol relative", () => {
    const p = parseURL("//a.com/x");
    expect(p).toMatchObject({ protocol: "", host: "a.com", pathname: "/x" });
    expect(stringifyParsedURL(p)).toBe("//a.com/x");
  });
  it("parseURL host with ? or # and no path", () => {
    expect(parseURL("http://a.com?x=1")).toMatchObject({
      host: "a.com",
      pathname: "",
      search: "?x=1",
    });
    expect(parseURL("http://a.com#h")).toMatchObject({
      host: "a.com",
      hash: "#h",
    });
  });
  it("parseURL file protocol drive letter", () => {
    expect(parseURL("file:///C:/a/b").pathname).toBe("C:/a/b");
    expect(parseURL("file:///a/b").pathname).toBe("/a/b");
  });
  it("parseURL script protocols", () => {
    expect(parseURL("JavaScript:alert(1)")).toEqual({
      protocol: "javascript:",
      pathname: "alert(1)",
      href: "JavaScript:alert(1)",
      auth: "",
      host: "",
      search: "",
      hash: "",
    });
    expect(parseURL("  data:text/html,hi").protocol).toBe("data:");
    expect(parseURL("blob:x").pathname).toBe("x");
  });
  it("parsePath", () => {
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
    expect(parsePath()).toEqual({ pathname: "", search: "", hash: "" });
  });
  it("parseAuth", () => {
    expect(parseAuth("u%20x:p%40")).toEqual({
      username: "u x",
      password: "p@",
    });
    expect(parseAuth("u")).toEqual({ username: "u", password: "" });
    expect(parseAuth()).toEqual({ username: "", password: "" });
  });
  it("parseHost", () => {
    expect(parseHost("foo.com:8080")).toEqual({
      hostname: "foo.com",
      port: "8080",
    });
    expect(parseHost("foo.com").port).toBeUndefined();
    expect(parseHost("foo.com:abc").port).toBeUndefined();
    expect(parseHost("fo%6F.com").hostname).toBe("foo.com");
    expect(parseHost().hostname).toBe("");
  });
  it("stringifyParsedURL", () => {
    expect(stringifyParsedURL({})).toBe("");
    expect(
      stringifyParsedURL({
        protocol: "http:",
        auth: "u:p",
        host: "a.com",
        pathname: "/x",
        search: "q=1",
        hash: "#h",
      }),
    ).toBe("http://u:p@a.com/x?q=1#h");
    expect(stringifyParsedURL({ pathname: "/x", search: "?q" })).toBe("/x?q");
    expect(stringifyParsedURL({ pathname: "/x", search: "" })).toBe("/x");
  });
  it("parseFilename", () => {
    expect(parseFilename("http://e.com/path/to/f.ext")).toBe("f.ext");
    expect(parseFilename("/path/to/f.ext?x=1#h")).toBe("f.ext");
    expect(parseFilename("/path/to/dir")).toBe("dir");
    expect(parseFilename("/path/to/dir", { strict: true })).toBeUndefined();
    expect(parseFilename("/path/.hidden", { strict: true })).toBeUndefined();
    expect(parseFilename("/path/to/", { strict: true })).toBeUndefined();
    expect(parseFilename("noslash")).toBeUndefined();
    expect(parseFilename()).toBeUndefined();
  });
});

describe("$URL", () => {
  const u = createURL(
    "https://us%20er:p%40ss@Example.com:8080/a%20b/c?x=1&x=2&y=a+b#frag%20x",
  );
  it("fields", () => {
    expect(u).toBeInstanceOf($URL);
    expect(u.protocol).toBe("https:");
    expect(u.auth).toBe("us er:p@ss");
    expect(u.username).toBe("us er");
    expect(u.password).toBe("p@ss");
    expect(u.host).toBe("Example.com:8080");
    expect(u.hostname).toBe("Example.com");
    expect(u.port).toBe("8080");
    expect(u.pathname).toBe("/a b/c");
    expect(u.query).toEqual({ x: ["1", "2"], y: "a b" });
    expect(u.hash).toBe("#frag x");
    expect(u.hasProtocol).toBe(6);
    expect(u.isAbsolute).toBeTruthy();
  });
  it("derived", () => {
    expect(u.search).toBe("?x=1&x=2&y=a+b");
    expect(u.origin).toBe("https://Example.com:8080");
    expect(u.fullpath).toBe("/a%20b/c?x=1&x=2&y=a+b#frag%20x");
    expect(u.searchParams.getAll("x")).toEqual(["1", "2"]);
    expect(u.searchParams.get("y")).toBe("a b");
    expect(String(u)).toBe(u.href);
    expect(JSON.stringify({ u })).toBe(JSON.stringify({ u: u.href }));
  });
  it("empty / relative", () => {
    const e = new $URL();
    expect(e.href).toBe("");
    expect(e.port).toBe("");
    expect(e.password).toBe("");
    expect(e.encodedAuth).toBe("");
    expect(e.search).toBe("");
    expect(e.origin).toBe("");
    expect(e.isAbsolute).toBeFalsy();
    const r = createURL("/a/b?q=1");
    expect(r.isAbsolute).toBe(true);
    expect(r.href).toBe("/a/b?q=1");
    expect(createURL("a/b").isAbsolute).toBe(false);
  });
  it("auth without password", () => {
    expect(createURL("http://bob@a.com").encodedAuth).toBe("bob");
  });
  it("rejects non-strings", () => {
    expect(() => new $URL(5 as any)).toThrow(TypeError);
    expect(() => new $URL(null as any)).toThrow("URL input should be string");
  });
  it("searchParams stringifies non-string values", () => {
    const x = createURL("/a");
    x.query = { n: 1 as any, o: { a: 1 } };
    expect(x.searchParams.get("n")).toBe("1");
    expect(x.searchParams.get("o")).toBe('{"a":1}');
  });
  it("append", () => {
    const a = createURL("http://a.com/base?x=1#h");
    a.append(createURL("/child?y=2#g"));
    expect(a.href).toBe("http://a.com/base/child?x=1&y=2#g");
    expect(() => a.append(createURL("http://b.com"))).toThrow(
      "Cannot append a URL with protocol",
    );
  });
});
