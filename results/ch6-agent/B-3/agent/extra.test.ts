import { describe, expect, test } from "vitest";
import {
  $URL,
  createURL,
  encodeHost,
  encodeQueryValue,
  filterQuery,
  hasLeadingSlash,
  hasProtocol,
  hasTrailingSlash,
  isEmptyURL,
  isScriptProtocol,
  joinRelativeURL,
  joinURL,
  parseAuth,
  parseFilename,
  parseHost,
  parseQuery,
  parseURL,
  resolveURL,
  stringifyParsedURL,
  withBase,
  withFragment,
  withLeadingSlash,
  withoutBase,
  withoutLeadingSlash,
  withoutTrailingSlash,
  withTrailingSlash,
} from "../src";

describe("encoding", () => {
  test("encodeQueryValue keeps backtick and caret", () => {
    expect(encodeQueryValue("a`b^c")).toBe("a`b^c");
  });
  test("encodeHost default", () => {
    expect(encodeHost()).toBe("");
  });
});

describe("parseURL", () => {
  const sym = Symbol.for("ufo:protocolRelative");
  test("protocol relative flag", () => {
    expect((parseURL("//host/a") as any)[sym]).toBe(true);
    expect((parseURL("http://host/a") as any)[sym]).toBe(false);
    expect(stringifyParsedURL(parseURL("//host/a"))).toBe("//host/a");
  });
  test("special protocols", () => {
    expect(parseURL("javascript:")).toEqual({
      protocol: "javascript:",
      pathname: "",
      href: "javascript:",
      auth: "",
      host: "",
      search: "",
      hash: "",
    });
    expect(parseURL("  \0DATA:text/html").protocol).toBe("data:");
    expect(parseURL("http://x.com/data:foo").protocol).toBe("http:");
    expect(parseURL("foo javascript:x").protocol).not.toBe("javascript:");
  });
  test("default protocol", () => {
    expect(parseURL("foo.com/x", "https://")).toMatchObject({
      protocol: "https:",
      host: "foo.com",
      pathname: "/x",
    });
  });
  test("leading whitespace and auth", () => {
    expect(parseURL("  http://u:p@h.com/p")).toMatchObject({
      protocol: "http:",
      auth: "u:p",
      host: "h.com",
      pathname: "/p",
    });
    expect(parseURL("a/b//host/c").protocol).toBeUndefined();
    expect(parseURL("a/b//host/c").host).toBeUndefined();
  });
  test("host only", () => {
    expect(parseURL("http://h.com")).toMatchObject({
      host: "h.com",
      pathname: "",
      search: "",
      hash: "",
    });
  });
  test("unparsable relative-looking input falls back to empty", () => {
    const r = parseURL("/ /host");
    expect(r.protocol).toBe("");
    expect(r.host).toBe("");
    expect(r.pathname).toBe("");
  });
  test("defaults", () => {
    expect(parseAuth()).toEqual({ username: "", password: "" });
    expect(parseHost()).toEqual({ hostname: "", port: undefined });
    expect(stringifyParsedURL({})).toBe("");
    expect(stringifyParsedURL({ pathname: "/a", search: "x=1" })).toBe(
      "/a?x=1",
    );
    expect(parseFilename()).toBeUndefined();
    expect(parseURL()).toMatchObject({ pathname: "", search: "", hash: "" });
  });
});

describe("parseQuery", () => {
  test("with and without leading ?", () => {
    expect(parseQuery("foo=bar")).toEqual({ foo: "bar" });
    expect(parseQuery("?foo=bar")).toEqual({ foo: "bar" });
    expect(parseQuery()).toEqual({});
    expect(parseQuery("a&&b=")).toEqual({ a: "", b: "" });
  });
  test("ignores prototype keys", () => {
    const q = parseQuery("__proto__=x&constructor=y&a=1&__proto__=z");
    expect(Object.keys(q)).toEqual(["a"]);
    expect(q.a).toBe("1");
    expect(Object.keys(parseQuery("constructor=1"))).toEqual([]);
    expect(Object.keys(parseQuery("__proto__=1"))).toEqual([]);
  });
});

describe("$URL", () => {
  test("defaults", () => {
    const u = new $URL();
    expect(u.protocol).toBe("");
    expect(u.host).toBe("");
    expect(u.auth).toBe("");
    expect(u.pathname).toBe("");
    expect(u.hash).toBe("");
    expect(u.search).toBe("");
    expect(u.port).toBe("");
    expect(u.password).toBe("");
    expect(u.encodedAuth).toBe("");
    expect(u.origin).toBe("");
    expect(u.href).toBe("");
  });
  test("isAbsolute", () => {
    expect(new $URL("/foo").isAbsolute).toBe(true);
    expect(new $URL("foo/bar").isAbsolute).toBeFalsy();
    expect(new $URL("http://a.com/x").isAbsolute).toBeTruthy();
    expect(new $URL("foo/bar?x=1").href).toBe("foo/bar?x=1");
    expect(new $URL("/foo/bar?x=1").href).toBe("/foo/bar?x=1");
    expect(new $URL("//host/p").href).toBe("/p");
  });
  test("auth", () => {
    expect(new $URL("http://u:p%40x@h.com/").encodedAuth).toBe("u:p%40x");
    expect(new $URL("http://u@h.com/").encodedAuth).toBe("u");
    expect(new $URL("http://u@h.com/").href).toBe("http://u@h.com/");
    expect(new $URL("http://h.com/").href).toBe("http://h.com/");
  });
  test("search and searchParams", () => {
    const u = new $URL("/p?a=b&c=1&c=2");
    expect(u.search).toBe("?a=b&c=1&c=2");
    expect(u.searchParams.get("a")).toBe("b");
    expect(u.searchParams.getAll("c")).toEqual(["1", "2"]);
    u.query = { n: 1 as any, o: { x: 1 } as any };
    expect(u.searchParams.get("n")).toBe("1");
    expect(u.searchParams.get("o")).toBe('{"x":1}');
    expect(new $URL("/p?").search).toBe("");
  });
  test("append", () => {
    const u = new $URL("http://a.com/base?x=1#h");
    u.append(new $URL("?y=2"));
    expect(u.pathname).toBe("/base");
    expect(u.hash).toBe("#h");
    expect(u.query).toEqual({ x: "1", y: "2" });
    u.append(new $URL("/sub#new"));
    expect(u.pathname).toBe("/base/sub");
    expect(u.hash).toBe("#new");
    expect(() => u.append(new $URL("http://b.com"))).toThrow();
  });
  test("createURL", () => {
    const u = createURL("http://a.com/x");
    expect(u).toBeInstanceOf($URL);
    expect(u.host).toBe("a.com");
  });
});

describe("utils", () => {
  test("hasProtocol anchoring", () => {
    expect(hasProtocol("/foo/http://x", { strict: true })).toBe(false);
    expect(hasProtocol("/foo/http://x")).toBe(false);
    expect(hasProtocol(" http://x", { strict: true })).toBe(true);
    expect(hasProtocol("http:/x", { strict: true })).toBe(true);
    expect(hasProtocol("foo//bar", { acceptRelative: true })).toBe(false);
    expect(hasProtocol("//bar", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("/ /bar", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("//bar")).toBe(false);
  });
  test("isScriptProtocol", () => {
    expect(isScriptProtocol("javascript:")).toBe(true);
    expect(isScriptProtocol(" \0JavaScript:")).toBe(true);
    expect(isScriptProtocol("xjavascript:")).toBe(false);
    expect(isScriptProtocol("javascript:alert")).toBe(false);
    expect(isScriptProtocol("http:")).toBe(false);
    expect(isScriptProtocol("")).toBe(false);
    expect(isScriptProtocol()).toBe(false);
  });
  test("trailing slash", () => {
    expect(hasTrailingSlash("/a/b", true)).toBe(false);
    expect(hasTrailingSlash("/a/?x", true)).toBe(true);
    expect(hasTrailingSlash("/a/#x", true)).toBe(true);
    expect(hasTrailingSlash()).toBe(false);
    expect(withoutTrailingSlash("/foo?a=1", true)).toBe("/foo?a=1");
    expect(withoutTrailingSlash("", true)).toBe("/");
    expect(withoutTrailingSlash("/foo/?a=1", true)).toBe("/foo?a=1");
    expect(withoutTrailingSlash("/foo/", true)).toBe("/foo");
    expect(withoutTrailingSlash("/foo/#h", true)).toBe("/foo#h");
    expect(withoutTrailingSlash()).toBe("/");
    expect(withTrailingSlash("/foo?a=1", true)).toBe("/foo/?a=1");
    expect(withTrailingSlash("/foo/?a=1", true)).toBe("/foo/?a=1");
    expect(withTrailingSlash("#h", true)).toBe("#h");
    expect(withTrailingSlash()).toBe("/");
    expect(withTrailingSlash("", true)).toBe("/");
  });
  test("leading slash defaults", () => {
    expect(hasLeadingSlash()).toBe(false);
    expect(withoutLeadingSlash()).toBe("/");
    expect(withoutLeadingSlash("/")).toBe("/");
    expect(withLeadingSlash()).toBe("/");
    expect(withLeadingSlash("a")).toBe("/a");
  });
  test("withBase / withoutBase", () => {
    expect(withBase("/a", "")).toBe("/a");
    expect(withBase("/a", "/")).toBe("/a");
    expect(withBase("/a", "/base")).toBe("/base/a");
    expect(withBase("/base?x=1", "/base")).toBe("/base?x=1");
    expect(withBase("/base-x", "/base")).toBe("/base/base-x");
    expect(withoutBase("/base?x=1", "/base")).toBe("/?x=1");
    expect(withoutBase("/base-x", "/base")).toBe("/base-x");
    expect(withoutBase("/base//evil.com", "/base")).toBe("/evil.com");
    expect(withoutBase("/base///evil.com", "/base")).toBe("/evil.com");
    expect(withoutBase("/a", "/")).toBe("/a");
  });
  test("filterQuery", () => {
    expect(filterQuery("/foo", () => false)).toBe("/foo");
    expect(filterQuery("/foo?a=1&b=2", (k) => k !== "a")).toBe("/foo?b=2");
  });
  test("isEmptyURL", () => {
    expect(isEmptyURL("")).toBe(true);
    expect(isEmptyURL("/")).toBe(true);
    expect(isEmptyURL("/a")).toBe(false);
    expect(isEmptyURL("a")).toBe(false);
  });
  test("joinURL", () => {
    expect(joinURL("/a", "", "/", "b")).toBe("/a/b");
    expect(joinURL("", "/", "b")).toBe("b");
    expect(joinURL("a", "./b", "/c")).toBe("a/b/c");
    expect(joinURL("a", "x./b")).toBe("a/x./b");
    expect(joinURL("a", ".b")).toBe("a/.b");
  });
  test("joinRelativeURL", () => {
    expect(joinRelativeURL("/", "/", "a")).toBe("/a");
    expect(joinRelativeURL("/a", "", "b")).toBe("/a/b");
    expect(joinRelativeURL("http://x.com", "..", "a")).toBe("http://x.com/a");
    expect(joinRelativeURL("http:/", "x")).toBe("http:/x");
    expect(joinRelativeURL("http://a.com/b", "c")).toBe("http://a.com/b/c");
    expect(joinRelativeURL("a/http:/x")).toBe("a/http:/x");
    expect(joinRelativeURL("./a", "b")).toBe("./a/b");
    expect(joinRelativeURL("a./b")).toBe("a./b");
    expect(joinRelativeURL("a", "b./")).toBe("a/b./");
  });
  test("resolveURL", () => {
    expect(resolveURL("/a", "", "/")).toBe("/a");
    expect(resolveURL("/a?x=1", "", "/")).toBe("/a?x=1");
    expect(resolveURL("/a", "b")).toBe("/a/b");
    expect(resolveURL("/a#h", "?q=1")).toBe("/a?q=1#h");
    expect(resolveURL("/a", "#h")).toBe("/a#h");
    expect(resolveURL("/a#h", "/b#")).toBe("/a/b#h");
    expect(resolveURL("/a", "#")).toBe("/a");
    expect(resolveURL("/a", "/b?")).toBe("/a/b");
    expect(resolveURL("/a?x=1", "?y=2")).toBe("/a?x=1&y=2");
    expect(resolveURL("/a?x=1", "?")).toBe("/a?x=1");
    expect(resolveURL("/a?x=1", "?x=")).toBe("/a?x");
    expect(resolveURL("/a?x", "?x")).toBe("/a?x");
    expect(resolveURL("/a?x=1", "/b?x")).toBe("/a/b?x");
    expect(resolveURL("/a#h1", "b#h2")).toBe("/a/b#h2");
    expect(resolveURL("/a#h1", "b")).toBe("/a/b#h1");
  });
  test("withFragment", () => {
    expect(withFragment("/foo", "")).toBe("/foo");
    expect(withFragment("/foo#a", "")).toBe("/foo#a");
    expect(withFragment("/foo#a", "#")).toBe("/foo#a");
    expect(withFragment("/foo#a", "b")).toBe("/foo#b");
  });
});
